using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Application.Features.PersonalId;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Domain.Entities;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Verification.Application.Features.Partner;

public sealed record SubmitPartnerCommand(
    Guid UserId,
    Guid PortalAccountId,
    PersonalIdUpsertFields? PersonalIdFields,
    string EnterpriseName,
    string CommercialRegistrationNumber,
    DateOnly CrExpiryDate,
    string TransportLicenseNumber,
    DateOnly TransportLicenseExpiryDate,
    IReadOnlyList<UploadedDocumentInput> Documents);

public sealed class GetMyPartnerVerificationHandler(
    IVerificationApplicantRepository repository,
    IIdentityReader identityReader)
{
    public async Task<Result<MyPartnerVerificationDto>> HandleAsync(
        Guid userId,
        Guid portalAccountId,
        CancellationToken cancellationToken)
    {
        var gate = await ApplicantVerificationShared.ValidateActiveApplicantAsync(
            userId, portalAccountId, identityReader, cancellationToken);
        if (gate.IsFailure)
        {
            return Result.Failure<MyPartnerVerificationDto>(gate.Error);
        }

        var isAlreadyVerified = string.Equals(
            gate.Value.Account.VerificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase);

        var dto = await repository.GetMyPartnerVerificationAsync(
            userId, portalAccountId, isAlreadyVerified, cancellationToken);
        return Result.Success(dto);
    }
}

public sealed class SubmitPartnerVerificationHandler(
    IVerificationApplicantRepository repository,
    IIdentityReader identityReader,
    IUserIdentityCoordinator identityCoordinator,
    IProfilesReader profilesReader,
    IFileStorageService fileStorage,
    TimeProvider timeProvider,
    IVerificationQueueRealtimeNotifier? queueNotifier = null,
    ILogger<SubmitPartnerVerificationHandler>? logger = null)
{
    private static readonly HashSet<string> AllowedPartnerDocs = new(StringComparer.OrdinalIgnoreCase)
    {
        "ID_FRONT", "ID_BACK", "SELFIE_WITH_ID", "CR_PDF", "CR_FRONT", "CR_BACK", "TAX_CARD", "TRANSPORT_LICENSE"
    };

    public async Task<Result<MyPartnerVerificationDto>> HandleAsync(
        SubmitPartnerCommand command,
        CancellationToken cancellationToken)
    {
        var gate = await ApplicantVerificationShared.ValidateActiveApplicantAsync(
            command.UserId, command.PortalAccountId, identityReader, cancellationToken);
        if (gate.IsFailure)
        {
            return Result.Failure<MyPartnerVerificationDto>(gate.Error);
        }

        var isAlreadyVerified = string.Equals(
            gate.Value.Account.VerificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase);

        if (string.IsNullOrWhiteSpace(command.EnterpriseName) ||
            string.IsNullOrWhiteSpace(command.CommercialRegistrationNumber) ||
            string.IsNullOrWhiteSpace(command.TransportLicenseNumber) ||
            command.EnterpriseName.Trim().Length > 200 ||
            command.CommercialRegistrationNumber.Trim().Length > 50 ||
            command.TransportLicenseNumber.Trim().Length > 50)
        {
            return Result.Failure<MyPartnerVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput));
        }

        var now = timeProvider.GetUtcNow();
        var todayUtc = DateOnly.FromDateTime(now.UtcDateTime);
        if (command.CrExpiryDate < todayUtc || command.TransportLicenseExpiryDate < todayUtc)
        {
            return Result.Failure<MyPartnerVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitExpiredDocument));
        }

        PersonalIdUpsertFields? validatedIdFields = null;
        if (!isAlreadyVerified)
        {
            if (command.PersonalIdFields is null)
            {
                return Result.Failure<MyPartnerVerificationDto>(
                    DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput));
            }

            var idValidation = await ApplicantVerificationShared.ValidatePersonalIdAsync(
                command.UserId, command.PersonalIdFields, todayUtc, identityReader, profilesReader, cancellationToken);
            if (idValidation.IsFailure)
            {
                return Result.Failure<MyPartnerVerificationDto>(idValidation.Error);
            }

            validatedIdFields = idValidation.Value;
        }

        var payloadResult = ApplicantVerificationShared.ValidateDocumentPayloads(
            command.Documents, AllowedPartnerDocs, fileStorage);
        if (payloadResult.IsFailure)
        {
            return Result.Failure<MyPartnerVerificationDto>(payloadResult.Error);
        }

        var docs = payloadResult.Value;
        var docSetResult = ApplicantVerificationShared.ValidateCompanyDocumentSet(
            docs, requireTransportLicense: true);
        if (docSetResult.IsFailure)
        {
            return Result.Failure<MyPartnerVerificationDto>(docSetResult.Error);
        }

        if (!isAlreadyVerified)
        {
            foreach (var reqDoc in IdentityDraft.RequiredPersonalIdDocumentTypes)
            {
                if (!docs.ContainsKey(reqDoc))
                {
                    return Result.Failure<MyPartnerVerificationDto>(
                        DomainError.Validation(VerificationErrors.PersonalIdSubmitMissingDocuments));
                }
            }
        }

        var idUploadInputs = docs.Values.Where(d => IdentityDraft.RequiredPersonalIdDocumentTypes.Contains(d.DocumentType, StringComparer.Ordinal));
        var companyUploadInputs = docs.Values.Where(d => !IdentityDraft.RequiredPersonalIdDocumentTypes.Contains(d.DocumentType, StringComparer.Ordinal));

        var tempGroupId = Guid.CreateVersion7();
        var preparedIdDocs = await ApplicantVerificationShared.SaveToStorageAsync(
            command.UserId, tempGroupId, idUploadInputs, fileStorage, cancellationToken);
        var preparedCompanyDocs = await ApplicantVerificationShared.SaveToStorageAsync(
            command.UserId, tempGroupId, companyUploadInputs, fileStorage, cancellationToken);

        try
        {
            var companyFields = new CompanyUpsertFields(
                "TRANSPORT_PARTNER",
                command.EnterpriseName.Trim(),
                command.CommercialRegistrationNumber.Trim(),
                command.CrExpiryDate,
                command.TransportLicenseNumber.Trim(),
                command.TransportLicenseExpiryDate);

            var outcome = await repository.SaveAndSubmitPartnerAsync(
                command.UserId,
                command.PortalAccountId,
                isAlreadyVerified,
                validatedIdFields,
                companyFields,
                preparedIdDocs,
                preparedCompanyDocs,
                now,
                cancellationToken);

            if (!outcome.Succeeded)
            {
                await ApplicantVerificationShared.CleanupFilesAsync(
                    preparedIdDocs.Concat(preparedCompanyDocs).Select(x => x.StorageKey),
                    fileStorage, logger, cancellationToken);
                var err = outcome.ErrorCode == VerificationErrors.PersonalIdSubmitLockedForReview
                    ? DomainError.Conflict(VerificationErrors.PersonalIdSubmitLockedForReview)
                    : DomainError.Validation(outcome.ErrorCode ?? VerificationErrors.PersonalIdSubmitInvalidInput);
                return Result.Failure<MyPartnerVerificationDto>(err);
            }

            await ApplicantVerificationShared.CleanupFilesAsync(
                outcome.ReplacedOldStorageKeys, fileStorage, logger, cancellationToken);

            if (!isAlreadyVerified)
            {
                await identityCoordinator.MarkPortalAccountUnderReviewAsync(command.PortalAccountId, cancellationToken);
            }

            queueNotifier?.NotifyQueueChanged("REQUEST_SUBMITTED");
            var updated = await repository.GetMyPartnerVerificationAsync(
                command.UserId, command.PortalAccountId, isAlreadyVerified, cancellationToken);
            return Result.Success(updated);
        }
        catch
        {
            await ApplicantVerificationShared.CleanupFilesAsync(
                preparedIdDocs.Concat(preparedCompanyDocs).Select(x => x.StorageKey),
                fileStorage, logger, CancellationToken.None);
            throw;
        }
    }
}
