using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.DriverManagement.Application.DTOs;
using Hamoola.DriverManagement.Application.Interfaces;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace Hamoola.UserManagement.Infrastructure.Drafts;

public sealed class DriverLicenseDraftService : IDriverLicenseDraftService
{
    public const string LicenseFrontDocumentType = "LicenseFrontImage";
    public const string LicenseBackDocumentType = "LicenseBackImage";

    private static readonly string[] RequiredDocumentTypes =
    [
        LicenseFrontDocumentType,
        LicenseBackDocumentType
    ];

    private readonly UserManagementDbContext _dbContext;
    private readonly IPhysicalStorageEngine _storageEngine;
    private readonly IDocumentReferenceGuard _referenceGuard;
    private readonly DocumentUploadCoordinator _uploadCoordinator;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<DriverLicenseDraftService> _logger;
    private readonly IVerificationCaseIngestionService? _caseIngestionService;

    public DriverLicenseDraftService(
        UserManagementDbContext dbContext,
        IPhysicalStorageEngine storageEngine,
        IDocumentReferenceGuard referenceGuard,
        TimeProvider timeProvider,
        ILogger<DriverLicenseDraftService> logger,
        IVerificationCaseIngestionService? caseIngestionService = null,
        DocumentUploadCoordinator? uploadCoordinator = null)
    {
        _dbContext = dbContext;
        _storageEngine = storageEngine;
        _referenceGuard = referenceGuard;
        _timeProvider = timeProvider;
        _logger = logger;
        _caseIngestionService = caseIngestionService;
        _uploadCoordinator = uploadCoordinator ?? new DocumentUploadCoordinator(
            dbContext,
            storageEngine,
            referenceGuard,
            timeProvider,
            NullLogger<DocumentUploadCoordinator>.Instance);
    }

    public async Task<DraftOperationResult<DriverLicenseDraftViewDto>> GetMyLicenseDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadDriverAndEnsureDraftAsync<DriverLicenseDraftViewDto>(userId, cancellationToken);
        if (error is not null) return error;

        return DraftOperationResult<DriverLicenseDraftViewDto>.Success(await BuildViewDtoAsync(profile!, draft!, cancellationToken));
    }

    public async Task<DraftOperationResult<DriverLicenseDraftViewDto>> SaveLicenseDraftAsync(
        Guid userId,
        UpdateDriverLicenseDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null)
        {
            return DraftOperationResult<DriverLicenseDraftViewDto>.BadRequest("Invalid update request.");
        }

        var (profile, draft, error) = await LoadDriverAndEnsureDraftAsync<DriverLicenseDraftViewDto>(userId, cancellationToken);
        if (error is not null) return error;

        if (ValidateDraftMutable<DriverLicenseDraftViewDto>(draft!) is { } stateError)
        {
            return stateError;
        }

        if (draft!.EditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<DriverLicenseDraftViewDto>.Conflict(
                $"Concurrency conflict: Expected version {request.ExpectedEditVersion} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        if (request.LicenseType.HasValue && !Enum.IsDefined(request.LicenseType.Value))
        {
            return DraftOperationResult<DriverLicenseDraftViewDto>.BadRequest("Invalid driver license type.");
        }

        var nextIssueDate = request.IssueDate ?? draft.IssueDate;
        var nextExpiryDate = request.ExpiryDate ?? draft.ExpiryDate;
        if (nextIssueDate.HasValue && nextExpiryDate.HasValue && nextExpiryDate.Value != nextIssueDate.Value.AddYears(5))
        {
            return DraftOperationResult<DriverLicenseDraftViewDto>.BadRequest(
                "ExpiryDate must be exactly 5 Gregorian years after IssueDate.",
                "INVALID_LICENSE_EXPIRY_CONSISTENCY");
        }

        var now = _timeProvider.GetUtcNow();
        if (request.LicenseNumber is not null) draft.LicenseNumber = request.LicenseNumber.Trim();
        if (request.LicenseType.HasValue) draft.LicenseType = request.LicenseType.Value;
        if (request.IssueDate.HasValue) draft.IssueDate = request.IssueDate.Value;
        if (request.ExpiryDate.HasValue) draft.ExpiryDate = request.ExpiryDate.Value;
        if (request.IssuingAuthority is not null) draft.IssuingAuthority = request.IssuingAuthority.Trim();

        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;
        draft.ConcurrencyVersion++;

        await _dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<DriverLicenseDraftViewDto>.Success(await BuildViewDtoAsync(profile!, draft, cancellationToken));
    }

    public async Task<DraftOperationResult<DraftDocumentViewDto>> UploadLicenseDocumentAsync(
        Guid userId,
        string documentType,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(documentType) || contentStream is null)
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest("Invalid upload parameters.");
        }

        if (expectedEditVersion <= 0)
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest(
                "expectedEditVersion is required and must be greater than zero.",
                "EXPECTED_EDIT_VERSION_REQUIRED");
        }

        if (!RequiredDocumentTypes.Contains(documentType, StringComparer.OrdinalIgnoreCase))
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest(
                $"DocumentType '{documentType}' is not valid for DriverLicenseDraft. Allowed: {LicenseFrontDocumentType}, {LicenseBackDocumentType}.");
        }

        var canonicalDocType = RequiredDocumentTypes.First(d => string.Equals(d, documentType, StringComparison.OrdinalIgnoreCase));

        var (profile, draft, docError) = await LoadDriverAndEnsureDraftAsync<DraftDocumentViewDto>(userId, cancellationToken);
        if (docError is not null) return docError;

        if (ValidateDraftMutable<DraftDocumentViewDto>(draft!) is { } stateError)
        {
            return stateError;
        }

        if (draft!.EditVersion != expectedEditVersion)
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                $"Concurrency conflict: Expected version {expectedEditVersion} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var existingActive = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(
                d => d.UserProfileId == profile!.Id && d.DocumentType == canonicalDocType && d.DocumentStatus != "Superseded",
                cancellationToken);

        if (existingActive is not null)
        {
            if (existingActive.DocumentStatus == "PendingPromotion")
            {
                return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                    $"A document upload of type '{canonicalDocType}' is already committed and pending storage promotion recovery.",
                    "DOCUMENT_UPLOAD_PENDING_RECOVERY");
            }

            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                $"An active document of type '{canonicalDocType}' already exists. Use replacement (PUT) instead.",
                "DOCUMENT_ALREADY_EXISTS");
        }

        if (await HasActiveUploadOperationAsync(profile!.Id, canonicalDocType, cancellationToken))
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                "An upload operation for this document type is still awaiting recovery.",
                "UPLOAD_IN_PROGRESS");
        }

        var uploadResult = await _uploadCoordinator.ExecuteUploadAsync(
            profile!,
            null,
            "DraftUpload",
            canonicalDocType,
            originalFileName,
            declaredContentType,
            contentStream,
            expectedEditVersion,
            replacedDoc: null,
            cancellationToken,
            licenseDraft: draft);

        if (!uploadResult.Succeeded)
        {
            return ToFailureResult<DraftDocumentViewDto>(uploadResult);
        }

        return DraftOperationResult<DraftDocumentViewDto>.Success(
            ToDraftDocumentView(uploadResult.Value.Document),
            uploadResult.StatusCode);
    }

    public async Task<DraftOperationResult<DraftDocumentViewDto>> ReplaceLicenseDocumentAsync(
        Guid userId,
        Guid documentId,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty || documentId == Guid.Empty || contentStream is null)
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest("Invalid replacement parameters.");
        }

        if (expectedEditVersion <= 0)
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest(
                "expectedEditVersion is required and must be greater than zero.",
                "EXPECTED_EDIT_VERSION_REQUIRED");
        }

        var (profile, draft, docError) = await LoadDriverAndEnsureDraftAsync<DraftDocumentViewDto>(userId, cancellationToken);
        if (docError is not null) return docError;

        if (ValidateDraftMutable<DraftDocumentViewDto>(draft!) is { } stateError)
        {
            return stateError;
        }

        if (draft!.EditVersion != expectedEditVersion)
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                $"Concurrency conflict: Expected version {expectedEditVersion} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var existingDoc = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(
                d => d.Id == documentId
                  && d.UserProfileId == profile!.Id
                  && RequiredDocumentTypes.Contains(d.DocumentType)
                  && d.DocumentStatus != "Superseded",
                cancellationToken);

        if (existingDoc is null)
        {
            return DraftOperationResult<DraftDocumentViewDto>.NotFound("Active driver license document to replace was not found.");
        }

        if (existingDoc.DocumentStatus == "PendingPromotion")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                "Document upload is currently pending storage promotion recovery.",
                "UPLOAD_IN_PROGRESS");
        }

        if (await HasActiveUploadOperationAsync(profile!.Id, existingDoc.DocumentType, cancellationToken))
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                "An upload operation for this document type is still awaiting recovery.",
                "UPLOAD_IN_PROGRESS");
        }

        var uploadResult = await _uploadCoordinator.ExecuteUploadAsync(
            profile!,
            null,
            "DraftReplace",
            existingDoc.DocumentType,
            originalFileName,
            declaredContentType,
            contentStream,
            expectedEditVersion,
            replacedDoc: existingDoc,
            cancellationToken,
            licenseDraft: draft);

        if (!uploadResult.Succeeded)
        {
            return ToFailureResult<DraftDocumentViewDto>(uploadResult);
        }

        return DraftOperationResult<DraftDocumentViewDto>.Success(
            ToDraftDocumentView(uploadResult.Value.Document),
            200);
    }

    public async Task<DraftOperationResult<bool>> DeleteLicenseDocumentAsync(
        Guid userId,
        Guid documentId,
        int expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty || documentId == Guid.Empty)
        {
            return DraftOperationResult<bool>.BadRequest("Invalid deletion parameters.");
        }

        if (expectedEditVersion <= 0)
        {
            return DraftOperationResult<bool>.BadRequest(
                "expectedEditVersion is required and must be greater than zero.",
                "EXPECTED_EDIT_VERSION_REQUIRED");
        }

        var (profile, draft, docError) = await LoadDriverAndEnsureDraftAsync<bool>(userId, cancellationToken);
        if (docError is not null) return docError;

        if (ValidateDraftMutable<bool>(draft!) is { } stateError)
        {
            return stateError;
        }

        if (draft!.EditVersion != expectedEditVersion)
        {
            return DraftOperationResult<bool>.Conflict(
                $"Concurrency conflict: Expected version {expectedEditVersion} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var existingDoc = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(
                d => d.Id == documentId
                  && d.UserProfileId == profile!.Id
                  && RequiredDocumentTypes.Contains(d.DocumentType)
                  && d.DocumentStatus != "Superseded",
                cancellationToken);

        if (existingDoc is null)
        {
            return DraftOperationResult<bool>.NotFound("Driver license document not found in active draft.");
        }

        if (existingDoc.DocumentStatus == "PendingPromotion")
        {
            return DraftOperationResult<bool>.Conflict(
                "Document upload is currently pending storage promotion recovery.",
                "UPLOAD_IN_PROGRESS");
        }

        if (await HasActiveUploadOperationAsync(profile!.Id, existingDoc.DocumentType, cancellationToken))
        {
            return DraftOperationResult<bool>.Conflict(
                "An upload operation for this document type is still awaiting recovery.",
                "UPLOAD_IN_PROGRESS");
        }

        bool hasHistoricalReferences =
            await _referenceGuard.HasHistoricalReferencesAsync(existingDoc.StoragePath, cancellationToken) ||
            await _referenceGuard.HasHistoricalReferencesByDocumentIdAsync(existingDoc.Id, cancellationToken);

        var now = _timeProvider.GetUtcNow();

        if (hasHistoricalReferences)
        {
            existingDoc.DocumentStatus = "Superseded";
            existingDoc.UpdatedAtUtc = now;
        }
        else
        {
            _dbContext.ProfileDocuments.Remove(existingDoc);
        }

        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;
        draft.ConcurrencyVersion++;

        try
        {
            await _dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return DraftOperationResult<bool>.Conflict(
                "Concurrency conflict: Draft was modified concurrently during document deletion.",
                "CONCURRENCY_CONFLICT");
        }

        if (!hasHistoricalReferences)
        {
            try
            {
                await _storageEngine.DeleteFileAsync(existingDoc.StoragePath, CancellationToken.None);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to delete physical file {Path} after license document deletion", existingDoc.StoragePath);
            }
        }

        return DraftOperationResult<bool>.Success(true);
    }

    public async Task<DocumentDownloadResult> GetLicenseDocumentStreamAsync(
        Guid userId,
        Guid documentId,
        ClaimsPrincipal caller,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty || documentId == Guid.Empty)
        {
            return DocumentDownloadResult.Failed("INVALID_REQUEST", "User or document ID is invalid.");
        }

        var document = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Include(d => d.UserProfile)
            .FirstOrDefaultAsync(d => d.Id == documentId && RequiredDocumentTypes.Contains(d.DocumentType), cancellationToken);

        if (document is null || document.DocumentStatus is "PendingPromotion" or "Superseded")
        {
            return DocumentDownloadResult.Failed("NOT_FOUND", "Document not found.");
        }

        var isOwner = document.UserProfile?.UserId == userId
            && document.UserProfile.AccountType == UserAccountType.Driver;

        var isReviewerOrAdmin = caller.IsInRole("Admin")
            || caller.IsInRole("VerificationReviewer")
            || caller.HasClaim("role", "Admin")
            || caller.HasClaim("role", "VerificationReviewer");

        if (!isOwner && !isReviewerOrAdmin)
        {
            return DocumentDownloadResult.Failed("FORBIDDEN", "You do not have permission to view this document.");
        }

        if (!await _storageEngine.FileExistsAsync(document.StoragePath, cancellationToken))
        {
            return DocumentDownloadResult.Failed("FILE_MISSING", "Physical file missing on disk.");
        }

        var stream = await _storageEngine.OpenReadStreamAsync(document.StoragePath, cancellationToken);
        return DocumentDownloadResult.Success(
            stream,
            document.FileName,
            document.MimeType,
            document.FileSizeBytes,
            document.Sha256Hash);
    }

    public async Task<DraftOperationResult<DriverLicenseReadinessDto>> GetLicenseReadinessAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadDriverAndEnsureDraftAsync<DriverLicenseReadinessDto>(userId, cancellationToken);
        if (error is not null) return error;

        var readiness = await EvaluateReadinessAsync(profile!.Id, draft!, cancellationToken);
        return DraftOperationResult<DriverLicenseReadinessDto>.Success(readiness);
    }

    public async Task<DraftOperationResult<SubmitDriverLicenseDraftResponse>> SubmitLicenseDraftAsync(
        Guid userId,
        SubmitDriverLicenseDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null)
        {
            return DraftOperationResult<SubmitDriverLicenseDraftResponse>.BadRequest("Invalid submission request.");
        }

        var (profile, draft, error) = await LoadDriverAndEnsureDraftAsync<SubmitDriverLicenseDraftResponse>(userId, cancellationToken);
        if (error is not null) return error;

        if (ValidateDraftMutable<SubmitDriverLicenseDraftResponse>(draft!, isSubmit: true) is { } stateError)
        {
            return stateError;
        }

        if (draft!.EditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<SubmitDriverLicenseDraftResponse>.Conflict(
                $"Concurrency conflict: Expected version {request.ExpectedEditVersion} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var readiness = await EvaluateReadinessAsync(profile!.Id, draft, cancellationToken);
        if (readiness.RejectedDocumentsToReplace.Count > 0)
        {
            return new DraftOperationResult<SubmitDriverLicenseDraftResponse>
            {
                Succeeded = false,
                StatusCode = 422,
                ErrorCode = "REJECTED_DOCUMENTS_NOT_REPLACED",
                ErrorMessage = $"Rejected documents must be replaced before submission: {string.Join(", ", readiness.RejectedDocumentsToReplace)}."
            };
        }

        if (!readiness.IsReady)
        {
            return new DraftOperationResult<SubmitDriverLicenseDraftResponse>
            {
                Succeeded = false,
                StatusCode = 422,
                ErrorCode = "DRIVER_LICENSE_DRAFT_INCOMPLETE",
                ErrorMessage = "Driver license draft is incomplete."
            };
        }

        var now = _timeProvider.GetUtcNow();
        var activeDocs = await _dbContext.ProfileDocuments
            .Where(d => d.UserProfileId == profile.Id
                     && RequiredDocumentTypes.Contains(d.DocumentType)
                     && d.DocumentStatus != "Superseded"
                     && d.DocumentStatus != "PendingPromotion")
            .OrderBy(d => d.DocumentType)
            .ToListAsync(cancellationToken);

        var maxSubmission = await _dbContext.VerificationSnapshots
            .Where(s => s.UserProfileId == profile.Id)
            .Select(s => (int?)s.SubmissionNumber)
            .MaxAsync(cancellationToken) ?? 0;
        var nextSubmissionNumber = maxSubmission + 1;

        var snapshotPayloadObj = new
        {
            licenseNumber = draft.LicenseNumber,
            licenseType = draft.LicenseType?.ToString(),
            issueDate = draft.IssueDate?.ToString("yyyy-MM-dd"),
            expiryDate = draft.ExpiryDate?.ToString("yyyy-MM-dd"),
            issuingAuthority = draft.IssuingAuthority,
            documents = activeDocs.Select(d => new
            {
                d.DocumentType,
                d.FileName,
                d.Sha256Hash,
                d.FileSizeBytes
            }).ToArray()
        };

        var snapshotJson = JsonSerializer.Serialize(snapshotPayloadObj);
        var sha256 = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(snapshotJson))).ToLowerInvariant();

        var snapshot = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = nextSubmissionNumber,
            AccountType = profile.AccountType.ToString(),
            DraftSubjectType = DraftSubjectType.DriverLicense,
            SnapshotDataPayload = snapshotJson,
            SnapshotSha256 = sha256,
            CapturedAtUtc = now
        };

        var snapshotDocs = activeDocs.Select(d => new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = snapshot.Id,
            DocumentId = d.Id,
            DocumentType = d.DocumentType,
            FileName = d.FileName,
            MimeType = d.MimeType,
            FileSizeBytes = d.FileSizeBytes,
            StoragePath = d.StoragePath,
            Sha256Hash = d.Sha256Hash,
            ExpiryDate = d.ExpiryDate,
            CapturedAtUtc = now
        }).ToList();

        var vRequest = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SnapshotId = snapshot.Id,
            SubmissionNumber = nextSubmissionNumber,
            DraftSubjectType = DraftSubjectType.DriverLicense,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            IngestionStatus = CaseIngestionStatus.NotAttempted
        };

        draft.DraftStatus = "Submitted";
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;
        draft.ConcurrencyVersion++;

        _dbContext.VerificationSnapshots.Add(snapshot);
        _dbContext.VerificationSnapshotDocuments.AddRange(snapshotDocs);
        _dbContext.VerificationRequests.Add(vRequest);
        await _dbContext.SaveChangesAsync(cancellationToken);

        Guid? caseId = null;
        if (_caseIngestionService is not null)
        {
            var ingestionRes = await _caseIngestionService.IngestCaseAsync(new VerificationCaseIngestionRequest(
                vRequest.Id,
                profile.UserId,
                profile.Id,
                snapshot.Id,
                profile.AccountType.ToString(),
                nextSubmissionNumber,
                profile.FullName,
                string.Empty,
                now,
                DraftSubjectType.DriverLicense), cancellationToken);

            if (ingestionRes.Succeeded && ingestionRes.VerificationCaseId.HasValue)
            {
                caseId = ingestionRes.VerificationCaseId.Value;
                vRequest.IngestionStatus = CaseIngestionStatus.Delivered;
                vRequest.IngestionCaseId = caseId;
                vRequest.IngestionDeliveredAtUtc = _timeProvider.GetUtcNow();
            }
            else
            {
                vRequest.IngestionStatus = CaseIngestionStatus.RetryPending;
                vRequest.LastIngestionError = ingestionRes.ErrorMessage;
                vRequest.NextIngestionRetryAtUtc = _timeProvider.GetUtcNow().AddSeconds(30);
            }
            vRequest.IngestionAttemptCount = 1;
            vRequest.LastIngestionAttemptAtUtc = _timeProvider.GetUtcNow();
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        return DraftOperationResult<SubmitDriverLicenseDraftResponse>.Success(
            new SubmitDriverLicenseDraftResponse(snapshot.Id, vRequest.Id, caseId, draft.DraftStatus, nextSubmissionNumber));
    }

    private async Task<DriverLicenseReadinessDto> EvaluateReadinessAsync(
        Guid userProfileId,
        DriverLicenseDraft draft,
        CancellationToken cancellationToken)
    {
        var missingFields = new List<string>();
        if (string.IsNullOrWhiteSpace(draft.LicenseNumber)) missingFields.Add("LicenseNumber");
        if (!draft.LicenseType.HasValue) missingFields.Add("LicenseType");
        if (!draft.IssueDate.HasValue) missingFields.Add("IssueDate");
        if (!draft.ExpiryDate.HasValue) missingFields.Add("ExpiryDate");
        if (string.IsNullOrWhiteSpace(draft.IssuingAuthority)) missingFields.Add("IssuingAuthority");

        if (draft.IssueDate.HasValue && draft.ExpiryDate.HasValue && draft.ExpiryDate.Value != draft.IssueDate.Value.AddYears(5))
        {
            missingFields.Add("ExpiryDateConsistency");
        }

        var activeDocs = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == userProfileId
                     && RequiredDocumentTypes.Contains(d.DocumentType)
                     && d.DocumentStatus != "Superseded"
                     && d.DocumentStatus != "PendingPromotion")
            .ToListAsync(cancellationToken);

        var activeOpTypes = await _dbContext.DocumentUploadOperations
            .AsNoTracking()
            .Where(o => o.UserProfileId == userProfileId
                     && RequiredDocumentTypes.Contains(o.DocumentType)
                     && o.Status != DocumentUploadStatus.Completed
                     && o.Status != DocumentUploadStatus.Compensated
                     && !o.IsPermanentFailure)
            .Select(o => o.DocumentType)
            .ToListAsync(cancellationToken);

        var missingDocs = RequiredDocumentTypes
            .Where(req => !activeDocs.Any(d => d.DocumentType == req) || activeOpTypes.Contains(req))
            .ToList();

        var rejectedDocs = activeDocs
            .Where(d => d.DocumentStatus == "Rejected")
            .Select(d => d.DocumentType)
            .ToList();

        bool isReady = missingFields.Count == 0 && missingDocs.Count == 0 && rejectedDocs.Count == 0;
        return new DriverLicenseReadinessDto(isReady, missingFields, missingDocs, rejectedDocs);
    }

    private async Task<(UserProfile? Profile, DriverLicenseDraft? Draft, DraftOperationResult<T>? Error)> LoadDriverAndEnsureDraftAsync<T>(
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return (null, null, DraftOperationResult<T>.BadRequest("User ID cannot be empty."));
        }

        var profile = await _dbContext.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);
        if (profile is null)
        {
            return (null, null, DraftOperationResult<T>.NotFound("User profile not found."));
        }

        if (profile.AccountType != UserAccountType.Driver)
        {
            return (null, null, DraftOperationResult<T>.Forbidden("Driver license draft is restricted to Driver accounts."));
        }

        var draft = await _dbContext.DriverLicenseDrafts.FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);
        if (draft is null)
        {
            var now = _timeProvider.GetUtcNow();
            draft = new DriverLicenseDraft
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                DraftStatus = "Draft",
                EditVersion = 1,
                LastActivityAtUtc = now,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
                ConcurrencyVersion = 1
            };
            _dbContext.DriverLicenseDrafts.Add(draft);
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        return (profile, draft, null);
    }

    private static DraftOperationResult<T>? ValidateDraftMutable<T>(DriverLicenseDraft draft, bool isSubmit = false)
    {
        if (draft.DraftStatus == "Frozen")
        {
            return DraftOperationResult<T>.Conflict(
                "Driver license draft is frozen. Preview only until resumed.",
                "DRAFT_FROZEN");
        }

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<T>.Conflict(
                isSubmit
                    ? "Driver license draft is already submitted and locked for review."
                    : "Driver license draft is currently locked while under review.",
                isSubmit ? "DRAFT_ALREADY_SUBMITTED" : "DRAFT_LOCKED");
        }

        if (draft.DraftStatus == "Approved")
        {
            return DraftOperationResult<T>.Conflict(
                "Approved driver license draft cannot be modified.",
                "DRAFT_APPROVED");
        }

        return null;
    }

    private Task<bool> HasActiveUploadOperationAsync(
        Guid userProfileId,
        string documentType,
        CancellationToken cancellationToken) =>
        _dbContext.DocumentUploadOperations.AnyAsync(
            o => o.UserProfileId == userProfileId
              && o.DocumentType == documentType
              && o.Status != DocumentUploadStatus.Completed
              && o.Status != DocumentUploadStatus.Compensated
              && !o.IsPermanentFailure
              && !o.IsExhausted,
            cancellationToken);

    private static DraftOperationResult<T> ToFailureResult<T>(
        DraftOperationResult<(ProfileDocument Document, DocumentUploadOperation Operation)> failure) =>
        new()
        {
            Succeeded = false,
            StatusCode = failure.StatusCode,
            ErrorCode = failure.ErrorCode,
            ErrorMessage = failure.ErrorMessage
        };

    private static DraftDocumentViewDto ToDraftDocumentView(ProfileDocument doc) =>
        new(
            doc.Id,
            doc.DocumentType,
            doc.FileName,
            doc.MimeType,
            doc.FileSizeBytes,
            doc.DocumentStatus,
            doc.DocumentNumber,
            doc.IssueDate,
            doc.ExpiryDate,
            doc.RejectionReason,
            doc.UpdatedAtUtc);

    private async Task<DriverLicenseDraftViewDto> BuildViewDtoAsync(
        UserProfile profile,
        DriverLicenseDraft draft,
        CancellationToken cancellationToken)
    {
        var docs = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == profile.Id
                     && RequiredDocumentTypes.Contains(d.DocumentType)
                     && d.DocumentStatus != "Superseded"
                     && d.DocumentStatus != "PendingPromotion")
            .OrderBy(d => d.DocumentType)
            .Select(d => new DraftDocumentViewDto(
                d.Id,
                d.DocumentType,
                d.FileName,
                d.MimeType,
                d.FileSizeBytes,
                d.DocumentStatus,
                d.DocumentNumber,
                d.IssueDate,
                d.ExpiryDate,
                d.RejectionReason,
                d.UpdatedAtUtc))
            .ToListAsync(cancellationToken);

        var driverProfile = await _dbContext.DriverProfiles
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);

        var official = driverProfile is null ? null : new OfficialDriverLicenseViewDto(
            driverProfile.IsDriverLicenseApproved,
            driverProfile.DriverLicenseNumber,
            driverProfile.LicenseType,
            driverProfile.LicenseIssueDate,
            driverProfile.LicenseExpiryDate,
            driverProfile.LicenseIssuingAuthority,
            driverProfile.ApprovedLicenseSnapshotId,
            driverProfile.OfficialLicenseVersion);

        var pendingOps = await PendingUploadOperationsReader.GetForSectionAsync(
            _dbContext,
            profile.Id,
            RequiredDocumentTypes,
            licenseOnly: true,
            cancellationToken);

        string? rejectionReasonSummary = null;
        if (string.Equals(draft.DraftStatus, "ActionRequired", StringComparison.Ordinal))
        {
            rejectionReasonSummary = await _dbContext.VerificationRequests
                .AsNoTracking()
                .Where(r => r.UserProfileId == profile.Id
                         && r.DraftSubjectType == DraftSubjectType.DriverLicense
                         && r.RequestStatus == "Rejected")
                .OrderByDescending(r => r.DecidedAtUtc ?? r.UpdatedAtUtc)
                .Select(r => r.RejectionReasonSummary)
                .FirstOrDefaultAsync(cancellationToken);
        }

        return new DriverLicenseDraftViewDto(
            draft.Id,
            draft.UserProfileId,
            draft.DraftStatus,
            draft.LicenseNumber,
            draft.LicenseType,
            draft.IssueDate,
            draft.ExpiryDate,
            draft.IssuingAuthority,
            draft.EditVersion,
            draft.LastActivityAtUtc,
            docs,
            official,
            rejectionReasonSummary,
            pendingOps);
    }
}
