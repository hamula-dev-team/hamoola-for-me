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

namespace Hamoola.Modules.Verification.Application.Features.Driver;

public sealed record SubmitDriverCommand(
    Guid UserId,
    Guid PortalAccountId,
    PersonalIdUpsertFields? PersonalIdFields,
    string DriverType,
    string LicenseNumber,
    string LicenseCategory,
    DateOnly LicenseExpiryDate,
    IReadOnlyList<UploadedDocumentInput> Documents);

public sealed class GetMyDriverVerificationHandler(
    IVerificationApplicantRepository repository,
    IIdentityReader identityReader)
{
    public async Task<Result<MyDriverVerificationDto>> HandleAsync(
        Guid userId,
        Guid portalAccountId,
        CancellationToken cancellationToken)
    {
        var gate = await ApplicantVerificationShared.ValidateActiveApplicantAsync(
            userId, portalAccountId, identityReader, cancellationToken);
        if (gate.IsFailure)
        {
            return Result.Failure<MyDriverVerificationDto>(gate.Error);
        }

        var isAlreadyVerified = string.Equals(
            gate.Value.Account.VerificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase);

        var dto = await repository.GetMyDriverVerificationAsync(
            userId, portalAccountId, isAlreadyVerified, cancellationToken);
        return Result.Success(dto);
    }
}

public sealed class SubmitDriverVerificationHandler(
    IVerificationApplicantRepository repository,
    IIdentityReader identityReader,
    IUserIdentityCoordinator identityCoordinator,
    IProfilesReader profilesReader,
    IFileStorageService fileStorage,
    TimeProvider timeProvider,
    IVerificationQueueRealtimeNotifier? queueNotifier = null,
    ILogger<SubmitDriverVerificationHandler>? logger = null)
{
    private static readonly HashSet<string> AllowedDriverDocs = new(StringComparer.OrdinalIgnoreCase)
    {
        "ID_FRONT", "ID_BACK", "SELFIE_WITH_ID", "LICENSE_FRONT", "LICENSE_BACK", "COMMERCIAL_GUARANTEE"
    };

    private static readonly HashSet<string> ValidLicenseCategories = new(StringComparer.OrdinalIgnoreCase)
    {
        "HEAVY_TRANSPORT", "PUBLIC_WORKS", "MEDIUM_TRANSPORT"
    };

    public async Task<Result<MyDriverVerificationDto>> HandleAsync(
        SubmitDriverCommand command,
        CancellationToken cancellationToken)
    {
        var gate = await ApplicantVerificationShared.ValidateActiveApplicantAsync(
            command.UserId,
            command.PortalAccountId,
            identityReader,
            cancellationToken,
            expectedPrimaryRole: "DRIVER",
            allowedPortals: ["DRIVER_APP"]);
        if (gate.IsFailure)
        {
            return Result.Failure<MyDriverVerificationDto>(gate.Error);
        }

        var isAlreadyVerified = string.Equals(
            gate.Value.Account.VerificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase);
        var currentState = await repository.GetMyDriverVerificationAsync(
            command.UserId, command.PortalAccountId, isAlreadyVerified, cancellationToken);
        var hasExistingSubmission = currentState.DriverDraft is not null &&
            !string.Equals(currentState.Status, "NOT_SUBMITTED", StringComparison.OrdinalIgnoreCase);

        var normalizedDriverType = command.DriverType?.Trim().ToUpperInvariant() ?? string.Empty;
        if (normalizedDriverType is not ("INDEPENDENT" or "FLEET"))
        {
            return Result.Failure<MyDriverVerificationDto>(
                DomainError.Validation(VerificationErrors.DriverSubmitInvalidDriverType));
        }

        var normalizedCategory = command.LicenseCategory?.Trim().ToUpperInvariant() ?? string.Empty;
        if (!ValidLicenseCategories.Contains(normalizedCategory))
        {
            return Result.Failure<MyDriverVerificationDto>(
                DomainError.Validation(VerificationErrors.DriverSubmitInvalidLicenseCategory));
        }

        if (string.IsNullOrWhiteSpace(command.LicenseNumber) || command.LicenseNumber.Trim().Length > 50)
        {
            return Result.Failure<MyDriverVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput));
        }

        var now = timeProvider.GetUtcNow();
        var todayUtc = DateOnly.FromDateTime(now.UtcDateTime);
        var hasLicenseUpload = command.Documents.Any(d =>
            string.Equals(d.DocumentType?.Trim(), "LICENSE_FRONT", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(d.DocumentType?.Trim(), "LICENSE_BACK", StringComparison.OrdinalIgnoreCase));

        if ((!hasExistingSubmission || hasLicenseUpload) && command.LicenseExpiryDate < todayUtc)
        {
            return Result.Failure<MyDriverVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitExpiredDocument));
        }

        PersonalIdUpsertFields? validatedIdFields = null;
        if (command.PersonalIdFields is not null)
        {
            var idValidation = await ApplicantVerificationShared.ValidatePersonalIdAsync(
                command.UserId, command.PersonalIdFields, todayUtc, identityReader, profilesReader, cancellationToken);
            if (idValidation.IsFailure)
            {
                return Result.Failure<MyDriverVerificationDto>(idValidation.Error);
            }

            if ((!hasExistingSubmission || hasLicenseUpload) &&
                command.LicenseExpiryDate <= command.PersonalIdFields.DateOfBirth)
            {
                return Result.Failure<MyDriverVerificationDto>(
                    DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDates));
            }

            validatedIdFields = idValidation.Value;
        }
        else if (!isAlreadyVerified && !hasExistingSubmission)
        {
            return Result.Failure<MyDriverVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput));
        }

        var payloadResult = ApplicantVerificationShared.ValidateDocumentPayloads(
            command.Documents, AllowedDriverDocs, fileStorage);
        if (payloadResult.IsFailure)
        {
            return Result.Failure<MyDriverVerificationDto>(payloadResult.Error);
        }

        var docs = payloadResult.Value;
        if (docs.Count == 0)
        {
            return Result.Failure<MyDriverVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitMissingDocuments));
        }

        if (normalizedDriverType == "FLEET" && docs.ContainsKey("COMMERCIAL_GUARANTEE"))
        {
            return Result.Failure<MyDriverVerificationDto>(
                DomainError.Validation(VerificationErrors.CompanySubmitForbiddenDocument));
        }

        if (!hasExistingSubmission)
        {
            if (!docs.ContainsKey("LICENSE_FRONT") || !docs.ContainsKey("LICENSE_BACK"))
            {
                return Result.Failure<MyDriverVerificationDto>(
                    DomainError.Validation(VerificationErrors.PersonalIdSubmitMissingDocuments));
            }

            if (normalizedDriverType == "INDEPENDENT" && !docs.ContainsKey("COMMERCIAL_GUARANTEE"))
            {
                return Result.Failure<MyDriverVerificationDto>(
                    DomainError.Validation(VerificationErrors.PersonalIdSubmitMissingDocuments));
            }

            if (!isAlreadyVerified)
            {
                foreach (var reqDoc in IdentityDraft.RequiredPersonalIdDocumentTypes)
                {
                    if (!docs.ContainsKey(reqDoc))
                    {
                        return Result.Failure<MyDriverVerificationDto>(
                            DomainError.Validation(VerificationErrors.PersonalIdSubmitMissingDocuments));
                    }
                }
            }
        }
        else
        {
            if (validatedIdFields is not null)
            {
                foreach (var reqDoc in IdentityDraft.RequiredPersonalIdDocumentTypes)
                {
                    if (!docs.ContainsKey(reqDoc))
                    {
                        return Result.Failure<MyDriverVerificationDto>(
                            DomainError.Validation(VerificationErrors.PersonalIdSubmitMissingDocuments));
                    }
                }
            }

            if (docs.ContainsKey("LICENSE_FRONT") != docs.ContainsKey("LICENSE_BACK"))
            {
                return Result.Failure<MyDriverVerificationDto>(
                    DomainError.Validation(VerificationErrors.PersonalIdSubmitMissingDocuments));
            }
        }

        var driverFields = new DriverUpsertFields(
            normalizedDriverType,
            command.LicenseNumber.Trim(),
            normalizedCategory,
            command.LicenseExpiryDate);

        var docHashes = ApplicantVerificationShared.ComputeDocumentHashes(docs);
        if (await repository.IsDriverSubmissionUnchangedAsync(command.UserId, validatedIdFields, driverFields, docHashes, cancellationToken))
        {
            return Result.Failure<MyDriverVerificationDto>(
                DomainError.Conflict(VerificationErrors.SubmitNoChangesToSubmit));
        }

        var idUploadInputs = docs.Values.Where(d => IdentityDraft.RequiredPersonalIdDocumentTypes.Contains(d.DocumentType, StringComparer.Ordinal));
        var driverUploadInputs = docs.Values.Where(d => !IdentityDraft.RequiredPersonalIdDocumentTypes.Contains(d.DocumentType, StringComparer.Ordinal));

        var tempGroupId = Guid.CreateVersion7();
        var preparedIdDocs = await ApplicantVerificationShared.SaveToStorageAsync(
            command.UserId, tempGroupId, idUploadInputs, fileStorage, cancellationToken);
        var preparedDriverDocs = await ApplicantVerificationShared.SaveToStorageAsync(
            command.UserId, tempGroupId, driverUploadInputs, fileStorage, cancellationToken);

        SubmitBundlePersistenceOutcome outcome;
        try
        {
            outcome = await repository.SaveAndSubmitDriverAsync(
                command.UserId,
                command.PortalAccountId,
                isAlreadyVerified,
                validatedIdFields,
                driverFields,
                preparedIdDocs,
                preparedDriverDocs,
                now,
                cancellationToken);
        }
        catch
        {
            // Only clean up newly uploaded files if the DB transaction failed before commit.
            await ApplicantVerificationShared.CleanupFilesAsync(
                preparedIdDocs.Concat(preparedDriverDocs).Select(x => x.StorageKey),
                fileStorage, logger, CancellationToken.None);
            throw;
        }

        if (!outcome.Succeeded)
        {
            await ApplicantVerificationShared.CleanupFilesAsync(
                preparedIdDocs.Concat(preparedDriverDocs).Select(x => x.StorageKey),
                fileStorage, logger, cancellationToken);
            var err = ApplicantVerificationShared.MapPersistenceError(outcome.ErrorCode);
            return Result.Failure<MyDriverVerificationDto>(err);
        }

        await ApplicantVerificationShared.CleanupFilesAsync(
            outcome.ReplacedOldStorageKeys, fileStorage, logger, cancellationToken);

        if (!isAlreadyVerified)
        {
            var driverAccountType = normalizedDriverType == "INDEPENDENT"
                ? "DRIVER_INDEPENDENT"
                : "DRIVER_FLEET";
            await identityCoordinator.MarkPortalAccountUnderReviewAsync(
                command.PortalAccountId,
                cancellationToken,
                driverAccountType);
        }

        queueNotifier?.NotifyQueueChanged("REQUEST_SUBMITTED");
        var updated = await repository.GetMyDriverVerificationAsync(
            command.UserId, command.PortalAccountId, isAlreadyVerified, cancellationToken);
        return Result.Success(updated);
    }
}
