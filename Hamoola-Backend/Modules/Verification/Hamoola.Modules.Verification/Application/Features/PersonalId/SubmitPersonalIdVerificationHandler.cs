using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Domain.Entities;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Verification.Application.Features.PersonalId;

public sealed record UploadedDocumentInput(
    string DocumentType,
    string DeclaredMimeType,
    ReadOnlyMemory<byte> Content);

public sealed record SubmitPersonalIdCommand(
    Guid UserId,
    Guid PortalAccountId,
    string FirstName,
    string SecondName,
    string ThirdName,
    string LastName,
    string NationalityCode,
    string IdNumber,
    string IdIssuingAuthority,
    DateOnly IdIssueDate,
    DateOnly IdExpiryDate,
    string PlaceOfBirth,
    DateOnly DateOfBirth,
    IReadOnlyList<UploadedDocumentInput> Documents);

public sealed class SubmitPersonalIdVerificationHandler(
    IVerificationApplicantRepository repository,
    IIdentityReader identityReader,
    IUserIdentityCoordinator identityCoordinator,
    IProfilesReader profilesReader,
    IFileStorageService fileStorage,
    TimeProvider timeProvider,
    Hamoola.BuildingBlocks.Contracts.IVerificationQueueRealtimeNotifier? queueNotifier = null,
    ILogger<SubmitPersonalIdVerificationHandler>? logger = null)
{
    public async Task<Result<MyPersonalIdVerificationDto>> HandleAsync(
        SubmitPersonalIdCommand command,
        CancellationToken cancellationToken)
    {
        if (command.UserId == Guid.Empty || command.PortalAccountId == Guid.Empty)
        {
            return Result.Failure<MyPersonalIdVerificationDto>(
                DomainError.Unauthorized("Common.Auth.Unauthorized"));
        }

        var userSummary = await identityReader.GetUserSummaryAsync(command.UserId, cancellationToken);
        var accountSummary = await identityReader.GetPortalAccountSummaryAsync(command.PortalAccountId, cancellationToken);
        if (userSummary is null ||
            accountSummary is null ||
            accountSummary.UserId != command.UserId ||
            !string.Equals(userSummary.GlobalStatus, "ACTIVE", StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(accountSummary.AccountStatus, "ACTIVE", StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure<MyPersonalIdVerificationDto>(
                DomainError.Forbidden(VerificationErrors.PersonalIdSubmitAccountNotActive));
        }

        if (!IdentityDraft.AreValidNames(command.FirstName, command.SecondName, command.ThirdName, command.LastName))
        {
            return Result.Failure<MyPersonalIdVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidNames));
        }

        var normalizedNationality = command.NationalityCode?.Trim().ToUpperInvariant() ?? string.Empty;
        if (normalizedNationality.Length != 2 ||
            !await identityReader.IsActiveNationalityAsync(normalizedNationality, cancellationToken))
        {
            return Result.Failure<MyPersonalIdVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidNationality));
        }

        if (!IdentityDraft.IsValidIdNumber(command.IdNumber))
        {
            return Result.Failure<MyPersonalIdVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidIdNumber));
        }

        if (string.IsNullOrWhiteSpace(command.IdIssuingAuthority) ||
            string.IsNullOrWhiteSpace(command.PlaceOfBirth) ||
            command.IdIssuingAuthority.Trim().Length > 100 ||
            command.PlaceOfBirth.Trim().Length > 100)
        {
            return Result.Failure<MyPersonalIdVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput));
        }

        if (command.IdIssueDate <= command.DateOfBirth || command.IdExpiryDate <= command.IdIssueDate)
        {
            return Result.Failure<MyPersonalIdVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDates));
        }

        var now = timeProvider.GetUtcNow();
        var todayUtc = DateOnly.FromDateTime(now.UtcDateTime);
        if (command.IdExpiryDate < todayUtc)
        {
            return Result.Failure<MyPersonalIdVerificationDto>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitExpiredDocument));
        }

        var eligibility = await repository.GetPersonalIdEditEligibilityAsync(command.UserId, cancellationToken);
        if (eligibility is { IsLockedForReview: true })
        {
            return Result.Failure<MyPersonalIdVerificationDto>(
                DomainError.Conflict(VerificationErrors.PersonalIdSubmitLockedForReview));
        }

        if (await profilesReader.IsIdNumberTakenAsync(normalizedNationality, command.IdNumber, command.UserId, cancellationToken))
        {
            return Result.Failure<MyPersonalIdVerificationDto>(
                DomainError.Conflict(VerificationErrors.PersonalIdSubmitDuplicateIdNumber));
        }

        var dedupedUploads = new Dictionary<string, UploadedDocumentInput>(StringComparer.OrdinalIgnoreCase);
        foreach (var doc in command.Documents)
        {
            var docType = doc.DocumentType?.Trim().ToUpperInvariant() ?? string.Empty;
            if (!IdentityDraft.RequiredPersonalIdDocumentTypes.Contains(docType, StringComparer.Ordinal))
            {
                return Result.Failure<MyPersonalIdVerificationDto>(
                    DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput));
            }

            if (!fileStorage.IsAllowedDocumentPayload(doc.Content.Span, doc.DeclaredMimeType, out _, out _))
            {
                return Result.Failure<MyPersonalIdVerificationDto>(
                    DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDocumentPayload));
            }

            dedupedUploads[docType] = doc with { DocumentType = docType };
        }

        foreach (var requiredDocType in IdentityDraft.RequiredPersonalIdDocumentTypes)
        {
            if (!dedupedUploads.ContainsKey(requiredDocType))
            {
                return Result.Failure<MyPersonalIdVerificationDto>(
                    DomainError.Validation(VerificationErrors.PersonalIdSubmitMissingDocuments));
            }
        }

        var requestId = await repository.FindEditablePersonalIdDraftIdAsync(
            command.UserId,
            cancellationToken);

        var prepared = new List<PreparedVerificationDocument>(dedupedUploads.Count);
        try
        {
            foreach (var doc in dedupedUploads.Values)
            {
                var saved = await fileStorage.SaveVerificationDocumentAsync(
                    command.UserId,
                    requestId,
                    doc.DocumentType,
                    doc.DeclaredMimeType,
                    doc.Content,
                    cancellationToken);

                prepared.Add(new PreparedVerificationDocument(
                    doc.DocumentType,
                    saved.StorageKey,
                    saved.MimeType,
                    saved.SizeBytes));
            }

            var fields = new PersonalIdUpsertFields(
                IdentityDraft.NormalizeText(command.FirstName),
                IdentityDraft.NormalizeText(command.SecondName),
                IdentityDraft.NormalizeText(command.ThirdName),
                IdentityDraft.NormalizeText(command.LastName),
                normalizedNationality,
                command.IdNumber.Trim(),
                IdentityDraft.NormalizeText(command.IdIssuingAuthority),
                command.IdIssueDate,
                command.IdExpiryDate,
                IdentityDraft.NormalizeText(command.PlaceOfBirth),
                command.DateOfBirth);

            var outcome = await repository.SaveAndSubmitPersonalIdAsync(
                requestId,
                command.UserId,
                command.PortalAccountId,
                fields,
                prepared,
                now,
                cancellationToken);

            if (!outcome.Succeeded)
            {
                await CleanupFilesAsync(prepared.Select(x => x.StorageKey), cancellationToken);
                return Result.Failure<MyPersonalIdVerificationDto>(MapPersistenceError(outcome.ErrorCode));
            }

            await CleanupFilesAsync(outcome.ReplacedOldStorageKeys, cancellationToken);
            if (!string.Equals(accountSummary.VerificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase))
            {
                await identityCoordinator.MarkPortalAccountUnderReviewAsync(command.PortalAccountId, cancellationToken);
            }

            var updated = await repository.GetMyPersonalIdVerificationAsync(command.UserId, cancellationToken);
            queueNotifier?.NotifyQueueChanged("REQUEST_SUBMITTED");
            return Result.Success(updated);
        }
        catch
        {
            await CleanupFilesAsync(prepared.Select(x => x.StorageKey), CancellationToken.None);
            throw;
        }
    }

    private async Task CleanupFilesAsync(IEnumerable<string> storageKeys, CancellationToken cancellationToken)
    {
        foreach (var key in storageKeys)
        {
            try
            {
                await fileStorage.DeleteIfExistsAsync(key, cancellationToken);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                logger?.LogWarning(ex, "Best-effort verification artifact cleanup failed for storage key {StorageKey}.", key);
            }
        }
    }

    private static DomainError MapPersistenceError(string? code) => code switch
    {
        VerificationErrors.PersonalIdSubmitLockedForReview => DomainError.Conflict(VerificationErrors.PersonalIdSubmitLockedForReview),
        VerificationErrors.PersonalIdSubmitAlreadySubmitted => DomainError.Conflict(VerificationErrors.PersonalIdSubmitAlreadySubmitted),
        VerificationErrors.PersonalIdSubmitAlreadyVerified => DomainError.Conflict(VerificationErrors.PersonalIdSubmitAlreadyVerified),
        VerificationErrors.PersonalIdSubmitDuplicateIdNumber => DomainError.Conflict(VerificationErrors.PersonalIdSubmitDuplicateIdNumber),
        VerificationErrors.PersonalIdSubmitExpiredDocument => DomainError.Validation(VerificationErrors.PersonalIdSubmitExpiredDocument),
        VerificationErrors.PersonalIdSubmitInvalidDates => DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDates),
        VerificationErrors.PersonalIdSubmitMissingDocuments => DomainError.Validation(VerificationErrors.PersonalIdSubmitMissingDocuments),
        _ => DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput)
    };
}
