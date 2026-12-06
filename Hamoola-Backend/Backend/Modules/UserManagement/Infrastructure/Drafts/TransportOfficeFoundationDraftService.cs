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
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace Hamoola.UserManagement.Infrastructure.Drafts;

public sealed class TransportOfficeFoundationDraftService : ITransportOfficeFoundationDraftService
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true
    };

    private readonly UserManagementDbContext _dbContext;
    private readonly IDocumentReferenceGuard _referenceGuard;
    private readonly IPhysicalStorageEngine _storageEngine;
    private readonly TimeProvider _timeProvider;
    private readonly DocumentUploadCoordinator _uploadCoordinator;
    private readonly IVerificationCaseIngestionService? _caseIngestionService;

    public TransportOfficeFoundationDraftService(
        UserManagementDbContext dbContext,
        IPhysicalStorageEngine storageEngine,
        IDocumentReferenceGuard referenceGuard,
        TimeProvider timeProvider,
        DocumentUploadCoordinator? uploadCoordinator = null,
        IVerificationCaseIngestionService? caseIngestionService = null)
    {
        _dbContext = dbContext;
        _storageEngine = storageEngine;
        _referenceGuard = referenceGuard;
        _timeProvider = timeProvider;
        _caseIngestionService = caseIngestionService;
        _uploadCoordinator = uploadCoordinator ?? new DocumentUploadCoordinator(
            dbContext,
            storageEngine,
            referenceGuard,
            timeProvider,
            NullLogger<DocumentUploadCoordinator>.Instance);
    }

    public async Task<DraftOperationResult<TransportOfficeFoundationDraftViewDto>> GetMyFoundationDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateStrictGateAsync<TransportOfficeFoundationDraftViewDto>(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var view = await BuildViewAsync(gate.Profile!, gate.Draft!, cancellationToken);
        return DraftOperationResult<TransportOfficeFoundationDraftViewDto>.Success(view);
    }

    public async Task<DraftOperationResult<TransportOfficeFoundationDraftViewDto>> SaveFoundationDraftAsync(
        Guid userId,
        UpdateTransportOfficeFoundationRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null)
        {
            return DraftOperationResult<TransportOfficeFoundationDraftViewDto>.BadRequest("Invalid foundation draft request.");
        }

        var gate = await ValidateStrictGateAsync<TransportOfficeFoundationDraftViewDto>(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = gate.Draft!;

        if (draft.OfficeFoundationDraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<TransportOfficeFoundationDraftViewDto>.Conflict(
                "Foundation draft is locked while under administrative review.",
                "FOUNDATION_DRAFT_LOCKED");
        }

        if (draft.OfficeFoundationDraftStatus == "FinalRejected")
        {
            return DraftOperationResult<TransportOfficeFoundationDraftViewDto>.Conflict(
                "Final-rejected foundation request cannot be edited. Start a new cycle instead.",
                "FINAL_REJECTED_START_NEW_CYCLE");
        }

        if (draft.OfficeFoundationEditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<TransportOfficeFoundationDraftViewDto>.Conflict(
                $"Concurrency conflict: Expected edit version {request.ExpectedEditVersion} does not match current version {draft.OfficeFoundationEditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        if (request.EntityLegalNature == EntityLegalNature.Company)
        {
            var rawForm = request.LegalFormCode?.Trim();
            if (string.IsNullOrWhiteSpace(rawForm))
            {
                return DraftOperationResult<TransportOfficeFoundationDraftViewDto>.BadRequest(
                    "LegalFormCode is required when EntityLegalNature is Company.",
                    "INVALID_LEGAL_FORM");
            }

            var isKnownActiveForm = await _dbContext.CompanyLegalFormCatalog
                .AsNoTracking()
                .AnyAsync(x => x.IsActive && x.Code.Equals(rawForm, StringComparison.OrdinalIgnoreCase), cancellationToken);

            if (!isKnownActiveForm)
            {
                return DraftOperationResult<TransportOfficeFoundationDraftViewDto>.BadRequest(
                    $"Legal form '{rawForm}' is not recognized or not active.",
                    "INVALID_LEGAL_FORM");
            }
        }

        var data = new TransportOfficeFoundationDraftData(
            request.CommercialRegistrationNumber?.Trim(),
            request.LegalEntityName?.Trim(),
            request.RegisteredCommercialActivitiesText?.Trim(),
            request.CommercialIssuingOffice?.Trim(),
            request.CommercialRegistrationDate,
            request.CommercialRenewalOrExpiryDate,
            request.EntityLegalNature,
            request.EntityLegalNature == EntityLegalNature.Company ? request.LegalFormCode?.Trim() : null,
            request.EntityLegalNature == EntityLegalNature.Company ? request.OtherLegalFormName?.Trim() : null,
            request.FormationDocumentNumber?.Trim(),
            request.FormationDate,
            request.RepresentativeCapacity?.Trim(),
            request.RepresentationBasis,
            request.AuthorizationDocumentNumber?.Trim(),
            request.AuthorizationIssueDate,
            request.AuthorizationIssuingAuthority?.Trim(),
            request.AuthorizationExpiryDate,
            request.ChamberMembershipNumber?.Trim(),
            request.ChamberIssuingAuthority?.Trim(),
            request.ChamberCardExpiryDate);

        var now = _timeProvider.GetUtcNow();
        var today = DateOnly.FromDateTime(now.UtcDateTime);
        var dateErrors = TransportOfficeDateValidator.ValidateFoundationDates(data, today);
        if (dateErrors.Count > 0)
        {
            return DraftOperationResult<TransportOfficeFoundationDraftViewDto>.BadRequest(
                string.Join(" ", dateErrors),
                "INVALID_DATE_CONSISTENCY");
        }

        draft.OfficeFoundationPayload = JsonSerializer.Serialize(data, JsonOptions);
        draft.OfficeFoundationDraftStatus = "Draft";
        draft.OfficeFoundationEditVersion++;
        draft.OfficeFoundationSubmissionCycleId ??= Guid.NewGuid();
        draft.OfficeFoundationLastActivityAtUtc = now;
        draft.OfficeFoundationUpdatedAtUtc = now;
        draft.UpdatedAtUtc = now;

        await _dbContext.SaveChangesAsync(cancellationToken);

        var view = await BuildViewAsync(profile, draft, cancellationToken);
        return DraftOperationResult<TransportOfficeFoundationDraftViewDto>.Success(view);
    }

    public async Task<DraftOperationResult<DraftDocumentViewDto>> UploadFoundationDocumentAsync(
        Guid userId,
        string documentType,
        int? expectedEditVersion,
        IFormFile file,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(documentType) || !TransportOfficeDocumentTypes.FoundationAllowed.Contains(documentType))
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest(
                $"Document type '{documentType}' is not allowed for TransportOffice foundation.",
                "INVALID_DOCUMENT_TYPE");
        }

        var gate = await ValidateStrictGateAsync<DraftDocumentViewDto>(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = gate.Draft!;

        if (draft.OfficeFoundationDraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                "Foundation draft is locked while under administrative review.",
                "FOUNDATION_DRAFT_LOCKED");
        }

        if (draft.OfficeFoundationDraftStatus == "FinalRejected")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                "Final-rejected foundation request cannot be edited. Start a new cycle instead.",
                "FINAL_REJECTED_START_NEW_CYCLE");
        }

        if (expectedEditVersion.HasValue && draft.OfficeFoundationEditVersion != expectedEditVersion.Value)
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                $"Concurrency conflict: Expected edit version {expectedEditVersion.Value} does not match current version {draft.OfficeFoundationEditVersion}.",
                "CONCURRENCY_CONFLICT");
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
            expectedEditVersion ?? draft.OfficeFoundationEditVersion,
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
        draft.OfficeFoundationEditVersion++;
        draft.OfficeFoundationLastActivityAtUtc = now;
        draft.OfficeFoundationUpdatedAtUtc = now;
        await _dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<DraftDocumentViewDto>.Success(ToDocView(uploadResult.Value.Document), 201);
    }

    public async Task<DraftOperationResult<DraftDocumentViewDto>> ReplaceFoundationDocumentAsync(
        Guid userId,
        Guid documentId,
        int? expectedEditVersion,
        IFormFile file,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateStrictGateAsync<DraftDocumentViewDto>(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = gate.Draft!;

        if (draft.OfficeFoundationDraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                "Foundation draft is locked while under administrative review.",
                "FOUNDATION_DRAFT_LOCKED");
        }

        if (draft.OfficeFoundationDraftStatus == "FinalRejected")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                "Final-rejected foundation request cannot be edited. Start a new cycle instead.",
                "FINAL_REJECTED_START_NEW_CYCLE");
        }

        if (expectedEditVersion.HasValue && draft.OfficeFoundationEditVersion != expectedEditVersion.Value)
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                $"Concurrency conflict: Expected edit version {expectedEditVersion.Value} does not match current version {draft.OfficeFoundationEditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var existingDoc = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserProfileId == profile.Id && d.DocumentStatus != "Superseded", cancellationToken);

        if (existingDoc is null)
        {
            return DraftOperationResult<DraftDocumentViewDto>.NotFound("Document not found.", "DOCUMENT_NOT_FOUND");
        }

        if (!TransportOfficeDocumentTypes.FoundationAllowed.Contains(existingDoc.DocumentType))
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest(
                "Document does not belong to TransportOffice foundation scope.",
                "INVALID_DOCUMENT_TYPE");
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
            expectedEditVersion ?? draft.OfficeFoundationEditVersion,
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
        draft.OfficeFoundationEditVersion++;
        draft.OfficeFoundationLastActivityAtUtc = now;
        draft.OfficeFoundationUpdatedAtUtc = now;
        await _dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<DraftDocumentViewDto>.Success(ToDocView(uploadResult.Value.Document));
    }

    public async Task<DraftOperationResult<bool>> DeleteFoundationDocumentAsync(
        Guid userId,
        Guid documentId,
        int expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateStrictGateAsync<bool>(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = gate.Draft!;

        if (draft.OfficeFoundationDraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<bool>.Conflict("Foundation draft is locked while under review.", "FOUNDATION_DRAFT_LOCKED");
        }

        if (draft.OfficeFoundationEditVersion != expectedEditVersion)
        {
            return DraftOperationResult<bool>.Conflict("Concurrency conflict.", "CONCURRENCY_CONFLICT");
        }

        var doc = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserProfileId == profile.Id && d.DocumentStatus != "Superseded", cancellationToken);
        if (doc is null)
        {
            return DraftOperationResult<bool>.NotFound("Document not found.", "DOCUMENT_NOT_FOUND");
        }

        if (!TransportOfficeDocumentTypes.FoundationAllowed.Contains(doc.DocumentType))
        {
            return DraftOperationResult<bool>.BadRequest("Document does not belong to foundation scope.", "INVALID_DOCUMENT_TYPE");
        }

        var isReferenced = await _referenceGuard.HasHistoricalReferencesByDocumentIdAsync(doc.Id, cancellationToken);
        if (isReferenced)
        {
            doc.DocumentStatus = "Superseded";
            doc.UpdatedAtUtc = _timeProvider.GetUtcNow();
        }
        else
        {
            var path = doc.StoragePath;
            _dbContext.ProfileDocuments.Remove(doc);
            if (!string.IsNullOrWhiteSpace(path))
            {
                await _storageEngine.DeleteFileAsync(path, cancellationToken);
            }
        }

        draft.OfficeFoundationEditVersion++;
        draft.OfficeFoundationUpdatedAtUtc = _timeProvider.GetUtcNow();
        await _dbContext.SaveChangesAsync(cancellationToken);
        return DraftOperationResult<bool>.Success(true);
    }

    public async Task<DraftOperationResult<DraftReadinessDto>> GetFoundationReadinessAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateStrictGateAsync<DraftReadinessDto>(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var readiness = await EvaluateReadinessInternalAsync(gate.Profile!, gate.Draft!, cancellationToken);
        return DraftOperationResult<DraftReadinessDto>.Success(readiness);
    }

    public async Task<DraftOperationResult<TransportOfficeSubmissionResultDto>> SubmitFoundationDraftAsync(
        Guid userId,
        SubmitDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateStrictGateAsync<TransportOfficeSubmissionResultDto>(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = gate.Draft!;

        if (draft.OfficeFoundationDraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.Conflict(
                "An active foundation verification request is already under review.",
                "ALREADY_SUBMITTED");
        }

        if (draft.OfficeFoundationDraftStatus == "FinalRejected")
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.Conflict(
                "Final-rejected foundation request cannot be resubmitted. Start a new cycle first.",
                "FINAL_REJECTED_START_NEW_CYCLE");
        }

        if (draft.OfficeFoundationEditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.Conflict(
                $"Concurrency conflict: Expected edit version {request.ExpectedEditVersion} does not match current version {draft.OfficeFoundationEditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var hasActiveReq = await _dbContext.VerificationRequests.AnyAsync(
            r => r.UserProfileId == profile.Id &&
                 r.DraftSubjectType == DraftSubjectType.TransportOfficeFoundation &&
                 (r.RequestStatus == "Pending" || r.RequestStatus == "Submitted" || r.RequestStatus == "UnderReview"),
            cancellationToken);
        if (hasActiveReq)
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.Conflict(
                "An active foundation verification request already exists.",
                "ACTIVE_REQUEST_EXISTS");
        }

        var rejectedDocs = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == profile.Id && d.DocumentStatus == "Rejected")
            .ToListAsync(cancellationToken);

        var rejectedFoundationDocs = rejectedDocs
            .Where(d => TransportOfficeDocumentTypes.FoundationAllowed.Contains(d.DocumentType))
            .Select(d => d.DocumentType)
            .ToList();

        if (rejectedFoundationDocs.Count > 0)
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.Conflict(
                $"Rejected foundation document(s) [{string.Join(", ", rejectedFoundationDocs)}] must be replaced before resubmission.",
                "REJECTED_DOCUMENTS_NOT_REPLACED");
        }

        var readiness = await EvaluateReadinessInternalAsync(profile, draft, cancellationToken);
        if (!readiness.IsReady)
        {
            return DraftOperationResult<TransportOfficeSubmissionResultDto>.BadRequest(
                "Foundation draft is not ready for submission.",
                "DRAFT_NOT_READY");
        }

        var now = _timeProvider.GetUtcNow();
        var submissionNumber = await _dbContext.VerificationSnapshots
            .CountAsync(s => s.UserProfileId == profile.Id, cancellationToken) + 1;

        var activeDocs = await _dbContext.ProfileDocuments
            .Where(d => d.UserProfileId == profile.Id &&
                        d.DocumentStatus != "Superseded" &&
                        d.DocumentStatus != "PendingPromotion")
            .ToListAsync(cancellationToken);

        var foundationDocs = activeDocs
            .Where(d => TransportOfficeDocumentTypes.FoundationAllowed.Contains(d.DocumentType))
            .ToList();

        var cycleId = draft.OfficeFoundationSubmissionCycleId ?? Guid.NewGuid();
        draft.OfficeFoundationSubmissionCycleId = cycleId;

        var data = DeserializeFoundationData(draft.OfficeFoundationPayload)!;
        var repSummary = ExtractDerivedRepresentative(profile);

        var snapshotObj = new
        {
            submissionNumber,
            submissionCycleId = cycleId,
            foundation = data,
            representativeIdentity = repSummary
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
            DraftSubjectType = DraftSubjectType.TransportOfficeFoundation,
            SnapshotDataPayload = snapshotJson,
            SnapshotSha256 = snapshotHash,
            CapturedAtUtc = now
        };

        var snapshotDocs = foundationDocs.Select(d => new VerificationSnapshotDocument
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
            DraftSubjectType = DraftSubjectType.TransportOfficeFoundation,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            IngestionStatus = CaseIngestionStatus.NotAttempted
        };

        _dbContext.VerificationSnapshots.Add(snapshot);
        _dbContext.VerificationSnapshotDocuments.AddRange(snapshotDocs);
        _dbContext.VerificationRequests.Add(verificationRequest);

        draft.OfficeFoundationDraftStatus = "Submitted";
        draft.OfficeFoundationEditVersion++;
        draft.OfficeFoundationUpdatedAtUtc = now;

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
                DraftSubjectType.TransportOfficeFoundation), cancellationToken);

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
            cycleId,
            verificationRequest.RequestStatus,
            draft.OfficeFoundationEditVersion,
            now));
    }

    public async Task<DraftOperationResult<TransportOfficeFoundationDraftViewDto>> StartNewFoundationCycleAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var gate = await ValidateStrictGateAsync<TransportOfficeFoundationDraftViewDto>(userId, cancellationToken);
        if (gate.Error is not null) return gate.Error;

        var profile = gate.Profile!;
        var draft = gate.Draft!;

        if (draft.OfficeFoundationDraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<TransportOfficeFoundationDraftViewDto>.Conflict(
                "Cannot start a new cycle while a foundation request is under review.",
                "FOUNDATION_DRAFT_LOCKED");
        }

        var now = _timeProvider.GetUtcNow();
        draft.OfficeFoundationDraftStatus = "Draft";
        draft.OfficeFoundationSubmissionCycleId = Guid.NewGuid();
        draft.OfficeFoundationEditVersion++;
        draft.OfficeFoundationLastActivityAtUtc = now;
        draft.OfficeFoundationUpdatedAtUtc = now;

        await _dbContext.SaveChangesAsync(cancellationToken);
        var view = await BuildViewAsync(profile, draft, cancellationToken);
        return DraftOperationResult<TransportOfficeFoundationDraftViewDto>.Success(view);
    }

    private async Task<(UserProfile? Profile, UserProfileDraft? Draft, DraftOperationResult<T>? Error)> ValidateStrictGateAsync<T>(
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return (null, null, DraftOperationResult<T>.BadRequest("User ID cannot be empty."));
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
                "Personal identity must be approved before accessing TransportOffice verification.",
                "IDENTITY_APPROVAL_REQUIRED"));
        }

        var draft = await _dbContext.UserProfileDrafts
            .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);

        if (draft is null)
        {
            var now = _timeProvider.GetUtcNow();
            draft = new UserProfileDraft
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                FullName = profile.FullName,
                DraftStatus = "Approved",
                OfficeFoundationDraftStatus = "NotStarted",
                OfficeFoundationEditVersion = 1,
                OfficeFoundationSubmissionCycleId = Guid.NewGuid(),
                LastActivityAtUtc = now,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };
            _dbContext.UserProfileDrafts.Add(draft);
            await _dbContext.SaveChangesAsync(cancellationToken);
        }
        else if (!draft.OfficeFoundationSubmissionCycleId.HasValue)
        {
            draft.OfficeFoundationSubmissionCycleId = Guid.NewGuid();
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        return (profile, draft, null);
    }

    private async Task<DraftReadinessDto> EvaluateReadinessInternalAsync(
        UserProfile profile,
        UserProfileDraft draft,
        CancellationToken cancellationToken)
    {
        var missingFields = new List<string>();
        var missingDocs = new List<string>();
        var validationErrors = new List<string>();

        var data = DeserializeFoundationData(draft.OfficeFoundationPayload);
        if (data is null)
        {
            missingFields.Add("FoundationData");
        }
        else
        {
            if (string.IsNullOrWhiteSpace(data.CommercialRegistrationNumber)) missingFields.Add("CommercialRegistrationNumber");
            if (string.IsNullOrWhiteSpace(data.LegalEntityName)) missingFields.Add("LegalEntityName");
            if (string.IsNullOrWhiteSpace(data.RegisteredCommercialActivitiesText)) missingFields.Add("RegisteredCommercialActivitiesText");
            if (string.IsNullOrWhiteSpace(data.CommercialIssuingOffice)) missingFields.Add("CommercialIssuingOffice");
            if (!data.CommercialRegistrationDate.HasValue) missingFields.Add("CommercialRegistrationDate");

            if (!data.EntityLegalNature.HasValue) missingFields.Add("EntityLegalNature");
            if (data.EntityLegalNature == EntityLegalNature.Company)
            {
                if (string.IsNullOrWhiteSpace(data.LegalFormCode)) missingFields.Add("LegalFormCode");
            }

            if (string.IsNullOrWhiteSpace(data.RepresentativeCapacity)) missingFields.Add("RepresentativeCapacity");
            if (!data.RepresentationBasis.HasValue) missingFields.Add("RepresentationBasis");
            if (string.IsNullOrWhiteSpace(data.ChamberMembershipNumber)) missingFields.Add("ChamberMembershipNumber");
            if (string.IsNullOrWhiteSpace(data.ChamberIssuingAuthority)) missingFields.Add("ChamberIssuingAuthority");

            var today = DateOnly.FromDateTime(_timeProvider.GetUtcNow().UtcDateTime);
            validationErrors.AddRange(TransportOfficeDateValidator.ValidateFoundationDates(data, today));
        }

        var activeDocs = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == profile.Id && d.DocumentStatus != "Superseded")
            .ToListAsync(cancellationToken);

        var foundationDocs = activeDocs
            .Where(d => TransportOfficeDocumentTypes.FoundationAllowed.Contains(d.DocumentType))
            .ToList();

        foreach (var pending in foundationDocs.Where(d => d.DocumentStatus == "PendingPromotion"))
        {
            validationErrors.Add($"Document '{pending.DocumentType}' is pending physical storage promotion recovery.");
        }

        foreach (var rejected in foundationDocs.Where(d => d.DocumentStatus == "Rejected"))
        {
            validationErrors.Add($"Document '{rejected.DocumentType}' was rejected and must be replaced.");
        }

        var docTypes = foundationDocs.Select(d => d.DocumentType).ToHashSet(StringComparer.OrdinalIgnoreCase);

        // Commercial registry check (PDF or Front + Back)
        var hasRegistry = docTypes.Contains(TransportOfficeDocumentTypes.CommercialRegistryPdf) ||
                          (docTypes.Contains(TransportOfficeDocumentTypes.CommercialRegistryFront) &&
                           docTypes.Contains(TransportOfficeDocumentTypes.CommercialRegistryBack));
        if (!hasRegistry)
        {
            missingDocs.Add("CommercialRegistry (CommercialRegistryPdf or CommercialRegistryFront+Back)");
        }

        // Chamber of commerce card
        if (!docTypes.Contains(TransportOfficeDocumentTypes.ChamberOfCommerceCard))
        {
            missingDocs.Add(TransportOfficeDocumentTypes.ChamberOfCommerceCard);
        }

        // Formation documents for Companies (SoleProprietorship uses CommercialRegistry + optional SoleProprietorshipFormationDocument)
        if (data?.EntityLegalNature == EntityLegalNature.Company && !string.IsNullOrWhiteSpace(data.LegalFormCode))
        {
            var legalForm = await _dbContext.CompanyLegalFormCatalog
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.Code.Equals(data.LegalFormCode, StringComparison.OrdinalIgnoreCase) && x.IsActive, cancellationToken);

            if (legalForm is null)
            {
                validationErrors.Add($"Legal form '{data.LegalFormCode}' is invalid or inactive.");
            }
            else
            {
                if (legalForm.RequiresCustomNameInput && string.IsNullOrWhiteSpace(data.OtherLegalFormName))
                {
                    missingFields.Add("OtherLegalFormName");
                }

                var hasCombined = legalForm.AllowsCombinedFormationDocument &&
                                  docTypes.Contains(TransportOfficeDocumentTypes.CombinedFormationDocument);
                if (!hasCombined)
                {
                    var reqList = JsonSerializer.Deserialize<List<string>>(legalForm.RequiredDocumentTypesJson) ?? [];
                    foreach (var reqDoc in reqList)
                    {
                        if (!docTypes.Contains(reqDoc))
                        {
                            missingDocs.Add(reqDoc);
                        }
                    }
                }
            }
        }

        // Representative proof check (only required when basis is not OwnerInRegistry or CompanyDocuments)
        if (data?.RepresentationBasis is RepresentationBasis.AdministrativeAppointment or
            RepresentationBasis.CompanyAuthorization or
            RepresentationBasis.LegalPowerOfAttorney)
        {
            var expectedDoc = data.RepresentationBasis switch
            {
                RepresentationBasis.AdministrativeAppointment => TransportOfficeDocumentTypes.AdministrativeAppointmentDecision,
                RepresentationBasis.CompanyAuthorization => TransportOfficeDocumentTypes.RepresentativeAuthorization,
                RepresentationBasis.LegalPowerOfAttorney => TransportOfficeDocumentTypes.LegalPowerOfAttorney,
                _ => string.Empty
            };

            if (!string.IsNullOrEmpty(expectedDoc) && !docTypes.Contains(expectedDoc))
            {
                missingDocs.Add(expectedDoc);
            }
        }

        var isReady = missingFields.Count == 0 && missingDocs.Count == 0 && validationErrors.Count == 0;
        return new DraftReadinessDto(
            isReady,
            draft.OfficeFoundationDraftStatus ?? "NotStarted",
            draft.OfficeFoundationEditVersion,
            missingFields,
            missingDocs,
            validationErrors);
    }

    private async Task<TransportOfficeFoundationDraftViewDto> BuildViewAsync(
        UserProfile profile,
        UserProfileDraft draft,
        CancellationToken cancellationToken)
    {
        var activeDocs = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == profile.Id && d.DocumentStatus != "Superseded")
            .OrderByDescending(d => d.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var foundationDocs = activeDocs
            .Where(d => TransportOfficeDocumentTypes.FoundationAllowed.Contains(d.DocumentType))
            .Select(ToDocView)
            .ToList();

        var office = profile.TransportOfficeProfile;
        return new TransportOfficeFoundationDraftViewDto(
            draft.Id,
            profile.Id,
            draft.OfficeFoundationDraftStatus ?? "NotStarted",
            draft.OfficeFoundationEditVersion,
            draft.OfficeFoundationSubmissionCycleId ?? Guid.Empty,
            office?.IsFoundationApproved ?? false,
            office?.ApprovedFoundationSnapshotId,
            office?.FoundationVerifiedVersion ?? 0,
            ExtractDerivedRepresentative(profile),
            DeserializeFoundationData(draft.OfficeFoundationPayload),
            foundationDocs,
            draft.OfficeFoundationUpdatedAtUtc ?? draft.UpdatedAtUtc);
    }

    private static DerivedRepresentativeIdentityDto? ExtractDerivedRepresentative(UserProfile profile)
    {
        if (string.IsNullOrWhiteSpace(profile.OfficialIdentityPayload))
        {
            return new DerivedRepresentativeIdentityDto(profile.FullName, "NationalIdCard", string.Empty);
        }

        try
        {
            var payload = JsonSerializer.Deserialize<PersonalIdentityPayload>(profile.OfficialIdentityPayload, JsonOptions);
            if (payload is null) return new DerivedRepresentativeIdentityDto(profile.FullName, "NationalIdCard", string.Empty);
            var fullName = string.Join(" ", new[] { payload.FirstName, payload.FatherName, payload.GrandfatherName, payload.FamilyName }
                .Where(s => !string.IsNullOrWhiteSpace(s)));
            return new DerivedRepresentativeIdentityDto(
                string.IsNullOrWhiteSpace(fullName) ? profile.FullName : fullName,
                payload.IdentityType.ToString(),
                payload.NationalId);
        }
        catch
        {
            return new DerivedRepresentativeIdentityDto(profile.FullName, "NationalIdCard", string.Empty);
        }
    }

    private static TransportOfficeFoundationDraftData? DeserializeFoundationData(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            return JsonSerializer.Deserialize<TransportOfficeFoundationDraftData>(json, JsonOptions);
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
