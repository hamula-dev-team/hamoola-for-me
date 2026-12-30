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
            command.UserId,
            command.PortalAccountId,
            identityReader,
            cancellationToken,
            expectedPrimaryRole: "PARTNER",
            allowedPortals: ["PARTNER_WEB"]);
        if (gate.IsFailure)
        {
            return Result.Failure<MyPartnerVerificationDto>(gate.Error);
        }

        var isAlreadyVerified = string.Equals(
            gate.Value.Account.VerificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase);
        var currentState = await repository.GetMyPartnerVerificationAsync(
            command.UserId, command.PortalAccountId, isAlreadyVerified, cancellationToken);
        var hasExistingSubmission = currentState.CompanyDraft is not null &&
            !string.Equals(currentState.Status, "NOT_SUBMITTED", StringComparison.OrdinalIgnoreCase);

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
        var hasCompanyUpload = command.Documents.Any(d =>
            d.DocumentType?.Trim().ToUpperInvariant() is "CR_PDF" or "CR_FRONT" or "CR_BACK" or "TAX_CARD");
        var hasTransportLicenseUpload = command.Documents.Any(d =>
            string.Equals(d.DocumentType?.Trim(), "TRANSPORT_LICENSE", StringComparison.OrdinalIgnoreCase));

        if ((!hasExistingSubmission || hasCompanyUpload) && command.CrExpiryDate < todayUtc)
        {
            return Result.Failure<MyPartnerVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitExpiredDocument));
        }

        if ((!hasExistingSubmission || hasTransportLicenseUpload) && command.TransportLicenseExpiryDate < todayUtc)
        {
            return Result.Failure<MyPartnerVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitExpiredDocument));
        }

        PersonalIdUpsertFields? validatedIdFields = null;
        if (command.PersonalIdFields is not null)
        {
            var idValidation = await ApplicantVerificationShared.ValidatePersonalIdAsync(
                command.UserId, command.PersonalIdFields, todayUtc, identityReader, profilesReader, cancellationToken);
            if (idValidation.IsFailure)
            {
                return Result.Failure<MyPartnerVerificationDto>(idValidation.Error);
            }

            validatedIdFields = idValidation.Value;
        }
        else if (!isAlreadyVerified && !hasExistingSubmission)
        {
            return Result.Failure<MyPartnerVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput));
        }

        var payloadResult = ApplicantVerificationShared.ValidateDocumentPayloads(
            command.Documents, AllowedPartnerDocs, fileStorage);
        if (payloadResult.IsFailure)
        {
            return Result.Failure<MyPartnerVerificationDto>(payloadResult.Error);
        }

        var docs = payloadResult.Value;
        if (docs.Count == 0)
        {
            return Result.Failure<MyPartnerVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitMissingDocuments));
        }

        if (!hasExistingSubmission || hasCompanyUpload || hasTransportLicenseUpload)
        {
            if (!hasExistingSubmission)
            {
                var docSetResult = ApplicantVerificationShared.ValidateCompanyDocumentSet(
                    docs, requireTransportLicense: true);
                if (docSetResult.IsFailure)
                {
                    return Result.Failure<MyPartnerVerificationDto>(docSetResult.Error);
                }
            }
            else if (hasCompanyUpload)
            {
                var docSetResult = ApplicantVerificationShared.ValidateCompanyDocumentSet(
                    docs, requireTransportLicense: hasTransportLicenseUpload);
                if (docSetResult.IsFailure)
                {
                    return Result.Failure<MyPartnerVerificationDto>(docSetResult.Error);
                }
            }
        }

        if (!hasExistingSubmission && !isAlreadyVerified || validatedIdFields is not null)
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

        var companyFields = new CompanyUpsertFields(
            "TRANSPORT_PARTNER",
            command.EnterpriseName.Trim(),
            command.CommercialRegistrationNumber.Trim(),
            command.CrExpiryDate,
            command.TransportLicenseNumber.Trim(),
            command.TransportLicenseExpiryDate);

        var docHashes = ApplicantVerificationShared.ComputeDocumentHashes(docs);
        if (await repository.IsPartnerSubmissionUnchangedAsync(command.UserId, validatedIdFields, companyFields, docHashes, cancellationToken))
        {
            return Result.Failure<MyPartnerVerificationDto>(
                DomainError.Conflict(VerificationErrors.SubmitNoChangesToSubmit));
        }

        var idUploadInputs = docs.Values.Where(d => IdentityDraft.RequiredPersonalIdDocumentTypes.Contains(d.DocumentType, StringComparer.Ordinal));
        var companyUploadInputs = docs.Values.Where(d => !IdentityDraft.RequiredPersonalIdDocumentTypes.Contains(d.DocumentType, StringComparer.Ordinal));

        var tempGroupId = Guid.CreateVersion7();
        var preparedIdDocs = await ApplicantVerificationShared.SaveToStorageAsync(
            command.UserId, tempGroupId, idUploadInputs, fileStorage, cancellationToken);
        var preparedCompanyDocs = await ApplicantVerificationShared.SaveToStorageAsync(
            command.UserId, tempGroupId, companyUploadInputs, fileStorage, cancellationToken);

        SubmitBundlePersistenceOutcome outcome;
        try
        {
            outcome = await repository.SaveAndSubmitPartnerAsync(
                command.UserId,
                command.PortalAccountId,
                isAlreadyVerified,
                validatedIdFields,
                companyFields,
                preparedIdDocs,
                preparedCompanyDocs,
                now,
                cancellationToken);
        }
        catch
        {
            // Only clean up newly uploaded files if the DB transaction failed before commit.
            await ApplicantVerificationShared.CleanupFilesAsync(
                preparedIdDocs.Concat(preparedCompanyDocs).Select(x => x.StorageKey),
                fileStorage, logger, CancellationToken.None);
            throw;
        }

        if (!outcome.Succeeded)
        {
            await ApplicantVerificationShared.CleanupFilesAsync(
                preparedIdDocs.Concat(preparedCompanyDocs).Select(x => x.StorageKey),
                fileStorage, logger, cancellationToken);
            var err = ApplicantVerificationShared.MapPersistenceError(outcome.ErrorCode);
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
}
