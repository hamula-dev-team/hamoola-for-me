using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Features.DriverLicense.DTOs;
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
        var (profile, draft, error) = await LoadDriverAndEnsureDraftAsync(userId, cancellationToken);
        if (error is not null) return error;

        return DraftOperationResult<DriverLicenseDraftViewDto>.Success(await BuildViewDtoAsync(profile!, draft!, cancellationToken));
    }

    public async Task<DraftOperationResult<DriverLicenseDraftViewDto>> SaveLicenseDraftAsync(
        Guid userId,
        UpdateDriverLicenseDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadDriverAndEnsureDraftAsync(userId, cancellationToken);
        if (error is not null) return error;

        if (draft!.DraftStatus == "Submitted")
        {
            return DraftOperationResult<DriverLicenseDraftViewDto>.Conflict(
                "Driver license draft is currently locked while under review.",
                "DRAFT_LOCKED");
        }

        if (draft.EditVersion != request.ExpectedEditVersion)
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

        if (draft.DraftStatus == "Approved")
        {
            draft.DraftStatus = "Draft";
        }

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
        int? expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        if (!RequiredDocumentTypes.Contains(documentType, StringComparer.OrdinalIgnoreCase))
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest(
                $"DocumentType '{documentType}' is not valid for DriverLicenseDraft. Allowed: {LicenseFrontDocumentType}, {LicenseBackDocumentType}.");
        }

        var canonicalDocType = RequiredDocumentTypes.First(d => string.Equals(d, documentType, StringComparison.OrdinalIgnoreCase));

        var (profile, draft, docError) = await LoadDriverAndEnsureDraftForDocAsync(userId, cancellationToken);
        if (docError is not null) return docError;

        if (draft!.DraftStatus == "Submitted")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                "Driver license draft is currently locked while under review.",
                "DRAFT_LOCKED");
        }

        if (expectedEditVersion.HasValue && draft.EditVersion != expectedEditVersion.Value)
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                $"Concurrency conflict: Expected version {expectedEditVersion.Value} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var existingActive = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(
                d => d.UserProfileId == profile!.Id && d.DocumentType == canonicalDocType && d.DocumentStatus != "Superseded",
                cancellationToken);

        var operationKind = existingActive is null ? "DraftUpload" : "DraftReplace";
        var uploadResult = await _uploadCoordinator.ExecuteUploadAsync(
            profile!,
            null,
            operationKind,
            canonicalDocType,
            originalFileName,
            declaredContentType,
            contentStream,
            expectedEditVersion,
            existingActive,
            cancellationToken);

        if (!uploadResult.Succeeded)
        {
            return new DraftOperationResult<DraftDocumentViewDto>
            {
                Succeeded = false,
                StatusCode = uploadResult.StatusCode,
                ErrorCode = uploadResult.ErrorCode,
                ErrorMessage = uploadResult.ErrorMessage
            };
        }

        var now = _timeProvider.GetUtcNow();
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;
        draft.ConcurrencyVersion++;
        await _dbContext.SaveChangesAsync(cancellationToken);

        var doc = uploadResult.Value.Document;
        return DraftOperationResult<DraftDocumentViewDto>.Success(new DraftDocumentViewDto(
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
            doc.UpdatedAtUtc), uploadResult.StatusCode);
    }

    public async Task<DraftOperationResult<DriverLicenseReadinessDto>> GetLicenseReadinessAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadDriverAndEnsureDraftAsync(userId, cancellationToken);
        if (error is not null)
        {
            return new DraftOperationResult<DriverLicenseReadinessDto>
            {
                Succeeded = false,
                StatusCode = error.StatusCode,
                ErrorCode = error.ErrorCode,
                ErrorMessage = error.ErrorMessage
            };
        }

        var readiness = await EvaluateReadinessAsync(profile!.Id, draft!, cancellationToken);
        return DraftOperationResult<DriverLicenseReadinessDto>.Success(readiness);
    }

    public async Task<DraftOperationResult<SubmitDriverLicenseDraftResponse>> SubmitLicenseDraftAsync(
        Guid userId,
        SubmitDriverLicenseDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadDriverAndEnsureDraftAsync(userId, cancellationToken);
        if (error is not null)
        {
            return new DraftOperationResult<SubmitDriverLicenseDraftResponse>
            {
                Succeeded = false,
                StatusCode = error.StatusCode,
                ErrorCode = error.ErrorCode,
                ErrorMessage = error.ErrorMessage
            };
        }

        if (draft!.DraftStatus == "Submitted")
        {
            return DraftOperationResult<SubmitDriverLicenseDraftResponse>.Conflict(
                "Driver license draft is already submitted and locked for review.",
                "DRAFT_ALREADY_SUBMITTED");
        }

        if (draft.EditVersion != request.ExpectedEditVersion)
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
                     && d.DocumentStatus != "Superseded")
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
                     && d.DocumentStatus != "Superseded")
            .ToListAsync(cancellationToken);

        var missingDocs = RequiredDocumentTypes
            .Where(req => !activeDocs.Any(d => d.DocumentType == req))
            .ToList();

        var rejectedDocs = activeDocs
            .Where(d => d.DocumentStatus == "Rejected")
            .Select(d => d.DocumentType)
            .ToList();

        bool isReady = missingFields.Count == 0 && missingDocs.Count == 0 && rejectedDocs.Count == 0;
        return new DriverLicenseReadinessDto(isReady, missingFields, missingDocs, rejectedDocs);
    }

    private async Task<(UserProfile? Profile, DriverLicenseDraft? Draft, DraftOperationResult<DriverLicenseDraftViewDto>? Error)> LoadDriverAndEnsureDraftAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return (null, null, DraftOperationResult<DriverLicenseDraftViewDto>.BadRequest("User ID cannot be empty."));
        }

        var profile = await _dbContext.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);
        if (profile is null)
        {
            return (null, null, DraftOperationResult<DriverLicenseDraftViewDto>.NotFound("User profile not found."));
        }

        if (profile.AccountType != UserAccountType.Driver)
        {
            return (null, null, DraftOperationResult<DriverLicenseDraftViewDto>.Forbidden("Driver license draft is restricted to Driver accounts."));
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

    private async Task<(UserProfile? Profile, DriverLicenseDraft? Draft, DraftOperationResult<DraftDocumentViewDto>? Error)> LoadDriverAndEnsureDraftForDocAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var (profile, draft, error) = await LoadDriverAndEnsureDraftAsync(userId, cancellationToken);
        if (error is not null)
        {
            return (null, null, new DraftOperationResult<DraftDocumentViewDto>
            {
                Succeeded = false,
                StatusCode = error.StatusCode,
                ErrorCode = error.ErrorCode,
                ErrorMessage = error.ErrorMessage
            });
        }
        return (profile, draft, null);
    }

    private async Task<DriverLicenseDraftViewDto> BuildViewDtoAsync(
        UserProfile profile,
        DriverLicenseDraft draft,
        CancellationToken cancellationToken)
    {
        var docs = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == profile.Id
                     && RequiredDocumentTypes.Contains(d.DocumentType)
                     && d.DocumentStatus != "Superseded")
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
            official);
    }
}
