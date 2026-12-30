using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Application.Features.PersonalId;
using Hamoola.Modules.Verification.Domain;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Verification.Application.Features.Company;

public sealed record SubmitCompanyCommand(
    Guid UserId,
    Guid PortalAccountId,
    string EnterpriseName,
    string CommercialRegistrationNumber,
    DateOnly CrExpiryDate,
    IReadOnlyList<UploadedDocumentInput> Documents);

public sealed class GetMyCompanyVerificationHandler(
    IVerificationApplicantRepository repository,
    IIdentityReader identityReader)
{
    public async Task<Result<MyCompanyVerificationDto>> HandleAsync(
        Guid userId,
        Guid portalAccountId,
        CancellationToken cancellationToken)
    {
        var gate = await ApplicantVerificationShared.ValidateActiveApplicantAsync(
            userId, portalAccountId, identityReader, cancellationToken);
        if (gate.IsFailure)
        {
            return Result.Failure<MyCompanyVerificationDto>(gate.Error);
        }

        var isPersonalIdVerified = string.Equals(
            gate.Value.Account.VerificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase);

        var dto = await repository.GetMyCompanyVerificationAsync(
            userId, portalAccountId, isPersonalIdVerified, cancellationToken);
        return Result.Success(dto);
    }
}

public sealed class SubmitCompanyVerificationHandler(
    IVerificationApplicantRepository repository,
    IIdentityReader identityReader,
    IFileStorageService fileStorage,
    TimeProvider timeProvider,
    IVerificationQueueRealtimeNotifier? queueNotifier = null,
    ILogger<SubmitCompanyVerificationHandler>? logger = null)
{
    private static readonly HashSet<string> AllowedCompanyDocs = new(StringComparer.OrdinalIgnoreCase)
    {
        "CR_PDF", "CR_FRONT", "CR_BACK", "TAX_CARD", "TRANSPORT_LICENSE"
    };

    public async Task<Result<MyCompanyVerificationDto>> HandleAsync(
        SubmitCompanyCommand command,
        CancellationToken cancellationToken)
    {
        var gate = await ApplicantVerificationShared.ValidateActiveApplicantAsync(
            command.UserId,
            command.PortalAccountId,
            identityReader,
            cancellationToken,
            expectedPrimaryRole: "SHIPPER",
            allowedPortals: ["SHIPPER_APP", "SHIPPER_WEB"]);
        if (gate.IsFailure)
        {
            return Result.Failure<MyCompanyVerificationDto>(gate.Error);
        }

        // Graduated SHIPPER_BUSINESS rule: PERSONAL_ID must be VERIFIED before submitting COMPANY
        var isPersonalIdVerified = string.Equals(
            gate.Value.Account.VerificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase);
        if (!isPersonalIdVerified)
        {
            return Result.Failure<MyCompanyVerificationDto>(
                DomainError.Conflict(VerificationErrors.CompanySubmitPersonalIdRequired));
        }

        if (string.IsNullOrWhiteSpace(command.EnterpriseName) ||
            string.IsNullOrWhiteSpace(command.CommercialRegistrationNumber) ||
            command.EnterpriseName.Trim().Length > 200 ||
            command.CommercialRegistrationNumber.Trim().Length > 50)
        {
            return Result.Failure<MyCompanyVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput));
        }

        var now = timeProvider.GetUtcNow();
        var todayUtc = DateOnly.FromDateTime(now.UtcDateTime);
        if (command.CrExpiryDate < todayUtc)
        {
            return Result.Failure<MyCompanyVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitExpiredDocument));
        }

        var payloadResult = ApplicantVerificationShared.ValidateDocumentPayloads(
            command.Documents, AllowedCompanyDocs, fileStorage);
        if (payloadResult.IsFailure)
        {
            return Result.Failure<MyCompanyVerificationDto>(payloadResult.Error);
        }

        var docSetResult = ApplicantVerificationShared.ValidateCompanyDocumentSet(
            payloadResult.Value, requireTransportLicense: false);
        if (docSetResult.IsFailure)
        {
            return Result.Failure<MyCompanyVerificationDto>(docSetResult.Error);
        }

        var fields = new CompanyUpsertFields(
            "BUSINESS_SHIPPER",
            command.EnterpriseName.Trim(),
            command.CommercialRegistrationNumber.Trim(),
            command.CrExpiryDate,
            null,
            null);

        var docHashes = ApplicantVerificationShared.ComputeDocumentHashes(payloadResult.Value);
        if (await repository.IsCompanySubmissionUnchangedAsync(command.UserId, fields, docHashes, cancellationToken))
        {
            return Result.Failure<MyCompanyVerificationDto>(
                DomainError.Conflict(VerificationErrors.SubmitNoChangesToSubmit));
        }

        var tempRequestId = Guid.CreateVersion7();
        var prepared = await ApplicantVerificationShared.SaveToStorageAsync(
            command.UserId, tempRequestId, payloadResult.Value.Values, fileStorage, cancellationToken);

        SubmitBundlePersistenceOutcome outcome;
        try
        {
            outcome = await repository.SaveAndSubmitCompanyAsync(
                command.UserId,
                command.PortalAccountId,
                fields,
                prepared,
                now,
                cancellationToken);
        }
        catch
        {
            // Only clean up newly uploaded files if the DB transaction failed before commit.
            await ApplicantVerificationShared.CleanupFilesAsync(
                prepared.Select(x => x.StorageKey), fileStorage, logger, CancellationToken.None);
            throw;
        }

        if (!outcome.Succeeded)
        {
            await ApplicantVerificationShared.CleanupFilesAsync(
                prepared.Select(x => x.StorageKey), fileStorage, logger, cancellationToken);
            var err = ApplicantVerificationShared.MapPersistenceError(outcome.ErrorCode);
            return Result.Failure<MyCompanyVerificationDto>(err);
        }

        await ApplicantVerificationShared.CleanupFilesAsync(
            outcome.ReplacedOldStorageKeys, fileStorage, logger, cancellationToken);

        queueNotifier?.NotifyQueueChanged("REQUEST_SUBMITTED");
        var updated = await repository.GetMyCompanyVerificationAsync(
            command.UserId, command.PortalAccountId, isPersonalIdVerified: true, cancellationToken);
        return Result.Success(updated);
    }
}
