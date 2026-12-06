using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.MerchantManagement.Application.Features.Commercial;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure.Storage;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace Hamoola.UserManagement.Infrastructure.Drafts;

public sealed class CommercialMerchantDraftService : ICommercialMerchantDraftService
{
    private static readonly HashSet<string> IndividualAllowedDocTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "CommercialRegistryPdf",
        "CommercialRegistryFront",
        "CommercialRegistryBack",
        "TaxCard"
    };

    private static readonly HashSet<string> CompanyAllowedDocTypes =
        new(CompanyMerchantDocumentTypes.AllAllowed, StringComparer.OrdinalIgnoreCase);

    private readonly UserManagementDbContext _dbContext;
    private readonly IPhysicalStorageEngine _storageEngine;
    private readonly DocumentUploadCoordinator _uploadCoordinator;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<CommercialMerchantDraftService> _logger;
    private readonly IVerificationCaseIngestionService? _caseIngestionService;

    public CommercialMerchantDraftService(
        UserManagementDbContext dbContext,
        IPhysicalStorageEngine storageEngine,
        IDocumentReferenceGuard referenceGuard,
        TimeProvider timeProvider,
        ILogger<CommercialMerchantDraftService> logger,
        IVerificationCaseIngestionService? caseIngestionService = null,
        DocumentUploadCoordinator? uploadCoordinator = null)
    {
        _dbContext = dbContext;
        _storageEngine = storageEngine;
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

    public async Task<DraftOperationResult<CommercialMerchantDraftViewDto>> GetMyCommercialDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadMerchantAndEnsureDraftAsync<CommercialMerchantDraftViewDto>(userId, cancellationToken);
        if (error is not null) return error;

        return DraftOperationResult<CommercialMerchantDraftViewDto>.Success(
            await BuildViewAsync(profile!, draft!, cancellationToken));
    }

    public async Task<DraftOperationResult<CommercialMerchantDraftViewDto>> SaveIndividualMerchantDraftAsync(
        Guid userId,
        UpdateIndividualMerchantDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadMerchantAndEnsureDraftAsync<CommercialMerchantDraftViewDto>(userId, cancellationToken);
        if (error is not null) return error;

        if (profile!.AccountType != UserAccountType.IndividualMerchant)
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.Forbidden(
                "Only IndividualMerchant accounts can update individual merchant commercial data.",
                "FORBIDDEN_ACCOUNT_TYPE");
        }

        var statusError = await EnsureIndividualCommercialEditableAsync<CommercialMerchantDraftViewDto>(
            profile, draft!, cancellationToken);
        if (statusError is not null) return statusError;

        if (draft!.EditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.Conflict(
                $"Concurrency conflict: Expected edit version {request.ExpectedEditVersion} does not match current version {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        if (request.SelectedActivityIds is not null)
        {
            var activityError = await ValidateAndSyncSelectedActivitiesAsync<CommercialMerchantDraftViewDto>(
                profile.Id, request.SelectedActivityIds, cancellationToken);
            if (activityError is not null) return activityError;
        }

        var now = _timeProvider.GetUtcNow();
        var data = new IndividualMerchantDraftData(
            request.BusinessName?.Trim(),
            request.CommercialRegistrationNumber?.Trim(),
            request.PrimaryActivityCode?.Trim(),
            request.BusinessActivityName?.Trim(),
            request.IssuingOffice?.Trim(),
            request.RegistrationDate,
            request.RenewalOrExpiryDate,
            request.RegisteredAddress?.Trim(),
            request.City?.Trim(),
            request.BusinessDescription?.Trim(),
            request.TaxNumber?.Trim());

        draft.SpecializedPayload = JsonSerializer.Serialize(data);
        draft.CommercialDraftStatus = "Draft";
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;

        await _dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<CommercialMerchantDraftViewDto>.Success(
            await BuildViewAsync(profile, draft, cancellationToken));
    }

    public async Task<DraftOperationResult<CommercialMerchantDraftViewDto>> SaveCompanyMerchantDraftAsync(
        Guid userId,
        UpdateCompanyMerchantDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadMerchantAndEnsureDraftAsync<CommercialMerchantDraftViewDto>(userId, cancellationToken);
        if (error is not null) return error;

        if (profile!.AccountType != UserAccountType.CompanyMerchant)
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.Forbidden(
                "Only CompanyMerchant accounts can update company merchant commercial data.",
                "FORBIDDEN_ACCOUNT_TYPE");
        }

        if (draft!.CommercialEditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.Conflict(
                $"Concurrency conflict: Expected edit version {request.ExpectedEditVersion} does not match current version {draft.CommercialEditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var rawLegalForm = request.LegalFormCode?.Trim() ?? request.LegalForm?.Trim();
        if (string.IsNullOrWhiteSpace(rawLegalForm) ||
            rawLegalForm.Contains("Sole", StringComparison.OrdinalIgnoreCase) ||
            rawLegalForm.Contains("فرد", StringComparison.OrdinalIgnoreCase) ||
            rawLegalForm.Contains("محاص", StringComparison.OrdinalIgnoreCase) ||
            rawLegalForm.Equals("SinglePersonLLC", StringComparison.OrdinalIgnoreCase) ||
            rawLegalForm.Equals("IndividualEstablishment", StringComparison.OrdinalIgnoreCase))
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.BadRequest(
                "CompanyMerchant requires a valid active company legal form from the configurable catalog.",
                "INVALID_LEGAL_FORM");
        }

        var activeLegalForms = await _dbContext.CompanyLegalFormCatalog
            .AsNoTracking()
            .Where(x => x.IsActive)
            .ToListAsync(cancellationToken);

        var matchedLegalForm = activeLegalForms.FirstOrDefault(x =>
            x.Code.Equals(rawLegalForm, StringComparison.OrdinalIgnoreCase) ||
            x.NameAr.Equals(rawLegalForm, StringComparison.OrdinalIgnoreCase) ||
            x.NameEn.Equals(rawLegalForm, StringComparison.OrdinalIgnoreCase));

        if (matchedLegalForm is null)
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.BadRequest(
                $"Legal form '{rawLegalForm}' is not recognized or not active for CompanyMerchant.",
                "INVALID_LEGAL_FORM");
        }

        var now = _timeProvider.GetUtcNow();
        var (repFullName, repDocType, repDocNumber) = ExtractApprovedIdentitySummary(profile);
        var data = new CompanyMerchantDraftData(
            request.CompanyLegalName?.Trim(),
            request.TradeName?.Trim(),
            matchedLegalForm.NameAr,
            request.CommercialRegistrationNumber?.Trim(),
            request.TaxNumber?.Trim(),
            request.PrimaryActivityCode?.Trim(),
            request.SecondaryActivitySummary?.Trim(),
            request.IssuingOffice?.Trim(),
            request.RegistrationDate,
            request.RenewalOrExpiryDate,
            request.Governorate?.Trim(),
            request.RegisteredAddress?.Trim(),
            request.OfficialEmail?.Trim(),
            request.OfficialPhone?.Trim(),
            request.BusinessDescription?.Trim(),
            new AuthorizedRepresentativeDraftData(
                repFullName,
                repDocType,
                repDocNumber,
                request.RepresentativeCapacity?.Trim(),
                request.RepresentativeAuthorizationExpiryDate,
                request.RepresentationBasis,
                request.ProofDocumentType?.Trim(),
                request.RepresentativeDocumentNumber?.Trim(),
                request.RepresentativeIssuingAuthority?.Trim(),
                request.RepresentativeIssueDate,
                request.RepresentativeValidityStartDate,
                request.RepresentativeScopeOfPowers?.Trim()),
            matchedLegalForm.Code,
            request.OtherLegalFormName?.Trim(),
            request.District?.Trim(),
            request.CompanyPurpose?.Trim(),
            request.RegisteredActivitiesText?.Trim(),
            request.RegisteredCapital,
            null);

        var today = DateOnly.FromDateTime(now.UtcDateTime);
        var dateErrors = CompanyDraftDateValidator.Validate(data, today);
        if (dateErrors.Count > 0)
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.BadRequest(
                string.Join(" ", dateErrors),
                "INVALID_DATE_CONSISTENCY");
        }

        IReadOnlyList<Guid>? validatedActivityIds = null;
        if (request.SelectedActivityIds is not null)
        {
            var isAlreadyApproved = profile.CompanyMerchantProfile?.IsCommercialApproved ?? false;
            var (distinctIds, activityError) = await ValidateSelectedActivitiesAsync<CommercialMerchantDraftViewDto>(
                profile.Id, request.SelectedActivityIds, syncTable: !isAlreadyApproved, cancellationToken);
            if (activityError is not null) return activityError;
            validatedActivityIds = distinctIds;
        }
        else
        {
            var existingDraftData = GetCompanyDraftDataWithFallback(draft);
            validatedActivityIds = existingDraftData?.DraftSelectedActivityIds;
        }

        data = data with { DraftSelectedActivityIds = validatedActivityIds };

        draft.CommercialPayload = JsonSerializer.Serialize(data);
        draft.CommercialDraftStatus = "Draft";
        draft.CommercialEditVersion++;
        draft.CommercialLastActivityAtUtc = now;
        draft.CommercialUpdatedAtUtc = now;

        await _dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<CommercialMerchantDraftViewDto>.Success(
            await BuildViewAsync(profile, draft, cancellationToken));
    }

    public async Task<DraftOperationResult<DraftDocumentViewDto>> UploadCommercialDocumentAsync(
        Guid userId,
        string documentType,
        int? expectedEditVersion,
        IFormFile file,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadMerchantAndEnsureDraftAsync<DraftDocumentViewDto>(userId, cancellationToken);
        if (error is not null) return error;

        if (profile!.AccountType == UserAccountType.IndividualMerchant)
        {
            var statusError = await EnsureIndividualCommercialEditableAsync<DraftDocumentViewDto>(
                profile, draft!, cancellationToken);
            if (statusError is not null) return statusError;
        }

        var allowed = profile!.AccountType == UserAccountType.CompanyMerchant
            ? CompanyAllowedDocTypes
            : IndividualAllowedDocTypes;

        if (!allowed.Contains(documentType))
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest(
                $"Document type '{documentType}' is not allowed for {profile.AccountType}.",
                "INVALID_DOCUMENT_TYPE");
        }

        var currentEditVersion = profile.AccountType == UserAccountType.CompanyMerchant
            ? draft!.CommercialEditVersion
            : draft!.EditVersion;

        if (expectedEditVersion.HasValue && currentEditVersion != expectedEditVersion.Value)
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                $"Concurrency conflict: Expected edit version {expectedEditVersion.Value} does not match current version {currentEditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        if (file is null || file.Length == 0)
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest("File is empty.", "EMPTY_FILE");
        }

        var existingActive = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(
                d => d.UserProfileId == profile.Id && d.DocumentType == documentType && d.DocumentStatus != "Superseded",
                cancellationToken);

        var operationKind = existingActive is null ? "DraftUpload" : "DraftReplace";
        await using var stream = file.OpenReadStream();
        var uploadRes = await _uploadCoordinator.ExecuteUploadAsync(
            profile,
            null,
            operationKind,
            documentType,
            file.FileName,
            file.ContentType,
            stream,
            expectedEditVersion ?? currentEditVersion,
            existingActive,
            cancellationToken);

        if (!uploadRes.Succeeded || uploadRes.Value.Document is null)
        {
            return new DraftOperationResult<DraftDocumentViewDto>
            {
                Succeeded = false,
                StatusCode = uploadRes.StatusCode,
                ErrorCode = uploadRes.ErrorCode ?? "UPLOAD_FAILED",
                ErrorMessage = uploadRes.ErrorMessage ?? "Upload failed."
            };
        }

        var now = _timeProvider.GetUtcNow();
        if (profile.AccountType == UserAccountType.CompanyMerchant)
        {
            draft.CommercialEditVersion++;
            draft.CommercialLastActivityAtUtc = now;
            draft.CommercialUpdatedAtUtc = now;
            if (string.IsNullOrWhiteSpace(draft.CommercialDraftStatus) || draft.CommercialDraftStatus == "NotStarted")
            {
                draft.CommercialDraftStatus = "Draft";
            }
        }
        else
        {
            if (string.IsNullOrWhiteSpace(draft.CommercialDraftStatus) || draft.CommercialDraftStatus == "NotStarted")
            {
                draft.CommercialDraftStatus = "Draft";
            }
            draft.EditVersion++;
            draft.LastActivityAtUtc = now;
            draft.UpdatedAtUtc = now;
        }
        await _dbContext.SaveChangesAsync(cancellationToken);

        var doc = uploadRes.Value.Document;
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
            doc.UpdatedAtUtc), uploadRes.StatusCode);
    }

    public async Task<DraftOperationResult<DraftReadinessDto>> GetCommercialReadinessAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadMerchantAndEnsureDraftAsync<DraftReadinessDto>(userId, cancellationToken);
        if (error is not null) return error;

        var readiness = await EvaluateReadinessAsync(profile!, draft!, cancellationToken);
        return DraftOperationResult<DraftReadinessDto>.Success(readiness);
    }

    public async Task<DraftOperationResult<CommercialSubmissionResultDto>> SubmitCommercialDraftAsync(
        Guid userId,
        SubmitDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadMerchantAndEnsureDraftAsync<CommercialSubmissionResultDto>(userId, cancellationToken);
        if (error is not null) return error;

        var isCompany = profile!.AccountType == UserAccountType.CompanyMerchant;
        var currentVersion = isCompany ? draft!.CommercialEditVersion : draft!.EditVersion;
        if (currentVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<CommercialSubmissionResultDto>.Conflict(
                $"Concurrency conflict: Expected edit version {request.ExpectedEditVersion} does not match current version {currentVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var readiness = await EvaluateReadinessAsync(profile!, draft, cancellationToken);
        if (!readiness.IsReady)
        {
            return new DraftOperationResult<CommercialSubmissionResultDto>
            {
                Succeeded = false,
                StatusCode = 422,
                ErrorCode = "DRAFT_NOT_READY",
                ErrorMessage = "Commercial draft is not ready for submission."
            };
        }

        var now = _timeProvider.GetUtcNow();
        var subjectType = isCompany
            ? DraftSubjectType.CompanyMerchantCommercial
            : DraftSubjectType.IndividualMerchantCommercial;

        var allowedDocTypes = isCompany
            ? CompanyAllowedDocTypes
            : IndividualAllowedDocTypes;

        var activeDocs = await _dbContext.ProfileDocuments
            .Where(d => d.UserProfileId == profile.Id &&
                        allowedDocTypes.Contains(d.DocumentType) &&
                        d.DocumentStatus != "Superseded")
            .ToListAsync(cancellationToken);

        var maxSubmissionNumber = await _dbContext.VerificationSnapshots
            .Where(s => s.UserProfileId == profile.Id)
            .Select(s => (int?)s.SubmissionNumber)
            .MaxAsync(cancellationToken) ?? 0;
        var nextSubmissionNumber = maxSubmissionNumber + 1;

        var snapshotId = Guid.NewGuid();
        var payloadJson = isCompany
            ? (draft.CommercialPayload ?? JsonSerializer.Serialize(GetCompanyDraftDataWithFallback(draft) ?? new CompanyMerchantDraftData(null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null)))
            : (draft.SpecializedPayload ?? "{}");
        var payloadHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(payloadJson))).ToLowerInvariant();

        var snapshot = new VerificationSnapshot
        {
            Id = snapshotId,
            UserProfileId = profile.Id,
            SubmissionNumber = nextSubmissionNumber,
            AccountType = profile.AccountType.ToString(),
            DraftSubjectType = subjectType,
            SnapshotDataPayload = payloadJson,
            SnapshotSha256 = payloadHash,
            CapturedAtUtc = now
        };

        var snapshotDocs = activeDocs.Select(doc => new VerificationSnapshotDocument
        {
            Id = Guid.NewGuid(),
            SnapshotId = snapshotId,
            DocumentId = doc.Id,
            DocumentType = doc.DocumentType,
            FileName = doc.FileName,
            MimeType = doc.MimeType,
            StoragePath = doc.StoragePath,
            Sha256Hash = doc.Sha256Hash,
            FileSizeBytes = doc.FileSizeBytes,
            ExpiryDate = doc.ExpiryDate,
            CapturedAtUtc = now
        }).ToList();

        var verificationRequest = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SnapshotId = snapshotId,
            DraftSubjectType = subjectType,
            SubmissionNumber = nextSubmissionNumber,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            IngestionStatus = CaseIngestionStatus.NotAttempted
        };

        _dbContext.VerificationSnapshots.Add(snapshot);
        _dbContext.VerificationSnapshotDocuments.AddRange(snapshotDocs);
        _dbContext.VerificationRequests.Add(verificationRequest);

        if (isCompany)
        {
            draft.CommercialDraftStatus = "Submitted";
            draft.CommercialEditVersion++;
            draft.CommercialUpdatedAtUtc = now;
        }
        else
        {
            draft.CommercialDraftStatus = "Submitted";
            draft.EditVersion++;
            draft.UpdatedAtUtc = now;
        }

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
            verificationRequest.IngestionAttemptCount = 1;
            verificationRequest.LastIngestionAttemptAtUtc = _timeProvider.GetUtcNow();
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        return DraftOperationResult<CommercialSubmissionResultDto>.Success(new CommercialSubmissionResultDto(
            verificationRequest.Id,
            snapshot.Id,
            verificationRequest.SubmissionNumber,
            verificationRequest.RequestStatus,
            isCompany ? draft.CommercialEditVersion : draft.EditVersion,
            now));
    }

    private async Task<(UserProfile? Profile, UserProfileDraft? Draft, DraftOperationResult<T>? Error)> LoadMerchantAndEnsureDraftAsync<T>(
        Guid userId,
        CancellationToken cancellationToken)
    {
        var profile = await _dbContext.UserProfiles
            .Include(p => p.Draft)
            .Include(p => p.IndividualMerchantProfile)
            .Include(p => p.CompanyMerchantProfile)
            .ThenInclude(c => c!.Representative)
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return (null, null, DraftOperationResult<T>.NotFound("User profile not found.", "PROFILE_NOT_FOUND"));
        }

        if (profile.AccountType is not (UserAccountType.IndividualMerchant or UserAccountType.CompanyMerchant))
        {
            return (null, null, DraftOperationResult<T>.Forbidden(
                $"Account type '{profile.AccountType}' does not support merchant commercial drafts.",
                "FORBIDDEN_ACCOUNT_TYPE"));
        }

        if (profile.AccountType == UserAccountType.CompanyMerchant && !profile.IsIdentityApproved)
        {
            return (null, null, DraftOperationResult<T>.Conflict(
                "Personal identity approval is required before accessing company commercial verification.",
                "IDENTITY_APPROVAL_REQUIRED"));
        }

        if (profile.Draft is null)
        {
            var now = _timeProvider.GetUtcNow();
            profile.Draft = new UserProfileDraft
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                FullName = profile.FullName,
                DraftStatus = "Draft",
                EditVersion = 1,
                CommercialDraftStatus = profile.AccountType == UserAccountType.CompanyMerchant ? "NotStarted" : null,
                CommercialEditVersion = 1,
                LastActivityAtUtc = now,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };
            _dbContext.UserProfileDrafts.Add(profile.Draft);
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        return (profile, profile.Draft, null);
    }

    private async Task<DraftOperationResult<T>?> ValidateAndSyncSelectedActivitiesAsync<T>(
        Guid userProfileId,
        IReadOnlyList<Guid> selectedIds,
        CancellationToken cancellationToken)
    {
        var (_, error) = await ValidateSelectedActivitiesAsync<T>(userProfileId, selectedIds, syncTable: true, cancellationToken);
        return error;
    }

    private async Task<(IReadOnlyList<Guid> DistinctIds, DraftOperationResult<T>? Error)> ValidateSelectedActivitiesAsync<T>(
        Guid userProfileId,
        IReadOnlyList<Guid> selectedIds,
        bool syncTable,
        CancellationToken cancellationToken)
    {
        var distinctIds = selectedIds.Where(id => id != Guid.Empty).Distinct().ToList();
        if (distinctIds.Count == 0)
        {
            return (Array.Empty<Guid>(), DraftOperationResult<T>.BadRequest(
                "At least one eligible transport, shipping, or logistics commercial activity must be selected.",
                "ELIGIBLE_ACTIVITY_REQUIRED"));
        }

        var eligibleCount = await _dbContext.CommercialActivityCatalog
            .CountAsync(a => distinctIds.Contains(a.Id) && a.IsActive && a.IsEligibleForMerchant, cancellationToken);

        if (eligibleCount != distinctIds.Count)
        {
            return (Array.Empty<Guid>(), DraftOperationResult<T>.BadRequest(
                "One or more selected commercial activities are invalid, inactive, or not eligible for transport/shipping/logistics.",
                "INELIGIBLE_COMMERCIAL_ACTIVITY"));
        }

        if (syncTable)
        {
            var existing = await _dbContext.MerchantSelectedActivities
                .Where(x => x.UserProfileId == userProfileId)
                .ToListAsync(cancellationToken);
            _dbContext.MerchantSelectedActivities.RemoveRange(existing);

            var now = _timeProvider.GetUtcNow();
            foreach (var actId in distinctIds)
            {
                _dbContext.MerchantSelectedActivities.Add(new MerchantSelectedActivity
                {
                    Id = Guid.NewGuid(),
                    UserProfileId = userProfileId,
                    ActivityCatalogId = actId,
                    CreatedAtUtc = now
                });
            }
        }

        return (distinctIds, null);
    }

    private async Task<DraftReadinessDto> EvaluateReadinessAsync(
        UserProfile profile,
        UserProfileDraft draft,
        CancellationToken cancellationToken)
    {
        var missingFields = new List<string>();
        var missingDocs = new List<string>();
        var validationErrors = new List<string>();

        var isCompany = profile.AccountType == UserAccountType.CompanyMerchant;
        CompanyMerchantDraftData? companyData = null;
        CompanyLegalFormCatalog? legalFormEntry = null;

        if (!isCompany)
        {
            var data = Deserialize<IndividualMerchantDraftData>(draft.SpecializedPayload);
            if (string.IsNullOrWhiteSpace(data?.BusinessName)) missingFields.Add("BusinessName");
            if (string.IsNullOrWhiteSpace(data?.CommercialRegistrationNumber)) missingFields.Add("CommercialRegistrationNumber");
            if (string.IsNullOrWhiteSpace(data?.IssuingOffice)) missingFields.Add("IssuingOffice");
            if (data?.RegistrationDate is null) missingFields.Add("RegistrationDate");
            if (data?.RenewalOrExpiryDate is null) missingFields.Add("RenewalOrExpiryDate");
            if (string.IsNullOrWhiteSpace(data?.RegisteredAddress)) missingFields.Add("RegisteredAddress");
            if (string.IsNullOrWhiteSpace(data?.City)) missingFields.Add("City");
        }
        else
        {
            companyData = GetCompanyDraftDataWithFallback(draft);
            if (string.IsNullOrWhiteSpace(companyData?.CompanyLegalName)) missingFields.Add("CompanyLegalName");

            var rawLegalForm = companyData?.LegalFormCode ?? companyData?.LegalForm;
            if (string.IsNullOrWhiteSpace(rawLegalForm))
            {
                missingFields.Add("LegalFormCode");
            }
            else
            {
                legalFormEntry = await _dbContext.CompanyLegalFormCatalog
                    .AsNoTracking()
                    .FirstOrDefaultAsync(x => x.IsActive &&
                        (x.Code == rawLegalForm || x.NameAr == rawLegalForm || x.NameEn == rawLegalForm),
                        cancellationToken);

                if (legalFormEntry is null)
                {
                    validationErrors.Add($"Legal form '{rawLegalForm}' is not valid or active.");
                }
                else if (legalFormEntry.RequiresCustomNameInput && string.IsNullOrWhiteSpace(companyData?.OtherLegalFormName))
                {
                    missingFields.Add("OtherLegalFormName");
                }
            }

            if (string.IsNullOrWhiteSpace(companyData?.CommercialRegistrationNumber)) missingFields.Add("CommercialRegistrationNumber");
            if (companyData?.RegistrationDate is null) missingFields.Add("RegistrationDate");
            if (string.IsNullOrWhiteSpace(companyData?.IssuingOffice)) missingFields.Add("IssuingOffice");
            if (string.IsNullOrWhiteSpace(companyData?.Governorate)) missingFields.Add("Governorate");
            if (string.IsNullOrWhiteSpace(companyData?.District)) missingFields.Add("District");
            if (string.IsNullOrWhiteSpace(companyData?.RegisteredAddress)) missingFields.Add("RegisteredAddress");
            if (string.IsNullOrWhiteSpace(companyData?.CompanyPurpose)) missingFields.Add("CompanyPurpose");
            if (string.IsNullOrWhiteSpace(companyData?.RegisteredActivitiesText)) missingFields.Add("RegisteredActivitiesText");

            // Check SelectedActivityIds (from draft payload if present, else from official MerchantSelectedActivities)
            bool hasEligibleActivity;
            if (companyData?.DraftSelectedActivityIds is { Count: > 0 } draftActIds)
            {
                hasEligibleActivity = await _dbContext.CommercialActivityCatalog
                    .AnyAsync(c => draftActIds.Contains(c.Id) && c.IsActive && c.IsEligibleForMerchant, cancellationToken);
            }
            else
            {
                hasEligibleActivity = await _dbContext.MerchantSelectedActivities
                    .Join(_dbContext.CommercialActivityCatalog,
                        s => s.ActivityCatalogId,
                        c => c.Id,
                        (s, c) => new { s.UserProfileId, c.IsActive, c.IsEligibleForMerchant })
                    .AnyAsync(x => x.UserProfileId == profile.Id && x.IsActive && x.IsEligibleForMerchant, cancellationToken);
            }

            if (!hasEligibleActivity)
            {
                missingFields.Add("SelectedActivityIds");
            }

            var rep = companyData?.Representative;
            if (string.IsNullOrWhiteSpace(rep?.RepresentativeCapacity)) missingFields.Add("RepresentativeCapacity");
            if (rep?.RepresentationBasis is null)
            {
                missingFields.Add("RepresentationBasis");
            }
            else
            {
                switch (rep.RepresentationBasis.Value)
                {
                    case RepresentationBasis.CompanyDocuments:
                        break;
                    case RepresentationBasis.AdministrativeAppointment:
                        if (string.IsNullOrWhiteSpace(rep.IssuingAuthority)) missingFields.Add("RepresentativeIssuingAuthority");
                        if (rep.IssueDate is null) missingFields.Add("RepresentativeIssueDate");
                        break;
                    case RepresentationBasis.CompanyAuthorization:
                    case RepresentationBasis.LegalPowerOfAttorney:
                        if (string.IsNullOrWhiteSpace(rep.IssuingAuthority)) missingFields.Add("RepresentativeIssuingAuthority");
                        if (rep.IssueDate is null) missingFields.Add("RepresentativeIssueDate");
                        if (string.IsNullOrWhiteSpace(rep.ScopeOfPowers)) missingFields.Add("RepresentativeScopeOfPowers");
                        break;
                }
            }

            var today = DateOnly.FromDateTime(_timeProvider.GetUtcNow().UtcDateTime);
            validationErrors.AddRange(CompanyDraftDateValidator.Validate(companyData, today));
        }

        var allowedDocTypes = isCompany
            ? CompanyAllowedDocTypes
            : IndividualAllowedDocTypes;

        var docs = await _dbContext.ProfileDocuments
            .Where(d => d.UserProfileId == profile.Id &&
                        allowedDocTypes.Contains(d.DocumentType) &&
                        d.DocumentStatus != "Superseded")
            .ToListAsync(cancellationToken);

        var rejectedDoc = docs.FirstOrDefault(d => d.DocumentStatus == "Rejected");
        if (rejectedDoc is not null)
        {
            validationErrors.Add($"Document '{rejectedDoc.DocumentType}' was rejected ({rejectedDoc.RejectionReason}) and must be replaced.");
        }

        var activeTypes = docs
            .Where(d => d.DocumentStatus != "PendingPromotion" && d.DocumentStatus != "Rejected")
            .Select(d => d.DocumentType)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var hasRegistry = activeTypes.Contains("CommercialRegistryPdf") ||
                          (activeTypes.Contains("CommercialRegistryFront") && activeTypes.Contains("CommercialRegistryBack"));
        if (!hasRegistry)
        {
            missingDocs.Add("CommercialRegistryDocument");
        }

        if (isCompany)
        {
            // Formation documents per configurable CompanyLegalFormCatalog
            if (legalFormEntry is not null)
            {
                var hasCombined = legalFormEntry.AllowsCombinedFormationDocument &&
                                  activeTypes.Contains(CompanyMerchantDocumentTypes.CombinedFormationDocument);

                if (!hasCombined)
                {
                    if (legalFormEntry.Code.Equals("OtherRegisteredLegalForm", StringComparison.OrdinalIgnoreCase))
                    {
                        var hasAnyOtherFormationDoc =
                            activeTypes.Contains(CompanyMerchantDocumentTypes.OtherFormationDocument) ||
                            activeTypes.Contains(CompanyMerchantDocumentTypes.ArticlesOfAssociation) ||
                            activeTypes.Contains(CompanyMerchantDocumentTypes.Bylaws);

                        if (!hasAnyOtherFormationDoc)
                        {
                            missingDocs.Add(CompanyMerchantDocumentTypes.OtherFormationDocument);
                        }
                    }
                    else
                    {
                        var requiredFormationDocs = DeserializeStringList(legalFormEntry.RequiredDocumentTypesJson);
                        foreach (var reqDoc in requiredFormationDocs)
                        {
                            if (!activeTypes.Contains(reqDoc))
                            {
                                missingDocs.Add(reqDoc);
                            }
                        }
                    }
                }
            }

            // Representative proof document per RepresentationBasis (with non-duplication across accepted official docs)
            var basis = companyData?.Representative?.RepresentationBasis;
            var proofDocType = companyData?.Representative?.ProofDocumentType;
            var hasAcceptedAlternateProof =
                !string.IsNullOrWhiteSpace(proofDocType) &&
                CompanyMerchantDocumentTypes.AcceptedOfficialProofDocumentTypes.Contains(proofDocType) &&
                (proofDocType.Equals("CommercialRegistryFront", StringComparison.OrdinalIgnoreCase) ||
                 proofDocType.Equals("CommercialRegistryBack", StringComparison.OrdinalIgnoreCase)
                    ? activeTypes.Contains("CommercialRegistryFront") && activeTypes.Contains("CommercialRegistryBack")
                    : activeTypes.Contains(proofDocType));

            if (!hasAcceptedAlternateProof)
            {
                switch (basis)
                {
                    case RepresentationBasis.AdministrativeAppointment:
                        if (!activeTypes.Contains(CompanyMerchantDocumentTypes.AdministrativeAppointmentDecision))
                        {
                            missingDocs.Add(CompanyMerchantDocumentTypes.AdministrativeAppointmentDecision);
                        }
                        break;
                    case RepresentationBasis.CompanyAuthorization:
                        if (!activeTypes.Contains(CompanyMerchantDocumentTypes.RepresentativeAuthorization))
                        {
                            missingDocs.Add(CompanyMerchantDocumentTypes.RepresentativeAuthorization);
                        }
                        break;
                    case RepresentationBasis.LegalPowerOfAttorney:
                        if (!activeTypes.Contains(CompanyMerchantDocumentTypes.LegalPowerOfAttorney))
                        {
                            missingDocs.Add(CompanyMerchantDocumentTypes.LegalPowerOfAttorney);
                        }
                        break;
                }
            }
        }

        var isReady = missingFields.Count == 0 && missingDocs.Count == 0 && validationErrors.Count == 0;
        var status = isCompany
            ? (draft.CommercialDraftStatus ?? "NotStarted")
            : await ResolveIndividualCommercialStatusAsync(profile, draft, cancellationToken);
        var version = isCompany ? draft.CommercialEditVersion : draft.EditVersion;
        return new DraftReadinessDto(isReady, status, version, missingFields, missingDocs, validationErrors);
    }

    private async Task<CommercialMerchantDraftViewDto> BuildViewAsync(
        UserProfile profile,
        UserProfileDraft draft,
        CancellationToken cancellationToken)
    {
        var isCompany = profile.AccountType == UserAccountType.CompanyMerchant;
        CompanyMerchantDraftData? companyData = null;
        IReadOnlyList<Guid> selectedIds;

        if (isCompany)
        {
            companyData = GetCompanyDraftDataWithFallback(draft);
            if (companyData is not null)
            {
                var (repName, repDocType, repDocNum) = ExtractApprovedIdentitySummary(profile);
                if (companyData.Representative is not null)
                {
                    companyData = companyData with
                    {
                        Representative = companyData.Representative with
                        {
                            FullName = repName,
                            IdentityDocumentType = repDocType,
                            IdentityDocumentNumber = repDocNum
                        }
                    };
                }
            }

            if (companyData?.DraftSelectedActivityIds is { Count: > 0 } draftActIds)
            {
                selectedIds = draftActIds;
            }
            else
            {
                selectedIds = await _dbContext.MerchantSelectedActivities
                    .AsNoTracking()
                    .Where(x => x.UserProfileId == profile.Id)
                    .Select(x => x.ActivityCatalogId)
                    .ToListAsync(cancellationToken);
            }
        }
        else
        {
            selectedIds = await _dbContext.MerchantSelectedActivities
                .AsNoTracking()
                .Where(x => x.UserProfileId == profile.Id)
                .Select(x => x.ActivityCatalogId)
                .ToListAsync(cancellationToken);
        }

        var allowedDocTypes = isCompany
            ? CompanyAllowedDocTypes
            : IndividualAllowedDocTypes;

        var docs = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == profile.Id &&
                        allowedDocTypes.Contains(d.DocumentType) &&
                        d.DocumentStatus != "Superseded")
            .OrderBy(d => d.CreatedAtUtc)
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
                d.CreatedAtUtc))
            .ToListAsync(cancellationToken);

        var isApproved = isCompany
            ? profile.CompanyMerchantProfile?.IsCommercialApproved ?? false
            : profile.IndividualMerchantProfile?.IsCommercialApproved ?? false;

        var status = isCompany
            ? (draft.CommercialDraftStatus ?? "NotStarted")
            : await ResolveIndividualCommercialStatusAsync(profile, draft, cancellationToken);

        return new CommercialMerchantDraftViewDto(
            draft.Id,
            profile.Id,
            profile.AccountType,
            status,
            isCompany ? draft.CommercialEditVersion : draft.EditVersion,
            isApproved,
            !isCompany
                ? Deserialize<IndividualMerchantDraftData>(draft.SpecializedPayload)
                : null,
            companyData,
            selectedIds,
            docs,
            isCompany ? (draft.CommercialUpdatedAtUtc ?? draft.UpdatedAtUtc) : draft.UpdatedAtUtc);
    }

    private static CompanyMerchantDraftData? GetCompanyDraftDataWithFallback(UserProfileDraft draft)
    {
        if (!string.IsNullOrWhiteSpace(draft.CommercialPayload))
        {
            return Deserialize<CompanyMerchantDraftData>(draft.CommercialPayload);
        }

        // Read-only fallback from legacy Phase C1 SpecializedPayload ONLY when CommercialPayload is null,
        // stripping any embedded personal identity fields.
        var legacy = Deserialize<CompanyMerchantDraftData>(draft.SpecializedPayload);
        if (legacy is null) return null;

        return legacy.Representative is null
            ? legacy
            : legacy with
            {
                Representative = legacy.Representative with
                {
                    FullName = null,
                    IdentityDocumentType = null,
                    IdentityDocumentNumber = null
                }
            };
    }

    private static (string FullName, IdentityDocumentType? DocType, string? DocNumber) ExtractApprovedIdentitySummary(UserProfile profile)
    {
        if (string.IsNullOrWhiteSpace(profile.OfficialIdentityPayload))
        {
            return (profile.FullName, IdentityDocumentType.NationalId, null);
        }

        try
        {
            using var doc = JsonDocument.Parse(profile.OfficialIdentityPayload);
            var root = doc.RootElement;
            var fullName = root.TryGetProperty("fullName", out var fn) && fn.ValueKind == JsonValueKind.String
                ? fn.GetString() ?? profile.FullName
                : profile.FullName;
            var docNum = root.TryGetProperty("nationalId", out var nid) && nid.ValueKind == JsonValueKind.String
                ? nid.GetString()
                : null;
            return (fullName, IdentityDocumentType.NationalId, docNum);
        }
        catch
        {
            return (profile.FullName, IdentityDocumentType.NationalId, null);
        }
    }

    public async Task<DraftOperationResult<CommercialMerchantDraftViewDto>> DeleteCommercialDocumentAsync(
        Guid userId,
        Guid documentId,
        int expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        var (profile, draft, error) = await LoadMerchantAndEnsureDraftAsync<CommercialMerchantDraftViewDto>(userId, cancellationToken);
        if (error is not null) return error;

        if (profile!.AccountType != UserAccountType.IndividualMerchant)
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.Forbidden(
                "Only IndividualMerchant accounts can delete documents via this endpoint.",
                "FORBIDDEN_ACCOUNT_TYPE");
        }

        var statusError = await EnsureIndividualCommercialEditableAsync<CommercialMerchantDraftViewDto>(
            profile, draft!, cancellationToken);
        if (statusError is not null) return statusError;

        if (draft!.EditVersion != expectedEditVersion)
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.Conflict(
                $"Concurrency conflict: Expected edit version {expectedEditVersion} does not match current version {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var document = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserProfileId == profile.Id, cancellationToken);
        if (document is null)
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.NotFound(
                "Document not found.",
                "DOCUMENT_NOT_FOUND");
        }

        if (!IndividualAllowedDocTypes.Contains(document.DocumentType))
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.BadRequest(
                $"Document type '{document.DocumentType}' does not belong to the individual merchant commercial draft.",
                "INVALID_DOCUMENT_TYPE");
        }

        var isReferencedInSnapshot = await _dbContext.VerificationSnapshotDocuments
            .AnyAsync(s => s.DocumentId == documentId, cancellationToken);
        if (isReferencedInSnapshot)
        {
            return DraftOperationResult<CommercialMerchantDraftViewDto>.Conflict(
                "Cannot delete document referenced in a submitted verification snapshot.",
                "DOCUMENT_IN_SNAPSHOT");
        }

        try
        {
            await _storageEngine.DeleteFileAsync(document.StoragePath, cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to delete physical file {Path} during commercial document removal.", document.StoragePath);
        }

        _dbContext.ProfileDocuments.Remove(document);
        var now = _timeProvider.GetUtcNow();
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;
        await _dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<CommercialMerchantDraftViewDto>.Success(
            await BuildViewAsync(profile, draft, cancellationToken));
    }

    private async Task<string> ResolveIndividualCommercialStatusAsync(
        UserProfile profile,
        UserProfileDraft draft,
        CancellationToken cancellationToken)
    {
        if (profile.IndividualMerchantProfile?.IsCommercialApproved == true)
        {
            return "Approved";
        }

        if (string.Equals(draft.CommercialDraftStatus, "Frozen", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(draft.DraftStatus, "Frozen", StringComparison.OrdinalIgnoreCase))
        {
            return "Frozen";
        }

        var latestCommercialStatus = await _dbContext.VerificationRequests
            .AsNoTracking()
            .Where(r => r.UserProfileId == profile.Id &&
                        r.DraftSubjectType == DraftSubjectType.IndividualMerchantCommercial)
            .OrderByDescending(r => r.SubmissionNumber)
            .Select(r => r.RequestStatus)
            .FirstOrDefaultAsync(cancellationToken);

        if (!string.IsNullOrWhiteSpace(latestCommercialStatus))
        {
            if (string.Equals(latestCommercialStatus, "Approved", StringComparison.OrdinalIgnoreCase))
            {
                return "Approved";
            }

            if (string.Equals(latestCommercialStatus, "Submitted", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(latestCommercialStatus, "UnderReview", StringComparison.OrdinalIgnoreCase))
            {
                return latestCommercialStatus;
            }

            if (string.Equals(latestCommercialStatus, "ActionRequired", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(latestCommercialStatus, "ClarificationRequested", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(latestCommercialStatus, "Rejected", StringComparison.OrdinalIgnoreCase))
            {
                return "ActionRequired";
            }
        }

        return string.IsNullOrWhiteSpace(draft.SpecializedPayload) &&
               string.IsNullOrWhiteSpace(draft.CommercialDraftStatus)
            ? "Draft"
            : (draft.CommercialDraftStatus ?? "Draft");
    }

    private async Task<DraftOperationResult<T>?> EnsureIndividualCommercialEditableAsync<T>(
        UserProfile profile,
        UserProfileDraft draft,
        CancellationToken cancellationToken)
    {
        if (profile.IndividualMerchantProfile?.IsCommercialApproved == true)
        {
            return DraftOperationResult<T>.Conflict(
                "Commercial verification is already approved and cannot be modified.",
                "DRAFT_APPROVED");
        }

        if (string.Equals(draft.CommercialDraftStatus, "Frozen", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(draft.DraftStatus, "Frozen", StringComparison.OrdinalIgnoreCase))
        {
            return DraftOperationResult<T>.Conflict(
                "Commercial draft is frozen due to inactivity and cannot be modified.",
                "DRAFT_FROZEN");
        }

        var latestCommercialStatus = await _dbContext.VerificationRequests
            .AsNoTracking()
            .Where(r => r.UserProfileId == profile.Id &&
                        r.DraftSubjectType == DraftSubjectType.IndividualMerchantCommercial)
            .OrderByDescending(r => r.SubmissionNumber)
            .Select(r => r.RequestStatus)
            .FirstOrDefaultAsync(cancellationToken);

        if (string.Equals(latestCommercialStatus, "Approved", StringComparison.OrdinalIgnoreCase))
        {
            return DraftOperationResult<T>.Conflict(
                "Commercial verification is already approved and cannot be modified.",
                "DRAFT_APPROVED");
        }

        if (string.Equals(latestCommercialStatus, "Submitted", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(latestCommercialStatus, "UnderReview", StringComparison.OrdinalIgnoreCase))
        {
            return DraftOperationResult<T>.Conflict(
                $"Commercial verification is currently '{latestCommercialStatus}' and cannot be modified.",
                "ALREADY_SUBMITTED");
        }

        return null;
    }

    private static IReadOnlyList<string> DeserializeStringList(string json)
    {
        if (string.IsNullOrWhiteSpace(json)) return Array.Empty<string>();
        try
        {
            return JsonSerializer.Deserialize<List<string>>(json) ?? [];
        }
        catch
        {
            return Array.Empty<string>();
        }
    }

    private static T? Deserialize<T>(string? json) where T : class
    {
        if (string.IsNullOrWhiteSpace(json)) return null;
        try
        {
            return JsonSerializer.Deserialize<T>(json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
        }
        catch
        {
            return null;
        }
    }
}
