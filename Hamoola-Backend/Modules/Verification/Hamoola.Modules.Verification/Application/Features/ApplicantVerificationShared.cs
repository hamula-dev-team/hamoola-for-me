using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Application.Features.PersonalId;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Domain.Entities;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Verification.Application.Features;

internal static class ApplicantVerificationShared
{
    public static async Task<Result<(IdentityUserSummary User, IdentityPortalAccountSummary Account)>> ValidateActiveApplicantAsync(
        Guid userId,
        Guid portalAccountId,
        IIdentityReader identityReader,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty || portalAccountId == Guid.Empty)
        {
            return Result.Failure<(IdentityUserSummary, IdentityPortalAccountSummary)>(
                DomainError.Unauthorized("Common.Auth.Unauthorized"));
        }

        var userSummary = await identityReader.GetUserSummaryAsync(userId, cancellationToken);
        var accountSummary = await identityReader.GetPortalAccountSummaryAsync(portalAccountId, cancellationToken);
        if (userSummary is null ||
            accountSummary is null ||
            accountSummary.UserId != userId ||
            !string.Equals(userSummary.GlobalStatus, "ACTIVE", StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(accountSummary.AccountStatus, "ACTIVE", StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure<(IdentityUserSummary, IdentityPortalAccountSummary)>(
                DomainError.Forbidden(VerificationErrors.PersonalIdSubmitAccountNotActive));
        }

        return Result.Success((userSummary, accountSummary));
    }

    public static async Task<Result<PersonalIdUpsertFields>> ValidatePersonalIdAsync(
        Guid userId,
        PersonalIdUpsertFields raw,
        DateOnly todayUtc,
        IIdentityReader identityReader,
        IProfilesReader profilesReader,
        CancellationToken cancellationToken)
    {
        if (!IdentityDraft.AreValidNames(raw.FirstName, raw.SecondName, raw.ThirdName, raw.LastName))
        {
            return Result.Failure<PersonalIdUpsertFields>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidNames));
        }

        var normalizedNationality = raw.NationalityCode?.Trim().ToUpperInvariant() ?? string.Empty;
        if (normalizedNationality.Length != 2 ||
            !await identityReader.IsActiveNationalityAsync(normalizedNationality, cancellationToken))
        {
            return Result.Failure<PersonalIdUpsertFields>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidNationality));
        }

        if (!IdentityDraft.IsValidIdNumber(raw.IdNumber))
        {
            return Result.Failure<PersonalIdUpsertFields>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidIdNumber));
        }

        if (string.IsNullOrWhiteSpace(raw.IdIssuingAuthority) ||
            string.IsNullOrWhiteSpace(raw.PlaceOfBirth) ||
            raw.IdIssuingAuthority.Trim().Length > 100 ||
            raw.PlaceOfBirth.Trim().Length > 100)
        {
            return Result.Failure<PersonalIdUpsertFields>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidInput));
        }

        if (raw.IdIssueDate <= raw.DateOfBirth || raw.IdExpiryDate <= raw.IdIssueDate)
        {
            return Result.Failure<PersonalIdUpsertFields>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDates));
        }

        if (raw.IdExpiryDate < todayUtc)
        {
            return Result.Failure<PersonalIdUpsertFields>(
                DomainError.Validation(VerificationErrors.PersonalIdSubmitExpiredDocument));
        }

        if (await profilesReader.IsIdNumberTakenAsync(normalizedNationality, raw.IdNumber, userId, cancellationToken))
        {
            return Result.Failure<PersonalIdUpsertFields>(
                DomainError.Conflict(VerificationErrors.PersonalIdSubmitDuplicateIdNumber));
        }

        return Result.Success(new PersonalIdUpsertFields(
            IdentityDraft.NormalizeText(raw.FirstName),
            IdentityDraft.NormalizeText(raw.SecondName),
            IdentityDraft.NormalizeText(raw.ThirdName),
            IdentityDraft.NormalizeText(raw.LastName),
            normalizedNationality,
            raw.IdNumber.Trim(),
            IdentityDraft.NormalizeText(raw.IdIssuingAuthority),
            raw.IdIssueDate,
            raw.IdExpiryDate,
            IdentityDraft.NormalizeText(raw.PlaceOfBirth),
            raw.DateOfBirth));
    }

    public static Result<Dictionary<string, UploadedDocumentInput>> ValidateDocumentPayloads(
        IReadOnlyList<UploadedDocumentInput> documents,
        IReadOnlySet<string> allowedTypes,
        IFileStorageService fileStorage)
    {
        var deduped = new Dictionary<string, UploadedDocumentInput>(StringComparer.OrdinalIgnoreCase);
        foreach (var doc in documents)
        {
            var docType = doc.DocumentType?.Trim().ToUpperInvariant() ?? string.Empty;
            if (!allowedTypes.Contains(docType))
            {
                return Result.Failure<Dictionary<string, UploadedDocumentInput>>(
                    DomainError.Validation(VerificationErrors.CompanySubmitForbiddenDocument));
            }

            if (!fileStorage.IsAllowedDocumentPayload(doc.Content.Span, doc.DeclaredMimeType, out _, out _))
            {
                return Result.Failure<Dictionary<string, UploadedDocumentInput>>(
                    DomainError.Validation(VerificationErrors.PersonalIdSubmitInvalidDocumentPayload));
            }

            deduped[docType] = doc with { DocumentType = docType };
        }

        return Result.Success(deduped);
    }

    public static Result<bool> ValidateCompanyDocumentSet(
        IReadOnlyDictionary<string, UploadedDocumentInput> docs,
        bool requireTransportLicense)
    {
        var hasCrPdf = docs.ContainsKey("CR_PDF");
        var hasCrImages = docs.ContainsKey("CR_FRONT") && docs.ContainsKey("CR_BACK");
        if ((!hasCrPdf && !hasCrImages) || !docs.ContainsKey("TAX_CARD"))
        {
            return Result.Failure<bool>(DomainError.Validation(VerificationErrors.PersonalIdSubmitMissingDocuments));
        }

        if (requireTransportLicense && !docs.ContainsKey("TRANSPORT_LICENSE"))
        {
            return Result.Failure<bool>(DomainError.Validation(VerificationErrors.PartnerSubmitTransportLicenseRequired));
        }

        if (!requireTransportLicense && docs.ContainsKey("TRANSPORT_LICENSE"))
        {
            return Result.Failure<bool>(DomainError.Validation(VerificationErrors.CompanySubmitForbiddenDocument));
        }

        return Result.Success(true);
    }

    public static async Task<List<PreparedVerificationDocument>> SaveToStorageAsync(
        Guid userId,
        Guid requestId,
        IEnumerable<UploadedDocumentInput> uploads,
        IFileStorageService fileStorage,
        CancellationToken cancellationToken)
    {
        var prepared = new List<PreparedVerificationDocument>();
        foreach (var doc in uploads)
        {
            var saved = await fileStorage.SaveVerificationDocumentAsync(
                userId,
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

        return prepared;
    }

    public static async Task CleanupFilesAsync(
        IEnumerable<string> storageKeys,
        IFileStorageService fileStorage,
        ILogger? logger,
        CancellationToken cancellationToken)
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
}
