using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Infrastructure.TransportOffices;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Hamoola.UserManagement.Infrastructure.Drafts;

public sealed class TransportOfficeLicenseDraftService : ITransportOfficeLicenseDraftService
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    private readonly UserManagementDbContext _dbContext;
    private readonly TimeProvider _timeProvider;
    private readonly DocumentUploadCoordinator _uploadCoordinator;
    private readonly IVerificationCaseIngestionService? _caseIngestionService;

    public TransportOfficeLicenseDraftService(
        UserManagementDbContext dbContext,
        IPhysicalStorageEngine storageEngine,
        IDocumentReferenceGuard referenceGuard,
        TimeProvider timeProvider,
        DocumentUploadCoordinator? uploadCoordinator = null,
        IVerificationCaseIngestionService? caseIngestionService = null)
    {
        _dbContext = dbContext;
        _timeProvider = timeProvider;
        _caseIngestionService = caseIngestionService;
        _uploadCoordinator = uploadCoordinator ?? new DocumentUploadCoordinator(
            dbContext,
            storageEngine,
            referenceGuard,
            timeProvider,
            NullLogger<DocumentUploadCoordinator>.Instance);
    }

    public async Task<DraftOperationResult<TransportOfficeLicenseDraftViewDto>> GetLicenseDraftAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateIdentityGateAsync<TransportOfficeLicenseDraftViewDto>(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var view = await BuildViewAsync(gate.Profile!, gate.Draft!, cancellationToken);
        return DraftOperationResult<TransportOfficeLicenseDraftViewDto>.Success(view);
    }

    public async Task<DraftOperationResult<TransportOfficeLicenseDraftViewDto>> SaveLicenseDraftAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        UpdateTransportOfficeLicenseRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null)
        {
            return DraftOperationResult<TransportOfficeLicenseDraftViewDto>.BadRequest("Invalid license draft request.");
        }

        var gate = await ValidateIdentityGateAsync<TransportOfficeLicenseDraftViewDto>(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = gate.Draft!;

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<TransportOfficeLicenseDraftViewDto>.Conflict(
                "License draft is locked while under administrative review.",
                "LICENSE_DRAFT_LOCKED");
        }

        if (draft.DraftStatus == "FinalRejected")
        {
            return DraftOperationResult<TransportOfficeLicenseDraftViewDto>.Conflict(
                "Final-rejected license request cannot be edited. Start a new cycle instead.",
                "FINAL_REJECTED_START_NEW_CYCLE");
        }

        if (draft.EditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<TransportOfficeLicenseDraftViewDto>.Conflict(
                $"Concurrency conflict: Expected edit version {request.ExpectedEditVersion} does not match current version {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var data = new TransportOfficeLicenseDraftData(
            activityKind,
            request.TransportLicenseNumber?.Trim(),
            request.IssuingAuthorityId,
            request.IsOtherIssuingAuthority,
            request.IsOtherIssuingAuthority ? request.CustomIssuingAuthorityName?.Trim() : null,
            request.LicenseGovernorateCode?.Trim(),
            request.LicenseBranchName?.Trim(),
            request.LicensedEntityName?.Trim(),
            request.LicensedActivityText?.Trim(),
            request.TransportCategory?.Trim(),
            request.LicenseIssueDate,
            request.LicenseExpiryDate);

        var now = _timeProvider.GetUtcNow();
        var today = DateOnly.FromDateTime(now.UtcDateTime);
        var dateErrors = TransportOfficeDateValidator.ValidateLicenseDates(data, today);
        if (dateErrors.Count > 0)
        {
            return DraftOperationResult<TransportOfficeLicenseDraftViewDto>.BadRequest(
                string.Join(" ", dateErrors),
                "INVALID_DATE_CONSISTENCY");
        }

        draft.LicensePayload = JsonSerializer.Serialize(data, JsonOptions);
        draft.DraftStatus = "Draft";
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;

        await _dbContext.SaveChangesAsync(cancellationToken);
        var view = await BuildViewAsync(profile, draft, cancellationToken);
        return DraftOperationResult<TransportOfficeLicenseDraftViewDto>.Success(view);
    }

    public async Task<DraftOperationResult<DraftDocumentViewDto>> UploadLicenseDocumentAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        string documentType,
        int? expectedEditVersion,
        IFormFile file,
        CancellationToken cancellationToken = default)
    {
        var allowed = GetAllowedDocs(activityKind);
        if (string.IsNullOrWhiteSpace(documentType) || !allowed.Contains(documentType))
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest(
                $"Document type '{documentType}' is not allowed for {activityKind}.",
                "INVALID_DOCUMENT_TYPE");
        }

        var gate = await ValidateIdentityGateAsync<DraftDocumentViewDto>(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = gate.Draft!;

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict("License draft is locked while under review.", "LICENSE_DRAFT_LOCKED");
        }

        if (draft.DraftStatus == "FinalRejected")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict("Final-rejected license request cannot be edited. Start a new cycle.", "FINAL_REJECTED_START_NEW_CYCLE");
        }

        if (expectedEditVersion.HasValue && draft.EditVersion != expectedEditVersion.Value)
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict("Concurrency conflict.", "CONCURRENCY_CONFLICT");
        }

        if (file is null || file.Length == 0)
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest("File is empty.", "EMPTY_FILE");
        }

        var existingActive = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(
                d => d.UserProfileId == profile.Id && d.DocumentType == documentType.Trim() && d.DocumentStatus != "Superseded",
                cancellationToken);

        var operationKind = existingActive is null ? "DraftUpload" : "DraftReplace";
        await using var stream = file.OpenReadStream();
        var uploadResult = await _uploadCoordinator.ExecuteUploadAsync(
            profile,
            null,
            operationKind,
            documentType.Trim(),
            file.FileName,
            file.ContentType,
            stream,
            expectedEditVersion ?? draft.EditVersion,
            existingActive,
            cancellationToken);

        if (!uploadResult.Succeeded || uploadResult.Value.Document is null)
        {
            return new DraftOperationResult<DraftDocumentViewDto>
            {
                Succeeded = false,
                StatusCode = uploadResult.StatusCode,
                ErrorCode = uploadResult.ErrorCode ?? "UPLOAD_FAILED",
                ErrorMessage = uploadResult.ErrorMessage ?? "Upload failed."
            };
        }

        var now = _timeProvider.GetUtcNow();
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;
        await _dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<DraftDocumentViewDto>.Success(ToDocView(uploadResult.Value.Document), 201);
    }

    public async Task<DraftOperationResult<DraftDocumentViewDto>> ReplaceLicenseDocumentAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        Guid documentId,
        int? expectedEditVersion,
        IFormFile file,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateIdentityGateAsync<DraftDocumentViewDto>(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = gate.Draft!;

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict("License draft is locked while under review.", "LICENSE_DRAFT_LOCKED");
        }

        if (expectedEditVersion.HasValue && draft.EditVersion != expectedEditVersion.Value)
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict("Concurrency conflict.", "CONCURRENCY_CONFLICT");
        }

        var existingDoc = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserProfileId == profile.Id && d.DocumentStatus != "Superseded", cancellationToken);
        if (existingDoc is null)
        {
            return DraftOperationResult<DraftDocumentViewDto>.NotFound("Document not found.", "DOCUMENT_NOT_FOUND");
        }

        if (!GetAllowedDocs(activityKind).Contains(existingDoc.DocumentType))
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest("Document does not belong to this activity license scope.", "INVALID_DOCUMENT_TYPE");
        }

        if (file is null || file.Length == 0)
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest("File is empty.", "EMPTY_FILE");
        }

        await using var stream = file.OpenReadStream();
        var uploadResult = await _uploadCoordinator.ExecuteUploadAsync(
            profile,
            null,
            "DraftReplace",
            existingDoc.DocumentType,
            file.FileName,
            file.ContentType,
            stream,
            expectedEditVersion ?? draft.EditVersion,
            existingDoc,
            cancellationToken);

        if (!uploadResult.Succeeded || uploadResult.Value.Document is null)
        {
            return new DraftOperationResult<DraftDocumentViewDto>
            {
                Succeeded = false,
                StatusCode = uploadResult.StatusCode,
                ErrorCode = uploadResult.ErrorCode ?? "REPLACEMENT_FAILED",
                ErrorMessage = uploadResult.ErrorMessage ?? "Replacement failed."
            };
        }

        var now = _timeProvider.GetUtcNow();
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;
        await _dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<DraftDocumentViewDto>.Success(ToDocView(uploadResult.Value.Document));
    }

    public async Task<DraftOperationResult<DraftReadinessDto>> GetLicenseReadinessAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateIdentityGateAsync<DraftReadinessDto>(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var readiness = await EvaluateReadinessInternalAsync(gate.Profile!, gate.Draft!, activityKind, cancellationToken);
        return DraftOperationResult<DraftReadinessDto>.Success(readiness);
    }

    public async Task<DraftOperationResult<TransportOfficeSubmissionResultDto>> SubmitLicenseDraftAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        SubmitDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateIdentityGateAsync<TransportOfficeSubmissionResultDto>(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = gate.Draft!;
        var office = profile.TransportOfficeProfile;

        // Decision D10: Foundation must be approved before submitting any activity license
        if (office is null || !office.IsFoundationApproved || !office.ApprovedFoundationSnapshotId.HasValue)
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.Conflict(
                "Transport office foundation must be approved before submitting an activity license.",
                "FOUNDATION_APPROVAL_REQUIRED");
        }

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.Conflict(
                "An active license verification request is already under review for this activity.",
                "ALREADY_SUBMITTED");
        }

        if (draft.DraftStatus == "FinalRejected")
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.Conflict(
                "Final-rejected license request cannot be resubmitted. Start a new cycle first.",
                "FINAL_REJECTED_START_NEW_CYCLE");
        }

        if (draft.EditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.Conflict(
                $"Concurrency conflict: Expected edit version {request.ExpectedEditVersion} does not match current version {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var subjectType = ToSubjectType(activityKind);
        var hasActiveReq = await _dbContext.VerificationRequests.AnyAsync(
            r => r.UserProfileId == profile.Id &&
                 r.DraftSubjectType == subjectType &&
                 (r.RequestStatus == "Pending" || r.RequestStatus == "Submitted" || r.RequestStatus == "UnderReview"),
            cancellationToken);
        if (hasActiveReq)
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.Conflict(
                "An active license verification request already exists for this activity.",
                "ACTIVE_REQUEST_EXISTS");
        }

        var allowedDocs = GetAllowedDocs(activityKind);
        var rejectedDocs = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == profile.Id && d.DocumentStatus == "Rejected")
            .ToListAsync(cancellationToken);

        var rejectedActivityDocs = rejectedDocs
            .Where(d => allowedDocs.Contains(d.DocumentType))
            .Select(d => d.DocumentType)
            .ToList();

        if (rejectedActivityDocs.Count > 0)
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.Conflict(
                $"Rejected license document(s) [{string.Join(", ", rejectedActivityDocs)}] must be replaced before resubmission.",
                "REJECTED_DOCUMENTS_NOT_REPLACED");
        }

        var readiness = await EvaluateReadinessInternalAsync(profile, draft, activityKind, cancellationToken);
        if (!readiness.IsReady)
        {
            var errCode = readiness.ValidationErrors.Any(e => e.Contains("ISSUING_AUTHORITY_JURISDICTION_MISMATCH", StringComparison.Ordinal))
                ? "ISSUING_AUTHORITY_JURISDICTION_MISMATCH"
                : "DRAFT_NOT_READY";
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.BadRequest(
                readiness.ValidationErrors.FirstOrDefault() ?? "License draft is not ready for submission.",
                errCode);
        }

        var data = DeserializeLicenseData(draft.LicensePayload)!;
        TransportLicenseAuthorityDto? authoritySnapshot = null;
        if (!data.IsOtherIssuingAuthority && data.IssuingAuthorityId.HasValue)
        {
            var authority = await _dbContext.TransportLicenseIssuingAuthorities
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.Id == data.IssuingAuthorityId.Value, cancellationToken);
            if (authority is not null)
            {
                authoritySnapshot = TransportLicenseAuthorityService.ToDto(authority);
            }
        }

        var now = _timeProvider.GetUtcNow();
        var submissionNumber = await _dbContext.VerificationSnapshots
            .CountAsync(s => s.UserProfileId == profile.Id, cancellationToken) + 1;

        var activeDocs = await _dbContext.ProfileDocuments
            .Where(d => d.UserProfileId == profile.Id &&
                        d.DocumentStatus != "Superseded" &&
                        d.DocumentStatus != "PendingPromotion")
            .ToListAsync(cancellationToken);

        var licenseDocs = activeDocs.Where(d => allowedDocs.Contains(d.DocumentType)).ToList();

        // Freeze SubmittedAgainstFoundationSnapshotId/Version immutably in the submission snapshot
        var submittedAgainstSnapshotId = office.ApprovedFoundationSnapshotId.Value;
        var submittedAgainstVersion = office.FoundationVerifiedVersion;

        var snapshotObj = new
        {
            submissionNumber,
            submissionCycleId = draft.SubmissionCycleId,
            activityKind = activityKind.ToString(),
            submittedAgainstFoundationSnapshotId = submittedAgainstSnapshotId,
            submittedAgainstFoundationVersion = submittedAgainstVersion,
            license = data,
            issuingAuthoritySnapshot = authoritySnapshot
        };

        var snapshotJson = JsonSerializer.Serialize(snapshotObj, JsonOptions);
        var snapshotHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(snapshotJson))).ToLowerInvariant();
        var snapshotId = Guid.NewGuid();

        var snapshot = new VerificationSnapshot
        {
            Id = snapshotId,
            UserProfileId = profile.Id,
            SubmissionNumber = submissionNumber,
            AccountType = profile.AccountType.ToString(),
            DraftSubjectType = subjectType,
            SnapshotDataPayload = snapshotJson,
            SnapshotSha256 = snapshotHash,
            CapturedAtUtc = now
        };

        var snapshotDocs = licenseDocs.Select(d => new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = snapshotId,
            DocumentId = d.Id,
            DocumentType = d.DocumentType,
            FileName = d.FileName,
            MimeType = d.MimeType,
            StoragePath = d.StoragePath,
            Sha256Hash = d.Sha256Hash,
            FileSizeBytes = d.FileSizeBytes,
            ExpiryDate = d.ExpiryDate,
            CapturedAtUtc = now
        }).ToList();

        var verificationRequest = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SnapshotId = snapshotId,
            SubmissionNumber = submissionNumber,
            DraftSubjectType = subjectType,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            IngestionStatus = CaseIngestionStatus.NotAttempted
        };

        _dbContext.VerificationSnapshots.Add(snapshot);
        _dbContext.VerificationSnapshotDocuments.AddRange(snapshotDocs);
        _dbContext.VerificationRequests.Add(verificationRequest);

        draft.DraftStatus = "Submitted";
        draft.EditVersion++;
        draft.UpdatedAtUtc = now;

        await _dbContext.SaveChangesAsync(cancellationToken);

        if (_caseIngestionService is not null)
        {
            var ingestionRes = await _caseIngestionService.IngestCaseAsync(new VerificationCaseIngestionRequest(
                verificationRequest.Id,
                profile.UserId,
                profile.Id,
                snapshot.Id,
                profile.AccountType.ToString(),
                verificationRequest.SubmissionNumber,
                profile.FullName,
                string.Empty,
                now,
                subjectType), cancellationToken);

            verificationRequest.IngestionAttemptCount = 1;
            verificationRequest.LastIngestionAttemptAtUtc = _timeProvider.GetUtcNow();
            if (ingestionRes.Succeeded && ingestionRes.VerificationCaseId.HasValue)
            {
                verificationRequest.IngestionStatus = CaseIngestionStatus.Delivered;
                verificationRequest.IngestionCaseId = ingestionRes.VerificationCaseId.Value;
                verificationRequest.IngestionDeliveredAtUtc = _timeProvider.GetUtcNow();
            }
            else
            {
                verificationRequest.IngestionStatus = CaseIngestionStatus.RetryPending;
                verificationRequest.LastIngestionError = ingestionRes.ErrorMessage;
                verificationRequest.NextIngestionRetryAtUtc = _timeProvider.GetUtcNow().AddSeconds(30);
            }
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        return DraftOperationResult<TransportOfficeSubmissionResultDto>.Success(new TransportOfficeSubmissionResultDto(
            verificationRequest.Id,
            snapshot.Id,
            verificationRequest.SubmissionNumber,
            draft.SubmissionCycleId,
            verificationRequest.RequestStatus,
            draft.EditVersion,
            now));
    }

    public async Task<DraftOperationResult<TransportOfficeLicenseDraftViewDto>> StartNewLicenseCycleAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateIdentityGateAsync<TransportOfficeLicenseDraftViewDto>(userId, activityKind, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = gate.Draft!;

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<TransportOfficeLicenseDraftViewDto>.Conflict(
                "Cannot start a new cycle while a license request is under review.",
                "LICENSE_DRAFT_LOCKED");
        }

        var now = _timeProvider.GetUtcNow();
        draft.DraftStatus = "Draft";
        draft.SubmissionCycleId = Guid.NewGuid();
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;

        await _dbContext.SaveChangesAsync(cancellationToken);
        var view = await BuildViewAsync(profile, draft, cancellationToken);
        return DraftOperationResult<TransportOfficeLicenseDraftViewDto>.Success(view);
    }

    private async Task<(UserProfile? Profile, TransportOfficeLicenseDraft? Draft, DraftOperationResult<T>? Error)> ValidateIdentityGateAsync<T>(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return (null, null, DraftOperationResult<T>.BadRequest("User ID cannot be empty."));
        }

        if (!Enum.IsDefined(activityKind))
        {
            return (null, null, DraftOperationResult<T>.BadRequest("Invalid activity kind.", "INVALID_ACTIVITY_KIND"));
        }

        var profile = await _dbContext.UserProfiles
            .Include(p => p.TransportOfficeProfile)
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return (null, null, DraftOperationResult<T>.NotFound("User profile not found."));
        }

        if (profile.AccountType != UserAccountType.TransportOffice)
        {
            return (null, null, DraftOperationResult<T>.Forbidden(
                "This endpoint is available only for TransportOffice accounts.",
                "ACCOUNT_TYPE_NOT_TRANSPORT_OFFICE"));
        }

        if (!profile.IsIdentityApproved)
        {
            return (null, null, DraftOperationResult<T>.Conflict(
                "Personal identity must be approved before accessing TransportOffice license drafts.",
                "IDENTITY_APPROVAL_REQUIRED"));
        }

        var draft = await _dbContext.TransportOfficeLicenseDrafts
            .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id && d.ActivityKind == activityKind, cancellationToken);

        if (draft is null)
        {
            var now = _timeProvider.GetUtcNow();
            draft = new TransportOfficeLicenseDraft
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                ActivityKind = activityKind,
                DraftStatus = "Draft",
                EditVersion = 1,
                SubmissionCycleId = Guid.NewGuid(),
                LastActivityAtUtc = now,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };
            _dbContext.TransportOfficeLicenseDrafts.Add(draft);
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        return (profile, draft, null);
    }

    private async Task<DraftReadinessDto> EvaluateReadinessInternalAsync(
        UserProfile profile,
        TransportOfficeLicenseDraft draft,
        TransportOfficeActivityKind activityKind,
        CancellationToken cancellationToken)
    {
        var missingFields = new List<string>();
        var missingDocs = new List<string>();
        var validationErrors = new List<string>();

        var data = DeserializeLicenseData(draft.LicensePayload);
        if (data is null)
        {
            missingFields.Add("LicenseData");
        }
        else
        {
            if (string.IsNullOrWhiteSpace(data.TransportLicenseNumber)) missingFields.Add("TransportLicenseNumber");
            if (string.IsNullOrWhiteSpace(data.LicenseGovernorateCode)) missingFields.Add("LicenseGovernorateCode");
            if (string.IsNullOrWhiteSpace(data.LicensedEntityName)) missingFields.Add("LicensedEntityName");
            if (string.IsNullOrWhiteSpace(data.LicensedActivityText)) missingFields.Add("LicensedActivityText");
            if (!data.LicenseIssueDate.HasValue) missingFields.Add("LicenseIssueDate");

            if (data.IsOtherIssuingAuthority)
            {
                if (string.IsNullOrWhiteSpace(data.CustomIssuingAuthorityName))
                {
                    missingFields.Add("CustomIssuingAuthorityName");
                }
            }
            else if (!data.IssuingAuthorityId.HasValue)
            {
                missingFields.Add("IssuingAuthorityId");
            }
            else
            {
                var authority = await _dbContext.TransportLicenseIssuingAuthorities
                    .AsNoTracking()
                    .FirstOrDefaultAsync(x => x.Id == data.IssuingAuthorityId.Value, cancellationToken);
                if (authority is null)
                {
                    validationErrors.Add("ISSUING_AUTHORITY_JURISDICTION_MISMATCH: Selected issuing authority was not found.");
                }
                else
                {
                    var dto = TransportLicenseAuthorityService.ToDto(authority);
                    var govMatch = !string.IsNullOrWhiteSpace(data.LicenseGovernorateCode) &&
                        (dto.GovernorateCode.Equals("ALL", StringComparison.OrdinalIgnoreCase) ||
                         dto.GovernorateCode.Equals(data.LicenseGovernorateCode, StringComparison.OrdinalIgnoreCase) ||
                         dto.AllowedGovernorates.Contains("ALL", StringComparer.OrdinalIgnoreCase) ||
                         dto.AllowedGovernorates.Contains(data.LicenseGovernorateCode, StringComparer.OrdinalIgnoreCase));

                    if (dto.Status != IssuingAuthorityStatus.Active ||
                        !govMatch ||
                        !dto.AllowedActivityKinds.Contains(activityKind))
                    {
                        validationErrors.Add("ISSUING_AUTHORITY_JURISDICTION_MISMATCH: Selected issuing authority is inactive or not authorized for this governorate/activity.");
                    }
                }
            }

            var today = DateOnly.FromDateTime(_timeProvider.GetUtcNow().UtcDateTime);
            validationErrors.AddRange(TransportOfficeDateValidator.ValidateLicenseDates(data, today));
        }

        var allowedDocs = GetAllowedDocs(activityKind);
        var activeDocs = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == profile.Id && d.DocumentStatus != "Superseded")
            .ToListAsync(cancellationToken);

        var licenseDocs = activeDocs.Where(d => allowedDocs.Contains(d.DocumentType)).ToList();

        foreach (var pending in licenseDocs.Where(d => d.DocumentStatus == "PendingPromotion"))
        {
            validationErrors.Add($"Document '{pending.DocumentType}' is pending physical storage promotion recovery.");
        }

        foreach (var rejected in licenseDocs.Where(d => d.DocumentStatus == "Rejected"))
        {
            validationErrors.Add($"Document '{rejected.DocumentType}' was rejected and must be replaced.");
        }

        var docTypes = licenseDocs.Select(d => d.DocumentType).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var (pdfType, frontType, backType) = activityKind == TransportOfficeActivityKind.CargoTransportOffice
            ? (TransportOfficeDocumentTypes.CargoOfficeLicensePdf, TransportOfficeDocumentTypes.CargoOfficeLicenseFront, TransportOfficeDocumentTypes.CargoOfficeLicenseBack)
            : (TransportOfficeDocumentTypes.CargoAgencyLicensePdf, TransportOfficeDocumentTypes.CargoAgencyLicenseFront, TransportOfficeDocumentTypes.CargoAgencyLicenseBack);

        var hasLicenseDoc = docTypes.Contains(pdfType) || (docTypes.Contains(frontType) && docTypes.Contains(backType));
        if (!hasLicenseDoc)
        {
            missingDocs.Add($"{pdfType} (or {frontType}+{backType})");
        }

        var isReady = missingFields.Count == 0 && missingDocs.Count == 0 && validationErrors.Count == 0;
        return new DraftReadinessDto(
            isReady,
            draft.DraftStatus,
            draft.EditVersion,
            missingFields,
            missingDocs,
            validationErrors);
    }

    private async Task<TransportOfficeLicenseDraftViewDto> BuildViewAsync(
        UserProfile profile,
        TransportOfficeLicenseDraft draft,
        CancellationToken cancellationToken)
    {
        var allowedDocs = GetAllowedDocs(draft.ActivityKind);
        var docs = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == profile.Id && d.DocumentStatus != "Superseded")
            .OrderByDescending(d => d.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var filteredDocs = docs.Where(d => allowedDocs.Contains(d.DocumentType)).Select(ToDocView).ToList();

        var auth = await _dbContext.TransportOfficeActivityAuthorizations
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.TransportOfficeProfileId == profile.Id && a.ActivityKind == draft.ActivityKind, cancellationToken);

        return new TransportOfficeLicenseDraftViewDto(
            draft.Id,
            profile.Id,
            draft.ActivityKind,
            draft.DraftStatus,
            draft.EditVersion,
            draft.SubmissionCycleId,
            auth?.AuthorizationStatus ?? TransportOfficeAuthorizationStatus.NotApproved,
            auth?.CurrentApprovedVersionId,
            auth?.CurrentVersionNumber ?? 0,
            DeserializeLicenseData(draft.LicensePayload),
            filteredDocs,
            draft.UpdatedAtUtc);
    }

    private static IReadOnlySet<string> GetAllowedDocs(TransportOfficeActivityKind activityKind) =>
        activityKind == TransportOfficeActivityKind.CargoTransportOffice
            ? TransportOfficeDocumentTypes.CargoOfficeLicenseAllowed
            : TransportOfficeDocumentTypes.CargoAgencyLicenseAllowed;

    private static DraftSubjectType ToSubjectType(TransportOfficeActivityKind activityKind) =>
        activityKind == TransportOfficeActivityKind.CargoTransportOffice
            ? DraftSubjectType.TransportOfficeCargoOfficeLicense
            : DraftSubjectType.TransportOfficeCargoAgencyLicense;

    private static TransportOfficeLicenseDraftData? DeserializeLicenseData(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            return JsonSerializer.Deserialize<TransportOfficeLicenseDraftData>(json, JsonOptions);
        }
        catch
        {
            return null;
        }
    }

    private static DraftDocumentViewDto ToDocView(ProfileDocument doc) =>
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
            doc.CreatedAtUtc);
}
