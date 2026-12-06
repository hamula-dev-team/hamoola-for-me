using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace Hamoola.UserManagement.Infrastructure.Drafts;

public sealed class UserProfileDraftService : IUserProfileDraftService
{
    private readonly UserManagementDbContext _dbContext;
    private readonly IPhysicalStorageEngine _storageEngine;
    private readonly IDocumentReferenceGuard _referenceGuard;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<UserProfileDraftService> _logger;
    private readonly IVerificationCaseIngestionService? _caseIngestionService;
    private readonly DocumentUploadCoordinator _uploadCoordinator;

    private static readonly string[] ExcludedLicenseDocumentTypes =
    [
        DriverLicenseDraftService.LicenseFrontDocumentType,
        DriverLicenseDraftService.LicenseBackDocumentType
    ];

    private static bool IsDriverLicenseDocumentType(string? documentType) =>
        !string.IsNullOrWhiteSpace(documentType) &&
        ExcludedLicenseDocumentTypes.Contains(documentType.Trim(), StringComparer.OrdinalIgnoreCase);

    public UserProfileDraftService(
        UserManagementDbContext dbContext,
        IPhysicalStorageEngine storageEngine,
        IDocumentReferenceGuard referenceGuard,
        TimeProvider timeProvider,
        ILogger<UserProfileDraftService> logger,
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

    public async Task<DraftOperationResult<UserProfileDraftViewDto>> GetMyDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.BadRequest("User ID cannot be empty.");
        }

        var profile = await _dbContext.UserProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.NotFound("User profile not found.");
        }

        var draft = await EnsureDraftExistsAsync(profile, cancellationToken);
        var viewDto = await BuildDraftViewDtoAsync(profile, draft, cancellationToken);
        return DraftOperationResult<UserProfileDraftViewDto>.Success(viewDto);
    }

    public async Task<DraftOperationResult<UserProfileDraftViewDto>> UpdatePersonalIdentityAsync(
        Guid userId,
        UpdatePersonalIdentityRequest request,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty || request is null)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.BadRequest("Invalid update request.");
        }

        if (request.IdentityType.HasValue && request.IdentityType.Value != IdentityDocumentType.NationalIdCard)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.BadRequest(
                "Only NationalIdCard is currently supported for personal identity.",
                "INVALID_IDENTITY_TYPE");
        }

        if (request.Nationality.HasValue && request.Nationality.Value != NationalityCode.Yemeni)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.BadRequest(
                "Only Yemeni nationality is currently supported for personal identity.",
                "INVALID_NATIONALITY");
        }

        var profile = await _dbContext.UserProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.NotFound("User profile not found.");
        }

        var draft = await EnsureDraftExistsAsync(profile, cancellationToken);

        if (ValidateDraftNotApproved<UserProfileDraftViewDto>(profile, draft) is { } approvedFailure)
        {
            return approvedFailure;
        }

        ReopenApprovedDraftIfAllowed(profile, draft);

        if (draft.DraftStatus == "Frozen")
        {
            return DraftOperationResult<UserProfileDraftViewDto>.Conflict(
                "Draft is frozen due to inactivity. Explicit resumption is required before editing.",
                "DRAFT_FROZEN");
        }

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<UserProfileDraftViewDto>.Conflict(
                "Draft is locked under review and cannot be modified.",
                "DRAFT_LOCKED");
        }

        if (draft.EditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.Conflict(
                $"Concurrency conflict: Expected edit version {request.ExpectedEditVersion} does not match current version {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var now = _timeProvider.GetUtcNow();

        var existingPayload = ParseExistingIdentityDictionary(draft.CommonIdentityPayload);
        SetOrKeep(existingPayload, "firstName", request.FirstName?.Trim());
        SetOrKeep(existingPayload, "fatherName", request.FatherName?.Trim());
        SetOrKeep(existingPayload, "grandfatherName", request.GrandfatherName?.Trim());
        SetOrKeep(existingPayload, "familyName", request.FamilyName?.Trim());
        SetOrKeep(existingPayload, "identityType", request.IdentityType?.ToString());
        SetOrKeep(existingPayload, "nationality", request.Nationality?.ToString());
        SetOrKeep(existingPayload, "nationalId", request.NationalId?.Trim());
        SetOrKeep(existingPayload, "issuingAuthority", request.IssuingAuthority?.Trim());
        SetOrKeep(existingPayload, "issueDate", request.IssueDate?.ToString("yyyy-MM-dd"));
        SetOrKeep(existingPayload, "expiryDate", request.ExpiryDate?.ToString("yyyy-MM-dd"));
        SetOrKeep(existingPayload, "placeOfBirth", request.PlaceOfBirth?.Trim());
        SetOrKeep(existingPayload, "dateOfBirth", request.DateOfBirth?.ToString("yyyy-MM-dd"));

        // Remove any legacy non-approved fields when migrating payload on structured save, while never auto-splitting legacy fullName
        existingPayload.Remove("gender");
        existingPayload.Remove("email");
        existingPayload.Remove("additionalFields");

        var derivedNameParts = new[]
        {
            GetStringValue(existingPayload, "firstName"),
            GetStringValue(existingPayload, "fatherName"),
            GetStringValue(existingPayload, "grandfatherName"),
            GetStringValue(existingPayload, "familyName")
        }.Where(p => !string.IsNullOrWhiteSpace(p)).ToArray();

        if (derivedNameParts.Length > 0)
        {
            draft.FullName = string.Join(' ', derivedNameParts);
        }

        draft.CommonIdentityPayload = JsonSerializer.Serialize(existingPayload);
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;

        try
        {
            await _dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.Conflict(
                "Concurrency conflict: Draft was modified concurrently by another request.",
                "CONCURRENCY_CONFLICT");
        }

        _logger.LogInformation("Updated personal identity for draft {DraftId}. New version: {Version}",
            draft.Id, draft.EditVersion);

        var viewDto = await BuildDraftViewDtoAsync(profile, draft, cancellationToken);
        return DraftOperationResult<UserProfileDraftViewDto>.Success(viewDto);
    }

    public async Task<DraftOperationResult<UserProfileDraftViewDto>> UpdateSpecializedDataAsync(
        Guid userId,
        UpdateSpecializedDataRequest request,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty || request is null || request.SpecializedData is null)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.BadRequest("Invalid specialized data request.");
        }

        var profile = await _dbContext.UserProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.NotFound("User profile not found.");
        }

        var draft = await EnsureDraftExistsAsync(profile, cancellationToken);

        if (ValidateDraftNotApproved<UserProfileDraftViewDto>(profile, draft) is { } approvedFailure)
        {
            return approvedFailure;
        }

        ReopenApprovedDraftIfAllowed(profile, draft);

        if (draft.DraftStatus == "Frozen")
        {
            return DraftOperationResult<UserProfileDraftViewDto>.Conflict(
                "Draft is frozen due to inactivity. Explicit resumption is required before editing.",
                "DRAFT_FROZEN");
        }

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<UserProfileDraftViewDto>.Conflict(
                "Draft is locked under review and cannot be modified.",
                "DRAFT_LOCKED");
        }

        if (draft.EditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.Conflict(
                $"Concurrency conflict: Expected edit version {request.ExpectedEditVersion} does not match current version {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        // SC-04 & AD-027/AD-031 validation: Customer accounts do not accept commercial data
        if (profile.AccountType == UserAccountType.Customer)
        {
            if (request.SpecializedData.ContainsKey("commercialRegistrationNumber") ||
                request.SpecializedData.ContainsKey("taxNumber"))
            {
                return DraftOperationResult<UserProfileDraftViewDto>.BadRequest(
                    "Customer accounts do not accept commercial specialized data.",
                    "INVALID_ACCOUNT_TYPE_DATA");
            }
        }

        // AD-031 validation: CompanyMerchant is a service requester only (no fleet/transport provider data)
        if (profile.AccountType == UserAccountType.CompanyMerchant)
        {
            if (request.SpecializedData.ContainsKey("vehicles") ||
                request.SpecializedData.ContainsKey("fleetId") ||
                request.SpecializedData.ContainsKey("fleetOperatorLicenseNumber") ||
                request.SpecializedData.ContainsKey("transportAuthorityLicense"))
            {
                return DraftOperationResult<UserProfileDraftViewDto>.BadRequest(
                    "CompanyMerchant is a service requester only and cannot submit fleet or transport provider data.",
                    "COMPANY_MERCHANT_NOT_TRANSPORT_PROVIDER");
            }
        }

        // AD-015 validation: Driver specialized data must NOT contain vehicle or fleet data
        if (profile.AccountType == UserAccountType.Driver)
        {
            if (request.SpecializedData.ContainsKey("vehicles") ||
                request.SpecializedData.ContainsKey("vehiclePlateNumber") ||
                request.SpecializedData.ContainsKey("fleetId"))
            {
                return DraftOperationResult<UserProfileDraftViewDto>.BadRequest(
                    "Vehicle and fleet management belongs exclusively to TransportResources module.",
                    "VEHICLES_EXCLUDED");
            }
        }

        var now = _timeProvider.GetUtcNow();
        draft.SpecializedPayload = JsonSerializer.Serialize(request.SpecializedData);
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;

        try
        {
            await _dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.Conflict(
                "Concurrency conflict: Draft was modified concurrently by another request.",
                "CONCURRENCY_CONFLICT");
        }

        _logger.LogInformation("Updated specialized payload for draft {DraftId}. New version: {Version}",
            draft.Id, draft.EditVersion);

        var viewDto = await BuildDraftViewDtoAsync(profile, draft, cancellationToken);
        return DraftOperationResult<UserProfileDraftViewDto>.Success(viewDto);
    }

    public async Task<DraftOperationResult<UserProfileDraftViewDto>> ResumeDraftAsync(
        Guid userId,
        ResumeDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.BadRequest("User ID cannot be empty.");
        }

        var profile = await _dbContext.UserProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.NotFound("User profile not found.");
        }

        var draft = await EnsureDraftExistsAsync(profile, cancellationToken);

        if (ValidateDraftNotApproved<UserProfileDraftViewDto>(profile, draft) is { } approvedFailure)
        {
            return approvedFailure;
        }

        if (draft.DraftStatus != "Frozen")
        {
            var alreadyActiveView = await BuildDraftViewDtoAsync(profile, draft, cancellationToken);
            return DraftOperationResult<UserProfileDraftViewDto>.Success(alreadyActiveView);
        }

        if (request?.ExpectedEditVersion.HasValue == true && request.ExpectedEditVersion.Value != draft.EditVersion)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.Conflict(
                $"Concurrency conflict: Expected edit version {request.ExpectedEditVersion.Value} does not match current version {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var now = _timeProvider.GetUtcNow();
        draft.DraftStatus = "Draft";
        draft.ResumedAtUtc = now;
        draft.LastActivityAtUtc = now;
        draft.EditVersion++;
        draft.UpdatedAtUtc = now;

        try
        {
            await _dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return DraftOperationResult<UserProfileDraftViewDto>.Conflict(
                "Concurrency conflict: Draft was modified or resumed concurrently.",
                "CONCURRENCY_CONFLICT");
        }

        _logger.LogInformation("Successfully resumed draft {DraftId}. New version: {Version}",
            draft.Id, draft.EditVersion);

        var viewDto = await BuildDraftViewDtoAsync(profile, draft, cancellationToken);
        return DraftOperationResult<UserProfileDraftViewDto>.Success(viewDto);
    }

    public async Task<DraftOperationResult<DraftReadinessDto>> ValidateReadinessAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return DraftOperationResult<DraftReadinessDto>.BadRequest("User ID cannot be empty.");
        }

        var profile = await _dbContext.UserProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return DraftOperationResult<DraftReadinessDto>.NotFound("User profile not found.");
        }

        var draft = await EnsureDraftExistsAsync(profile, cancellationToken);

        var missingFields = new List<string>();
        var missingDocs = new List<string>();
        var validationErrors = new List<string>();

        if (draft.DraftStatus == "Frozen")
        {
            validationErrors.Add("Draft is frozen due to inactivity. It must be resumed before submission.");
        }

        // 1. Common Personal Identity Check (12 mandatory fields)
        if (string.IsNullOrWhiteSpace(draft.CommonIdentityPayload))
        {
            missingFields.AddRange([
                "FirstName",
                "FatherName",
                "GrandfatherName",
                "FamilyName",
                "IdentityType",
                "Nationality",
                "NationalId",
                "IssuingAuthority",
                "IssueDate",
                "ExpiryDate",
                "PlaceOfBirth",
                "DateOfBirth"
            ]);
        }
        else
        {
            try
            {
                using var doc = JsonDocument.Parse(draft.CommonIdentityPayload);
                var root = doc.RootElement;

                RequireJsonString(root, "firstName", "FirstName", missingFields);
                RequireJsonString(root, "fatherName", "FatherName", missingFields);
                RequireJsonString(root, "grandfatherName", "GrandfatherName", missingFields);
                RequireJsonString(root, "familyName", "FamilyName", missingFields);

                if (!TryGetJsonString(root, "identityType", out var identityTypeStr))
                {
                    missingFields.Add("IdentityType");
                }
                else if (!Enum.TryParse<IdentityDocumentType>(identityTypeStr, true, out var idType) ||
                         idType != IdentityDocumentType.NationalIdCard)
                {
                    validationErrors.Add("IdentityType must be 'NationalIdCard'.");
                }

                if (!TryGetJsonString(root, "nationality", out var nationalityStr))
                {
                    missingFields.Add("Nationality");
                }
                else if (!Enum.TryParse<NationalityCode>(nationalityStr, true, out var natCode) ||
                         natCode != NationalityCode.Yemeni)
                {
                    validationErrors.Add("Nationality must be 'Yemeni'.");
                }

                RequireJsonString(root, "nationalId", "NationalId", missingFields);
                RequireJsonString(root, "issuingAuthority", "IssuingAuthority", missingFields);
                RequireJsonDateOnly(root, "issueDate", "IssueDate", missingFields, validationErrors);
                RequireJsonDateOnly(root, "expiryDate", "ExpiryDate", missingFields, validationErrors);
                RequireJsonString(root, "placeOfBirth", "PlaceOfBirth", missingFields);
                RequireJsonDateOnly(root, "dateOfBirth", "DateOfBirth", missingFields, validationErrors);
            }
            catch
            {
                validationErrors.Add("Common identity data is malformed.");
            }
        }

        // 2. Specialized Payload Check for TransportCompany only (IndividualMerchant, CompanyMerchant, and TransportOffice use dedicated drafts)
        if (profile.AccountType == UserAccountType.TransportCompany)
        {
            if (string.IsNullOrWhiteSpace(draft.SpecializedPayload))
            {
                missingFields.Add("SpecializedData");
            }
        }

        // 3. Document Requirements
        var allNonSupersededDocs = await _dbContext.ProfileDocuments
            .Where(d => d.UserProfileId == profile.Id
                     && d.DocumentStatus != "Superseded"
                     && !ExcludedLicenseDocumentTypes.Contains(d.DocumentType))
            .ToListAsync(cancellationToken);

        var pendingPromotionDocs = allNonSupersededDocs
            .Where(d => d.DocumentStatus == "PendingPromotion")
            .ToList();

        foreach (var pendingDoc in pendingPromotionDocs)
        {
            validationErrors.Add($"Document '{pendingDoc.DocumentType}' is pending physical storage promotion recovery and cannot be submitted yet.");
        }

        var hasActiveUploadOps = await _dbContext.DocumentUploadOperations
            .AnyAsync(o =>
                o.UserProfileId == profile.Id &&
                !ExcludedLicenseDocumentTypes.Contains(o.DocumentType) &&
                o.Status != DocumentUploadStatus.Completed &&
                o.Status != DocumentUploadStatus.Compensated &&
                !o.IsPermanentFailure,
                cancellationToken);

        if (hasActiveUploadOps && pendingPromotionDocs.Count == 0)
        {
            validationErrors.Add("An incomplete document upload operation is still in progress or awaiting recovery.");
        }

        var activeDocs = allNonSupersededDocs
            .Where(d => d.DocumentStatus != "PendingPromotion")
            .ToList();

        var activeDocTypes = activeDocs.Select(d => d.DocumentType).ToHashSet(StringComparer.OrdinalIgnoreCase);

        // Check for unaddressed rejected documents
        var rejectedDoc = activeDocs.FirstOrDefault(d => d.DocumentStatus == "Rejected");
        if (rejectedDoc is not null)
        {
            validationErrors.Add($"Document '{rejectedDoc.DocumentType}' was rejected ({rejectedDoc.RejectionReason}) and must be replaced.");
        }

        var requiredDocs = GetRequiredDocumentTypes(profile);
        foreach (var reqDoc in requiredDocs)
        {
            if (!activeDocTypes.Contains(reqDoc))
            {
                missingDocs.Add(reqDoc);
            }
        }

        bool isReady = missingFields.Count == 0 && missingDocs.Count == 0 && validationErrors.Count == 0;

        var result = new DraftReadinessDto(
            isReady,
            draft.DraftStatus,
            draft.EditVersion,
            missingFields,
            missingDocs,
            validationErrors);

        return DraftOperationResult<DraftReadinessDto>.Success(result);
    }

    public async Task<DraftOperationResult<SubmitDraftResponse>> SubmitDraftAsync(
        Guid userId,
        SubmitDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty || request is null)
        {
            return DraftOperationResult<SubmitDraftResponse>.BadRequest("Invalid submission request.");
        }

        var profile = await _dbContext.UserProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return DraftOperationResult<SubmitDraftResponse>.NotFound("User profile not found.");
        }

        var draft = await EnsureDraftExistsAsync(profile, cancellationToken);

        if (ValidateDraftNotApproved<SubmitDraftResponse>(profile, draft) is { } approvedFailure)
        {
            return approvedFailure;
        }

        if (draft.DraftStatus == "Frozen")
        {
            return DraftOperationResult<SubmitDraftResponse>.Conflict(
                "Cannot submit a frozen draft. Please resume the draft first.",
                "DRAFT_FROZEN");
        }

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<SubmitDraftResponse>.Conflict(
                "An active verification request is already in progress.",
                "ALREADY_SUBMITTED");
        }

        if (draft.EditVersion != request.ExpectedEditVersion)
        {
            return DraftOperationResult<SubmitDraftResponse>.Conflict(
                $"Concurrency conflict: Expected edit version {request.ExpectedEditVersion} does not match current version {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var hasActiveRequest = await _dbContext.VerificationRequests
            .AnyAsync(r => r.UserProfileId == profile.Id && (r.RequestStatus == "Pending" || r.RequestStatus == "Submitted" || r.RequestStatus == "UnderReview"), cancellationToken);

        if (hasActiveRequest)
        {
            return DraftOperationResult<SubmitDraftResponse>.Conflict(
                "An active verification request is already under review for this user.",
                "ACTIVE_REQUEST_EXISTS");
        }

        // Explicit resubmission guard: block submission if any active document is still Rejected and not yet replaced.
        var rejectedDocs = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == profile.Id
                     && d.DocumentStatus == "Rejected"
                     && !ExcludedLicenseDocumentTypes.Contains(d.DocumentType))
            .Select(d => d.DocumentType)
            .ToListAsync(cancellationToken);

        if (rejectedDocs.Count > 0)
        {
            var docList = string.Join(", ", rejectedDocs);
            return DraftOperationResult<SubmitDraftResponse>.Conflict(
                $"Cannot submit draft: rejected document(s) [{docList}] must be replaced before resubmission.",
                "REJECTED_DOCUMENTS_NOT_REPLACED");
        }

        var readiness = await ValidateReadinessAsync(userId, cancellationToken);
        if (!readiness.Value!.IsReady)
        {
            return DraftOperationResult<SubmitDraftResponse>.BadRequest(
                "Draft is not ready for submission. Please resolve missing fields and documents first.",
                "DRAFT_NOT_READY");
        }

        var now = _timeProvider.GetUtcNow();

        var previousSubmissionsCount = await _dbContext.VerificationSnapshots
            .CountAsync(s => s.UserProfileId == profile.Id, cancellationToken);
        int submissionNumber = previousSubmissionsCount + 1;

        var activeDocs = await _dbContext.ProfileDocuments
            .Where(d => d.UserProfileId == profile.Id
                     && d.DocumentStatus != "Superseded"
                     && d.DocumentStatus != "PendingPromotion"
                     && !ExcludedLicenseDocumentTypes.Contains(d.DocumentType))
            .ToListAsync(cancellationToken);

        var phoneNumber = await _dbContext.RegistrationProcesses
            .AsNoTracking()
            .Where(p => p.IdentityUserId == userId)
            .OrderByDescending(p => p.UpdatedAtUtc)
            .Select(p => p.PhoneNumberE164)
            .FirstOrDefaultAsync(cancellationToken) ?? string.Empty;

        var snapshotPayloadDict = new Dictionary<string, object?>
        {
            ["submissionNumber"] = submissionNumber,
            ["accountType"] = profile.AccountType.ToString(),
            ["fullName"] = draft.FullName,
            ["commonIdentity"] = string.IsNullOrWhiteSpace(draft.CommonIdentityPayload) ? null : JsonSerializer.Deserialize<object>(draft.CommonIdentityPayload),
            ["specializedData"] = string.IsNullOrWhiteSpace(draft.SpecializedPayload) ? null : JsonSerializer.Deserialize<object>(draft.SpecializedPayload),
            ["documents"] = activeDocs.Select(d => new
            {
                d.Id,
                d.DocumentType,
                d.FileName,
                d.MimeType,
                d.FileSizeBytes,
                d.Sha256Hash,
                d.StoragePath,
                d.ExpiryDate
            })
        };

        var snapshotJson = JsonSerializer.Serialize(snapshotPayloadDict);
        var snapshotHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(snapshotJson))).ToLowerInvariant();
        var submissionLeaseOwner = $"submit-{Guid.NewGuid():N}";

        await using var transaction = await _dbContext.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var snapshot = new VerificationSnapshot
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                SubmissionNumber = submissionNumber,
                AccountType = profile.AccountType.ToString(),
                DraftSubjectType = DraftSubjectType.PersonalIdentity,
                SnapshotDataPayload = snapshotJson,
                SnapshotSha256 = snapshotHash,
                CapturedAtUtc = now
            };
            _dbContext.VerificationSnapshots.Add(snapshot);

            foreach (var doc in activeDocs)
            {
                var snapshotDoc = new VerificationSnapshotDocument
                {
                    Id = Guid.NewGuid(),
                    SnapshotId = snapshot.Id,
                    DocumentId = doc.Id,
                    DocumentType = doc.DocumentType,
                    FileName = doc.FileName,
                    MimeType = doc.MimeType,
                    FileSizeBytes = doc.FileSizeBytes,
                    StoragePath = doc.StoragePath,
                    Sha256Hash = doc.Sha256Hash,
                    ExpiryDate = doc.ExpiryDate,
                    CapturedAtUtc = now
                };
                _dbContext.VerificationSnapshotDocuments.Add(snapshotDoc);
            }

            var verificationRequest = new VerificationRequest
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                SnapshotId = snapshot.Id,
                SubmissionNumber = submissionNumber,
                DraftSubjectType = DraftSubjectType.PersonalIdentity,
                RequestStatus = "Submitted",
                SubmittedAtUtc = now,
                IngestionStatus = _caseIngestionService is not null ? CaseIngestionStatus.InProgress : CaseIngestionStatus.NotAttempted,
                IngestionLeaseOwner = _caseIngestionService is not null ? submissionLeaseOwner : null,
                IngestionLeaseExpiresAtUtc = _caseIngestionService is not null ? now + TimeSpan.FromMinutes(2) : null,
                ConcurrencyVersion = 1,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };
            _dbContext.VerificationRequests.Add(verificationRequest);

            draft.DraftStatus = "Submitted";
            draft.EditVersion++;
            draft.LastActivityAtUtc = now;
            draft.UpdatedAtUtc = now;

            await _dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            _logger.LogInformation("Successfully submitted draft {DraftId} for user {UserId}. Snapshot: {SnapshotId}, Request: {RequestId}",
                draft.Id, userId, snapshot.Id, verificationRequest.Id);

            string? ingestionStatusText = null;
            Guid? ingestedCaseId = null;

            if (_caseIngestionService is not null)
            {
                try
                {
                    var ingestionRes = await _caseIngestionService.IngestCaseAsync(new VerificationCaseIngestionRequest(
                        verificationRequest.Id,
                        userId,
                        profile.Id,
                        snapshot.Id,
                        profile.AccountType.ToString(),
                        submissionNumber,
                        draft.FullName,
                        phoneNumber,
                        now,
                        DraftSubjectType.PersonalIdentity), cancellationToken);

                    var postNow = _timeProvider.GetUtcNow();
                    verificationRequest.IngestionAttemptCount++;
                    verificationRequest.LastIngestionAttemptAtUtc = postNow;
                    verificationRequest.IngestionLeaseOwner = null;
                    verificationRequest.IngestionLeaseExpiresAtUtc = null;
                    verificationRequest.UpdatedAtUtc = postNow;
                    verificationRequest.ConcurrencyVersion++;

                    if (ingestionRes.Succeeded && ingestionRes.VerificationCaseId.HasValue)
                    {
                        verificationRequest.IngestionStatus = CaseIngestionStatus.Delivered;
                        verificationRequest.IngestionCaseId = ingestionRes.VerificationCaseId.Value;
                        verificationRequest.IngestionDeliveredAtUtc = postNow;
                        verificationRequest.LastIngestionError = null;
                        verificationRequest.NextIngestionRetryAtUtc = null;
                        ingestedCaseId = ingestionRes.VerificationCaseId.Value;
                    }
                    else
                    {
                        var err = ingestionRes.ErrorMessage ?? "Unknown case ingestion failure.";
                        verificationRequest.IngestionStatus = CaseIngestionStatus.RetryPending;
                        verificationRequest.LastIngestionError = err.Length <= 1900 ? err : err[..1900];
                        verificationRequest.NextIngestionRetryAtUtc = postNow + TimeSpan.FromSeconds(30);
                    }

                    await _dbContext.SaveChangesAsync(CancellationToken.None);
                }
                catch (Exception ex) when (!cancellationToken.IsCancellationRequested || ex is TimeoutException)
                {
                    _logger.LogWarning(ex, "Case ingestion call failed for request {RequestId}; scheduling durable retry under AD-030.", verificationRequest.Id);
                    try
                    {
                        var failNow = _timeProvider.GetUtcNow();
                        verificationRequest.IngestionAttemptCount++;
                        verificationRequest.LastIngestionAttemptAtUtc = failNow;
                        verificationRequest.IngestionStatus = CaseIngestionStatus.RetryPending;
                        verificationRequest.LastIngestionError = ex.Message.Length <= 1900 ? ex.Message : ex.Message[..1900];
                        verificationRequest.NextIngestionRetryAtUtc = failNow + TimeSpan.FromSeconds(30);
                        verificationRequest.IngestionLeaseOwner = null;
                        verificationRequest.IngestionLeaseExpiresAtUtc = null;
                        verificationRequest.UpdatedAtUtc = failNow;
                        verificationRequest.ConcurrencyVersion++;
                        await _dbContext.SaveChangesAsync(CancellationToken.None);
                    }
                    catch (Exception saveEx)
                    {
                        _logger.LogError(saveEx, "Failed to update RetryPending ingestion tracking for request {RequestId}; lease expiration will recover.", verificationRequest.Id);
                    }
                }

                ingestionStatusText = verificationRequest.IngestionStatus.ToString();
            }

            return DraftOperationResult<SubmitDraftResponse>.Success(new SubmitDraftResponse(
                snapshot.Id,
                verificationRequest.Id,
                submissionNumber,
                "Submitted",
                now,
                ingestionStatusText,
                ingestedCaseId));
        }
        catch (DbUpdateConcurrencyException)
        {
            await transaction.RollbackAsync(CancellationToken.None);
            return DraftOperationResult<SubmitDraftResponse>.Conflict(
                "Concurrency conflict: Draft was modified or submitted concurrently.",
                "CONCURRENCY_CONFLICT");
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync(CancellationToken.None);
            _logger.LogError(ex, "Transaction rollback during draft submission for user {UserId}", userId);
            return DraftOperationResult<SubmitDraftResponse>.InternalError("Failed to submit verification request.");
        }
    }

    public async Task<DraftOperationResult<DraftDocumentViewDto>> UploadDraftDocumentAsync(
        Guid userId,
        string documentType,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty || string.IsNullOrWhiteSpace(documentType) || contentStream is null)
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest("Invalid upload parameters.");
        }

        if (IsDriverLicenseDocumentType(documentType))
        {
            return DraftOperationResult<DraftDocumentViewDto>.BadRequest(
                $"Document type '{documentType.Trim()}' is managed by the driver license workflow and cannot be uploaded via profile identity routes.",
                "DRIVER_LICENSE_DOCUMENT_EXCLUDED");
        }

        var profile = await _dbContext.UserProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return DraftOperationResult<DraftDocumentViewDto>.NotFound("User profile not found.");
        }

        var draft = await EnsureDraftExistsAsync(profile, cancellationToken);

        if (ValidateDraftNotApproved<DraftDocumentViewDto>(profile, draft) is { } approvedFailure)
        {
            return approvedFailure;
        }

        ReopenApprovedDraftIfAllowed(profile, draft);

        if (draft.DraftStatus == "Frozen")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict("Draft is frozen. Please resume first.", "DRAFT_FROZEN");
        }

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict("Draft is locked under review.", "DRAFT_LOCKED");
        }

        if (draft.EditVersion != expectedEditVersion)
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                $"Concurrency conflict: Expected version {expectedEditVersion} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var existingActiveDoc = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id && d.DocumentType == documentType && d.DocumentStatus != "Superseded", cancellationToken);

        if (existingActiveDoc is not null)
        {
            if (existingActiveDoc.DocumentStatus == "PendingPromotion")
            {
                return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                    $"A document upload of type '{documentType}' is already committed and pending storage promotion recovery.",
                    "DOCUMENT_UPLOAD_PENDING_RECOVERY");
            }

            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                $"An active document of type '{documentType}' already exists. Use replacement (PUT) instead.",
                "DOCUMENT_ALREADY_EXISTS");
        }

        var coordinatorResult = await _uploadCoordinator.ExecuteUploadAsync(
            profile,
            draft,
            operationKind: "DraftUpload",
            documentType: documentType,
            originalFileName: originalFileName,
            declaredContentType: declaredContentType,
            contentStream: contentStream,
            expectedEditVersion: expectedEditVersion,
            replacedDoc: null,
            cancellationToken: cancellationToken);

        if (!coordinatorResult.Succeeded)
        {
            return new DraftOperationResult<DraftDocumentViewDto>
            {
                Succeeded = false,
                StatusCode = coordinatorResult.StatusCode,
                ErrorCode = coordinatorResult.ErrorCode,
                ErrorMessage = coordinatorResult.ErrorMessage
            };
        }

        return DraftOperationResult<DraftDocumentViewDto>.Success(
            ToDraftDocumentView(coordinatorResult.Value.Document),
            coordinatorResult.StatusCode);
    }

    public async Task<DraftOperationResult<DraftDocumentViewDto>> ReplaceDraftDocumentAsync(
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

        var profile = await _dbContext.UserProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return DraftOperationResult<DraftDocumentViewDto>.NotFound("User profile not found.");
        }

        var draft = await EnsureDraftExistsAsync(profile, cancellationToken);

        if (ValidateDraftNotApproved<DraftDocumentViewDto>(profile, draft) is { } approvedFailure)
        {
            return approvedFailure;
        }

        ReopenApprovedDraftIfAllowed(profile, draft);

        if (draft.DraftStatus == "Frozen")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict("Draft is frozen. Please resume first.", "DRAFT_FROZEN");
        }

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict("Draft is locked under review.", "DRAFT_LOCKED");
        }

        if (draft.EditVersion != expectedEditVersion)
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                $"Concurrency conflict: Expected version {expectedEditVersion} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var existingDoc = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserProfileId == profile.Id && d.DocumentStatus != "Superseded", cancellationToken);

        if (existingDoc is null || IsDriverLicenseDocumentType(existingDoc.DocumentType))
        {
            return DraftOperationResult<DraftDocumentViewDto>.NotFound("Active document to replace was not found.");
        }

        if (existingDoc.DocumentStatus == "PendingPromotion")
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                "Document upload is currently pending storage promotion recovery.",
                "UPLOAD_IN_PROGRESS");
        }

        var hasActiveReplacement = await _dbContext.DocumentUploadOperations
            .AnyAsync(o =>
                o.UserProfileId == profile.Id &&
                o.DocumentType == existingDoc.DocumentType &&
                o.Status != DocumentUploadStatus.Completed &&
                o.Status != DocumentUploadStatus.Compensated &&
                !o.IsPermanentFailure &&
                !o.IsExhausted,
                cancellationToken);

        if (hasActiveReplacement)
        {
            return DraftOperationResult<DraftDocumentViewDto>.Conflict(
                "An upload operation for this document type is still awaiting recovery.",
                "UPLOAD_IN_PROGRESS");
        }

        var coordinatorResult = await _uploadCoordinator.ExecuteUploadAsync(
            profile,
            draft,
            operationKind: "DraftReplace",
            documentType: existingDoc.DocumentType,
            originalFileName: originalFileName,
            declaredContentType: declaredContentType,
            contentStream: contentStream,
            expectedEditVersion: expectedEditVersion,
            replacedDoc: existingDoc,
            cancellationToken: cancellationToken);

        if (!coordinatorResult.Succeeded)
        {
            return new DraftOperationResult<DraftDocumentViewDto>
            {
                Succeeded = false,
                StatusCode = coordinatorResult.StatusCode,
                ErrorCode = coordinatorResult.ErrorCode,
                ErrorMessage = coordinatorResult.ErrorMessage
            };
        }

        return DraftOperationResult<DraftDocumentViewDto>.Success(ToDraftDocumentView(coordinatorResult.Value.Document));
    }

    public async Task<DraftOperationResult<bool>> DeleteDraftDocumentAsync(
        Guid userId,
        Guid documentId,
        int expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty || documentId == Guid.Empty)
        {
            return DraftOperationResult<bool>.BadRequest("Invalid deletion parameters.");
        }

        var profile = await _dbContext.UserProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            return DraftOperationResult<bool>.NotFound("User profile not found.");
        }

        var draft = await EnsureDraftExistsAsync(profile, cancellationToken);

        if (ValidateDraftNotApproved<bool>(profile, draft) is { } approvedFailure)
        {
            return approvedFailure;
        }

        ReopenApprovedDraftIfAllowed(profile, draft);

        if (draft.DraftStatus == "Frozen")
        {
            return DraftOperationResult<bool>.Conflict("Draft is frozen. Please resume first.", "DRAFT_FROZEN");
        }

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return DraftOperationResult<bool>.Conflict("Draft is locked under review.", "DRAFT_LOCKED");
        }

        if (draft.EditVersion != expectedEditVersion)
        {
            return DraftOperationResult<bool>.Conflict(
                $"Concurrency conflict: Expected version {expectedEditVersion} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var existingDoc = await _dbContext.ProfileDocuments
            .FirstOrDefaultAsync(d => d.Id == documentId && d.UserProfileId == profile.Id && d.DocumentStatus != "Superseded", cancellationToken);

        if (existingDoc is null || IsDriverLicenseDocumentType(existingDoc.DocumentType))
        {
            return DraftOperationResult<bool>.NotFound("Document not found in active draft.");
        }

        if (existingDoc.DocumentStatus == "PendingPromotion")
        {
            return DraftOperationResult<bool>.Conflict(
                "Document upload is currently pending storage promotion recovery.",
                "UPLOAD_IN_PROGRESS");
        }

        bool hasHistoricalReferences = await _referenceGuard.HasHistoricalReferencesAsync(existingDoc.StoragePath, cancellationToken);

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
                _logger.LogWarning(ex, "Failed to delete physical file {Path} after document deletion", existingDoc.StoragePath);
            }
        }

        return DraftOperationResult<bool>.Success(true);
    }

    public async Task<DocumentDownloadResult> GetDraftDocumentStreamAsync(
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
            .Include(d => d.UserProfile)
            .FirstOrDefaultAsync(d => d.Id == documentId, cancellationToken);

        if (document is null || document.DocumentStatus == "PendingPromotion" || IsDriverLicenseDocumentType(document.DocumentType))
        {
            return DocumentDownloadResult.Failed("NOT_FOUND", "Document not found.");
        }

        var callerUserIdString = caller.FindFirst("sub")?.Value
            ?? caller.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        var isOwner = Guid.TryParse(callerUserIdString, out var callerUserId)
            && document.UserProfile?.UserId == callerUserId;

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

    public async Task<DocumentDownloadResult> GetHistoricalSnapshotDocumentStreamAsync(
        Guid snapshotId,
        Guid snapshotDocumentId,
        ClaimsPrincipal adminCaller,
        CancellationToken cancellationToken = default)
    {
        if (snapshotId == Guid.Empty || snapshotDocumentId == Guid.Empty)
        {
            return DocumentDownloadResult.Failed("INVALID_REQUEST", "Snapshot ID or document ID is invalid.");
        }

        var isReviewerOrAdmin = adminCaller.IsInRole("Admin")
            || adminCaller.IsInRole("VerificationReviewer")
            || adminCaller.IsInRole("SuperAdmin")
            || adminCaller.HasClaim("role", "Admin")
            || adminCaller.HasClaim("role", "VerificationReviewer")
            || adminCaller.HasClaim("role", "SuperAdmin");

        if (!isReviewerOrAdmin)
        {
            return DocumentDownloadResult.Failed("FORBIDDEN", "Admin or VerificationReviewer role is required.");
        }

        var snapshotDoc = await _dbContext.VerificationSnapshotDocuments
            .FirstOrDefaultAsync(d => d.SnapshotId == snapshotId && (d.Id == snapshotDocumentId || d.DocumentId == snapshotDocumentId), cancellationToken);

        if (snapshotDoc is null)
        {
            return DocumentDownloadResult.Failed("NOT_FOUND", "Snapshot document not found.");
        }

        if (!await _storageEngine.FileExistsAsync(snapshotDoc.StoragePath, cancellationToken))
        {
            return DocumentDownloadResult.Failed("FILE_MISSING", "Physical snapshot document file is missing on storage.");
        }

        var stream = await _storageEngine.OpenReadStreamAsync(snapshotDoc.StoragePath, cancellationToken);
        return DocumentDownloadResult.Success(
            stream,
            snapshotDoc.FileName,
            snapshotDoc.MimeType,
            snapshotDoc.FileSizeBytes,
            snapshotDoc.Sha256Hash);
    }

    private async Task<UserProfileDraft> EnsureDraftExistsAsync(
        UserProfile profile,
        CancellationToken cancellationToken)
    {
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
                DraftStatus = "Draft",
                EditVersion = 1,
                LastActivityAtUtc = now,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };
            _dbContext.UserProfileDrafts.Add(draft);
            try
            {
                await _dbContext.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException)
            {
                _dbContext.Entry(draft).State = EntityState.Detached;
                var existingDraft = await _dbContext.UserProfileDrafts
                    .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);
                if (existingDraft is null)
                {
                    throw;
                }

                draft = existingDraft;
            }
        }

        return draft;
    }

    private async Task<UserProfileDraftViewDto> BuildDraftViewDtoAsync(
        UserProfile profile,
        UserProfileDraft draft,
        CancellationToken cancellationToken)
    {
        var activeDocs = await _dbContext.ProfileDocuments
            .Where(d => d.UserProfileId == profile.Id
                     && d.DocumentStatus != "Superseded"
                     && d.DocumentStatus != "PendingPromotion"
                     && !ExcludedLicenseDocumentTypes.Contains(d.DocumentType))
            .OrderBy(d => d.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var docDtos = activeDocs.Select(ToDraftDocumentView).ToList();

        var pendingOps = await PendingUploadOperationsReader.GetForSectionAsync(
            _dbContext,
            profile.Id,
            ExcludedLicenseDocumentTypes,
            licenseOnly: false,
            cancellationToken);

        var rejectionInfo = await _dbContext.VerificationRequests
            .Where(r => r.UserProfileId == profile.Id
                     && r.DraftSubjectType == DraftSubjectType.PersonalIdentity
                     && r.RequestStatus == "Rejected")
            .OrderByDescending(r => r.DecidedAtUtc ?? r.UpdatedAtUtc)
            .Select(r => new DraftRejectionInfoDto(
                r.DecidedAtUtc ?? r.UpdatedAtUtc,
                r.RejectionReasonSummary,
                r.SubmissionNumber))
            .FirstOrDefaultAsync(cancellationToken);

        object? commonIdentity = null;
        if (!string.IsNullOrWhiteSpace(draft.CommonIdentityPayload))
        {
            try { commonIdentity = JsonSerializer.Deserialize<object>(draft.CommonIdentityPayload); } catch { }
        }

        object? specializedData = null;
        if (!string.IsNullOrWhiteSpace(draft.SpecializedPayload))
        {
            try { specializedData = JsonSerializer.Deserialize<object>(draft.SpecializedPayload); } catch { }
        }

        return new UserProfileDraftViewDto(
            draft.Id,
            draft.DraftStatus,
            profile.AccountType.ToString(),
            draft.FullName,
            draft.EditVersion,
            draft.LastActivityAtUtc,
            draft.FrozenAtUtc,
            draft.ResumedAtUtc,
            commonIdentity,
            specializedData,
            rejectionInfo,
            docDtos,
            pendingOps);
    }

    private static DraftOperationResult<T>? ValidateDraftNotApproved<T>(
        UserProfile profile,
        UserProfileDraft draft)
    {
        if (profile.AccountType == UserAccountType.Driver &&
            (string.Equals(draft.DraftStatus, "Approved", StringComparison.Ordinal) ||
             profile.IsIdentityApproved))
        {
            return DraftOperationResult<T>.Conflict(
                "Approved driver identity draft cannot be modified or reopened.",
                "DRAFT_APPROVED");
        }

        return null;
    }

    /// <summary>
    /// AD-013: Non-Driver accounts (Customer, IndividualMerchant, etc.) whose draft reached
    /// "Approved" state are allowed to start a new review round. When they begin editing again
    /// we reopen the draft back to "Draft" so the standard Frozen / Submitted guards work normally
    /// and so that SubmitDraftAsync can transition to "Submitted" for the new round.
    /// This must be called immediately after <see cref="ValidateDraftNotApproved{T}"/> passes.
    /// </summary>
    private static void ReopenApprovedDraftIfAllowed(UserProfile profile, UserProfileDraft draft)
    {
        if (profile.AccountType != UserAccountType.Driver &&
            string.Equals(draft.DraftStatus, "Approved", StringComparison.Ordinal))
        {
            draft.DraftStatus = "Draft";
        }
    }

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
            doc.CreatedAtUtc);

    private static IReadOnlyList<string> GetRequiredDocumentTypes(UserProfile profile)
    {
        return ["PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie"];
    }

    private static Dictionary<string, object?> ParseExistingIdentityDictionary(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
            return new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);

        try
        {
            return JsonSerializer.Deserialize<Dictionary<string, object?>>(json)
                   ?? new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
        }
        catch
        {
            return new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
        }
    }

    private static void SetOrKeep(Dictionary<string, object?> dict, string key, string? value)
    {
        if (value is not null)
        {
            dict[key] = value;
        }
    }

    private static string? GetStringValue(Dictionary<string, object?> dict, string key)
    {
        if (!dict.TryGetValue(key, out var raw) || raw is null)
            return null;

        if (raw is JsonElement je)
            return je.ValueKind == JsonValueKind.String ? je.GetString() : je.ToString();

        return raw.ToString();
    }

    private static bool TryGetJsonString(JsonElement root, string propertyName, out string? value)
    {
        value = null;
        if (!root.TryGetProperty(propertyName, out var prop) || prop.ValueKind != JsonValueKind.String)
            return false;

        value = prop.GetString();
        return !string.IsNullOrWhiteSpace(value);
    }

    private static void RequireJsonString(JsonElement root, string jsonName, string fieldName, List<string> missingFields)
    {
        if (!TryGetJsonString(root, jsonName, out _))
        {
            missingFields.Add(fieldName);
        }
    }

    private static void RequireJsonDateOnly(
        JsonElement root,
        string jsonName,
        string fieldName,
        List<string> missingFields,
        List<string> validationErrors)
    {
        if (!TryGetJsonString(root, jsonName, out var raw))
        {
            missingFields.Add(fieldName);
            return;
        }

        if (!DateOnly.TryParseExact(raw, "yyyy-MM-dd", out _))
        {
            validationErrors.Add($"{fieldName} must be a valid Gregorian date (yyyy-MM-dd).");
        }
    }
}

