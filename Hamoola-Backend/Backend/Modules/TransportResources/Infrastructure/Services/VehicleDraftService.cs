using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.TransportResources.Application.DTOs;
using Hamoola.TransportResources.Application.Interfaces;
using Hamoola.TransportResources.Application.Options;
using Hamoola.TransportResources.Domain.Entities;
using Hamoola.TransportResources.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Hamoola.TransportResources.Infrastructure.Services;

public sealed class VehicleDraftService : IVehicleDraftService
{
    private static readonly string[] ImageOnlyDocumentTypes =
    [
        "VehicleFrontImage",
        "VehicleBackImage",
        "VehicleSideImage",
        "VehiclePlateImage"
    ];

    private static readonly string[] AllRequiredDocumentTypes =
    [
        "VehicleFrontImage",
        "VehicleBackImage",
        "VehicleSideImage",
        "VehiclePlateImage",
        "RegistrationCardFront",
        "RegistrationCardBack",
        "OwnershipProofDocument"
    ];

    private static readonly string[] ImageExtensions = [".jpg", ".jpeg", ".png"];
    private static readonly string[] DocumentExtensions = [".jpg", ".jpeg", ".png", ".pdf"];

    private readonly TransportResourcesDbContext _dbContext;
    private readonly IPhysicalStorageEngine _storageEngine;
    private readonly VehicleValidationOptions _validationOptions;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<VehicleDraftService> _logger;
    private readonly IVerificationCaseIngestionService? _caseIngestionService;

    public VehicleDraftService(
        TransportResourcesDbContext dbContext,
        IPhysicalStorageEngine storageEngine,
        IOptions<VehicleValidationOptions> validationOptions,
        TimeProvider timeProvider,
        ILogger<VehicleDraftService> logger,
        IVerificationCaseIngestionService? caseIngestionService = null)
    {
        _dbContext = dbContext;
        _storageEngine = storageEngine;
        _validationOptions = validationOptions.Value;
        _timeProvider = timeProvider;
        _logger = logger;
        _caseIngestionService = caseIngestionService;
    }

    public async Task<VehicleOperationResult<DriverVehiclesOverviewDto>> GetDriverVehiclesAsync(
        Guid userProfileId,
        CancellationToken cancellationToken = default)
    {
        var vehicles = await _dbContext.Vehicles
            .AsNoTracking()
            .Where(v => v.OwnerUserProfileId == userProfileId)
            .OrderByDescending(v => v.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var combinations = await _dbContext.VehicleCombinations
            .AsNoTracking()
            .Where(c => c.OwnerUserProfileId == userProfileId)
            .OrderByDescending(c => c.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return VehicleOperationResult<DriverVehiclesOverviewDto>.Success(new DriverVehiclesOverviewDto(vehicles, combinations));
    }

    public async Task<VehicleOperationResult<IReadOnlyList<VehicleDraftViewDto>>> GetDriverDraftsAsync(
        Guid userProfileId,
        CancellationToken cancellationToken = default)
    {
        var drafts = await _dbContext.VehicleDrafts
            .AsNoTracking()
            .Where(d => d.OwnerUserProfileId == userProfileId)
            .OrderByDescending(d => d.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var draftIds = drafts.Select(d => d.Id).ToList();
        var docs = await _dbContext.VehicleDocuments
            .AsNoTracking()
            .Where(d => draftIds.Contains(d.VehicleDraftId) && d.DocumentStatus != "Superseded")
            .ToListAsync(cancellationToken);

        var result = drafts.Select(d => MapDraftView(d, docs.Where(doc => doc.VehicleDraftId == d.Id).ToList())).ToList();
        return VehicleOperationResult<IReadOnlyList<VehicleDraftViewDto>>.Success(result);
    }

    public async Task<VehicleOperationResult<VehicleDraftViewDto>> CreateDraftAsync(
        Guid userId,
        Guid userProfileId,
        CreateVehicleDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.DraftSubjectType is not (DraftSubjectType.VehicleIntegrated or DraftSubjectType.VehicleTractor or DraftSubjectType.VehicleTrailer))
        {
            return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                "DraftSubjectType must be VehicleIntegrated, VehicleTractor, or VehicleTrailer.");
        }

        var now = _timeProvider.GetUtcNow();
        Guid? combinationId = request.TargetCombinationId;

        // If partial replacement on an existing combination, create a new pending combination C_new
        // linking the replacement part with the existing non-replaced official part (Q5)
        if (request.DraftSubjectType is DraftSubjectType.VehicleTractor or DraftSubjectType.VehicleTrailer)
        {
            if (request.TargetCombinationId.HasValue && request.TargetVehicleId.HasValue)
            {
                var existingCombo = await _dbContext.VehicleCombinations
                    .AsNoTracking()
                    .FirstOrDefaultAsync(c => c.Id == request.TargetCombinationId.Value && c.OwnerUserProfileId == userProfileId, cancellationToken);

                if (existingCombo is null)
                {
                    return VehicleOperationResult<VehicleDraftViewDto>.NotFound("Target VehicleCombination not found.");
                }

                var pendingCombo = new VehicleCombination
                {
                    Id = Guid.NewGuid(),
                    OwnerUserProfileId = userProfileId,
                    TractorVehicleId = existingCombo.TractorVehicleId,
                    TrailerVehicleId = existingCombo.TrailerVehicleId,
                    CompatibilityStatus = VehicleCombinationCompatibilityStatus.PendingReview,
                    IsActive = false,
                    ReplacedCombinationId = existingCombo.Id,
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now
                };
                _dbContext.VehicleCombinations.Add(pendingCombo);
                combinationId = pendingCombo.Id;
            }
            else if (!combinationId.HasValue)
            {
                var newCombo = new VehicleCombination
                {
                    Id = Guid.NewGuid(),
                    OwnerUserProfileId = userProfileId,
                    TractorVehicleId = Guid.Empty,
                    TrailerVehicleId = Guid.Empty,
                    CompatibilityStatus = VehicleCombinationCompatibilityStatus.PendingReview,
                    IsActive = false,
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now
                };
                _dbContext.VehicleCombinations.Add(newCombo);
                combinationId = newCombo.Id;
            }
        }

        var draft = new VehicleDraft
        {
            Id = Guid.NewGuid(),
            OwnerUserProfileId = userProfileId,
            OwnerUserId = userId,
            DraftSubjectType = request.DraftSubjectType,
            TargetVehicleId = request.TargetVehicleId,
            TargetCombinationId = combinationId,
            DraftStatus = "Draft",
            EditVersion = 1,
            LastActivityAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            ConcurrencyVersion = 1
        };

        _dbContext.VehicleDrafts.Add(draft);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return VehicleOperationResult<VehicleDraftViewDto>.Success(MapDraftView(draft, []), 201);
    }

    public async Task<VehicleOperationResult<VehicleDraftViewDto>> SaveDraftAsync(
        Guid userProfileId,
        Guid draftId,
        UpdateVehicleDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        var draft = await _dbContext.VehicleDrafts
            .FirstOrDefaultAsync(d => d.Id == draftId && d.OwnerUserProfileId == userProfileId, cancellationToken);

        if (draft is null)
        {
            return VehicleOperationResult<VehicleDraftViewDto>.NotFound("VehicleDraft not found.");
        }

        if (draft.DraftStatus == "Submitted")
        {
            return VehicleOperationResult<VehicleDraftViewDto>.Conflict("VehicleDraft is locked while under review.", "DRAFT_LOCKED");
        }

        if (draft.EditVersion != request.ExpectedEditVersion)
        {
            return VehicleOperationResult<VehicleDraftViewDto>.Conflict(
                $"Expected EditVersion {request.ExpectedEditVersion} does not match {draft.EditVersion}.");
        }

        var existing = string.IsNullOrWhiteSpace(draft.PayloadJson)
            ? new VehicleDraftPayload()
            : JsonSerializer.Deserialize<VehicleDraftPayload>(draft.PayloadJson) ?? new VehicleDraftPayload();

        var updated = existing with
        {
            VehicleType = request.VehicleType ?? existing.VehicleType,
            Make = request.Make is not null ? request.Make.Trim() : existing.Make,
            Model = request.Model is not null ? request.Model.Trim() : existing.Model,
            ManufactureYear = request.ManufactureYear ?? existing.ManufactureYear,
            PlateNumber = request.PlateNumber is not null ? request.PlateNumber.Trim() : existing.PlateNumber,
            ChassisNumber = request.ChassisNumber is not null ? request.ChassisNumber.Trim() : existing.ChassisNumber,
            Color = request.Color is not null ? request.Color.Trim() : existing.Color,
            TrailerType = request.TrailerType ?? existing.TrailerType,
            BodyType = request.BodyType ?? existing.BodyType,
            MaxPayload = request.MaxPayload ?? existing.MaxPayload,
            PayloadUnit = request.PayloadUnit ?? existing.PayloadUnit,
            VolumeCapacityCubicMeters = request.VolumeCapacityCubicMeters ?? existing.VolumeCapacityCubicMeters,
            RegistrationCardNumber = request.RegistrationCardNumber is not null ? request.RegistrationCardNumber.Trim() : existing.RegistrationCardNumber,
            RegistrationIssuingAuthority = request.RegistrationIssuingAuthority is not null ? request.RegistrationIssuingAuthority.Trim() : existing.RegistrationIssuingAuthority,
            RegistrationIssueDate = request.RegistrationIssueDate ?? existing.RegistrationIssueDate,
            RegistrationExpiryDate = request.RegistrationExpiryDate ?? existing.RegistrationExpiryDate,
            OwnershipProofType = request.OwnershipProofType ?? existing.OwnershipProofType
        };

        var boundsErrors = ValidateNumericBounds(updated);
        if (boundsErrors.Count > 0)
        {
            return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(string.Join(" ", boundsErrors), "VEHICLE_VALIDATION_BOUNDS");
        }

        var now = _timeProvider.GetUtcNow();
        draft.PayloadJson = JsonSerializer.Serialize(updated);
        if (draft.DraftStatus == "Approved")
        {
            draft.DraftStatus = "Draft";
        }
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;
        draft.ConcurrencyVersion++;

        await _dbContext.SaveChangesAsync(cancellationToken);

        var docs = await _dbContext.VehicleDocuments
            .AsNoTracking()
            .Where(d => d.VehicleDraftId == draft.Id && d.DocumentStatus != "Superseded")
            .ToListAsync(cancellationToken);

        return VehicleOperationResult<VehicleDraftViewDto>.Success(MapDraftView(draft, docs));
    }

    public async Task<VehicleOperationResult<VehicleDocumentDto>> UploadDocumentAsync(
        Guid userProfileId,
        Guid draftId,
        string documentType,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int? expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        if (!AllRequiredDocumentTypes.Contains(documentType, StringComparer.OrdinalIgnoreCase))
        {
            return VehicleOperationResult<VehicleDocumentDto>.BadRequest($"Unsupported vehicle document type '{documentType}'.");
        }

        var canonicalDocType = AllRequiredDocumentTypes.First(d => string.Equals(d, documentType, StringComparison.OrdinalIgnoreCase));

        var draft = await _dbContext.VehicleDrafts
            .FirstOrDefaultAsync(d => d.Id == draftId && d.OwnerUserProfileId == userProfileId, cancellationToken);

        if (draft is null)
        {
            return VehicleOperationResult<VehicleDocumentDto>.NotFound("VehicleDraft not found.");
        }

        if (draft.DraftStatus == "Submitted")
        {
            return VehicleOperationResult<VehicleDocumentDto>.Conflict("VehicleDraft is locked while under review.", "DRAFT_LOCKED");
        }

        if (expectedEditVersion.HasValue && draft.EditVersion != expectedEditVersion.Value)
        {
            return VehicleOperationResult<VehicleDocumentDto>.Conflict(
                $"Expected EditVersion {expectedEditVersion.Value} does not match {draft.EditVersion}.");
        }

        var allowedExtensions = ImageOnlyDocumentTypes.Contains(canonicalDocType, StringComparer.OrdinalIgnoreCase)
            ? ImageExtensions
            : DocumentExtensions;

        TempFileResult tempResult;
        try
        {
            tempResult = await _storageEngine.SaveTempFileAsync(
                contentStream, originalFileName, declaredContentType, allowedExtensions, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            return VehicleOperationResult<VehicleDocumentDto>.BadRequest($"File validation failed: {ex.Message}");
        }

        var now = _timeProvider.GetUtcNow();
        var docId = Guid.NewGuid();
        var permPath = $"driver/vehicles/{now:yyyy}/{now:MM}/{docId:N}{tempResult.VerifiedExtension}";
        await _storageEngine.PromoteTempFileAsync(tempResult.TempRelativePath, permPath, tempResult.Sha256Hash, cancellationToken);

        var existingActive = await _dbContext.VehicleDocuments
            .FirstOrDefaultAsync(d => d.VehicleDraftId == draft.Id && d.DocumentType == canonicalDocType && d.DocumentStatus != "Superseded", cancellationToken);

        if (existingActive is not null)
        {
            existingActive.DocumentStatus = "Superseded";
            existingActive.ReplacedByDocumentId = docId;
            existingActive.UpdatedAtUtc = now;
        }

        var newDoc = new VehicleDocument
        {
            Id = docId,
            VehicleDraftId = draft.Id,
            OwnerUserProfileId = userProfileId,
            DocumentType = canonicalDocType,
            FileName = Path.GetFileName(originalFileName),
            MimeType = tempResult.VerifiedMimeType,
            FileSizeBytes = tempResult.FileSizeBytes,
            StoragePath = permPath,
            Sha256Hash = tempResult.Sha256Hash,
            DocumentStatus = "Uploaded",
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        _dbContext.VehicleDocuments.Add(newDoc);
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;
        draft.ConcurrencyVersion++;

        await _dbContext.SaveChangesAsync(cancellationToken);

        return VehicleOperationResult<VehicleDocumentDto>.Success(new VehicleDocumentDto(
            newDoc.Id,
            newDoc.DocumentType,
            newDoc.FileName,
            newDoc.MimeType,
            newDoc.FileSizeBytes,
            newDoc.DocumentStatus,
            newDoc.RejectionReason,
            newDoc.UpdatedAtUtc), 201);
    }

    public async Task<VehicleOperationResult<VehicleReadinessDto>> GetReadinessAsync(
        Guid userProfileId,
        Guid draftId,
        CancellationToken cancellationToken = default)
    {
        var draft = await _dbContext.VehicleDrafts
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == draftId && d.OwnerUserProfileId == userProfileId, cancellationToken);

        if (draft is null)
        {
            return VehicleOperationResult<VehicleReadinessDto>.NotFound("VehicleDraft not found.");
        }

        var readiness = await EvaluateReadinessAsync(draft, cancellationToken);
        return VehicleOperationResult<VehicleReadinessDto>.Success(readiness);
    }

    public async Task<VehicleOperationResult<SubmitVehicleDraftResponse>> SubmitDraftAsync(
        Guid userProfileId,
        Guid draftId,
        SubmitVehicleDraftRequest request,
        CancellationToken cancellationToken = default)
    {
        var draft = await _dbContext.VehicleDrafts
            .FirstOrDefaultAsync(d => d.Id == draftId && d.OwnerUserProfileId == userProfileId, cancellationToken);

        if (draft is null)
        {
            return VehicleOperationResult<SubmitVehicleDraftResponse>.NotFound("VehicleDraft not found.");
        }

        if (draft.DraftStatus == "Submitted")
        {
            return VehicleOperationResult<SubmitVehicleDraftResponse>.Conflict("VehicleDraft is already submitted.", "DRAFT_ALREADY_SUBMITTED");
        }

        if (draft.EditVersion != request.ExpectedEditVersion)
        {
            return VehicleOperationResult<SubmitVehicleDraftResponse>.Conflict(
                $"Expected EditVersion {request.ExpectedEditVersion} does not match {draft.EditVersion}.");
        }

        var readiness = await EvaluateReadinessAsync(draft, cancellationToken);
        if (readiness.RejectedDocumentsToReplace.Count > 0)
        {
            return VehicleOperationResult<SubmitVehicleDraftResponse>.Unprocessable(
                $"Rejected documents must be replaced before submission: {string.Join(", ", readiness.RejectedDocumentsToReplace)}.",
                "REJECTED_DOCUMENTS_NOT_REPLACED");
        }

        if (!readiness.IsReady)
        {
            return VehicleOperationResult<SubmitVehicleDraftResponse>.Unprocessable(
                "VehicleDraft is incomplete or invalid.",
                "VEHICLE_DRAFT_INCOMPLETE");
        }

        var now = _timeProvider.GetUtcNow();
        var activeDocs = await _dbContext.VehicleDocuments
            .Where(d => d.VehicleDraftId == draft.Id && d.DocumentStatus != "Superseded")
            .OrderBy(d => d.DocumentType)
            .ToListAsync(cancellationToken);

        var maxSubmission = await _dbContext.VehicleVerificationSnapshots
            .Where(s => s.VehicleDraftId == draft.Id)
            .Select(s => (int?)s.SubmissionNumber)
            .MaxAsync(cancellationToken) ?? 0;
        var nextSubmission = maxSubmission + 1;

        var snapshotJson = draft.PayloadJson ?? "{}";
        var sha256 = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(snapshotJson))).ToLowerInvariant();

        var snapshot = new VehicleVerificationSnapshot
        {
            Id = Guid.NewGuid(),
            VehicleDraftId = draft.Id,
            OwnerUserProfileId = userProfileId,
            TargetVehicleId = draft.TargetVehicleId,
            VehicleCombinationId = draft.TargetCombinationId,
            SubmissionNumber = nextSubmission,
            DraftSubjectType = draft.DraftSubjectType,
            SnapshotDataPayload = snapshotJson,
            SnapshotSha256 = sha256,
            CapturedAtUtc = now
        };

        var snapDocs = activeDocs.Select(d => new VehicleSnapshotDocument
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
            CapturedAtUtc = now
        }).ToList();

        var vRequest = new VehicleVerificationRequest
        {
            Id = Guid.NewGuid(),
            VehicleDraftId = draft.Id,
            OwnerUserProfileId = userProfileId,
            SnapshotId = snapshot.Id,
            VehicleCombinationId = draft.TargetCombinationId,
            SubmissionNumber = nextSubmission,
            DraftSubjectType = draft.DraftSubjectType,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            IngestionStatus = "NotAttempted"
        };

        draft.DraftStatus = "Submitted";
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;
        draft.ConcurrencyVersion++;

        _dbContext.VehicleVerificationSnapshots.Add(snapshot);
        _dbContext.VehicleSnapshotDocuments.AddRange(snapDocs);
        _dbContext.VehicleVerificationRequests.Add(vRequest);
        await _dbContext.SaveChangesAsync(cancellationToken);

        Guid? caseId = null;
        if (_caseIngestionService is not null)
        {
            var ingestionRes = await _caseIngestionService.IngestCaseAsync(new VerificationCaseIngestionRequest(
                vRequest.Id,
                draft.OwnerUserId,
                userProfileId,
                snapshot.Id,
                "Driver",
                nextSubmission,
                string.IsNullOrWhiteSpace(request.OwnerFullName) ? "Driver Vehicle" : request.OwnerFullName,
                request.OwnerPhoneNumber,
                now,
                draft.DraftSubjectType,
                draft.TargetCombinationId), cancellationToken);

            if (ingestionRes.Succeeded && ingestionRes.VerificationCaseId.HasValue)
            {
                caseId = ingestionRes.VerificationCaseId.Value;
                vRequest.IngestionStatus = "Delivered";
                vRequest.IngestionCaseId = caseId;
            }
            else
            {
                vRequest.IngestionStatus = "RetryPending";
                vRequest.LastIngestionError = ingestionRes.ErrorMessage;
            }
            vRequest.IngestionAttemptCount = 1;
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        return VehicleOperationResult<SubmitVehicleDraftResponse>.Success(
            new SubmitVehicleDraftResponse(
                snapshot.Id,
                vRequest.Id,
                caseId,
                draft.TargetCombinationId,
                draft.DraftSubjectType,
                draft.DraftStatus,
                nextSubmission));
    }

    private async Task<VehicleReadinessDto> EvaluateReadinessAsync(VehicleDraft draft, CancellationToken cancellationToken)
    {
        var payload = string.IsNullOrWhiteSpace(draft.PayloadJson)
            ? new VehicleDraftPayload()
            : JsonSerializer.Deserialize<VehicleDraftPayload>(draft.PayloadJson) ?? new VehicleDraftPayload();

        var missingFields = new List<string>();
        bool isTrailer = draft.DraftSubjectType == DraftSubjectType.VehicleTrailer;

        if (!isTrailer && !payload.VehicleType.HasValue) missingFields.Add("VehicleType");
        if (isTrailer && !payload.TrailerType.HasValue) missingFields.Add("TrailerType");
        if (!isTrailer && string.IsNullOrWhiteSpace(payload.Make)) missingFields.Add("Make");
        if (!isTrailer && string.IsNullOrWhiteSpace(payload.Model)) missingFields.Add("Model");
        if (!payload.ManufactureYear.HasValue) missingFields.Add("ManufactureYear");
        if (string.IsNullOrWhiteSpace(payload.PlateNumber)) missingFields.Add("PlateNumber");
        if (string.IsNullOrWhiteSpace(payload.ChassisNumber)) missingFields.Add("ChassisNumber");
        if (!isTrailer && string.IsNullOrWhiteSpace(payload.Color)) missingFields.Add("Color");
        if (!payload.BodyType.HasValue) missingFields.Add("BodyType");
        if (!payload.MaxPayload.HasValue) missingFields.Add("MaxPayload");
        if (!payload.PayloadUnit.HasValue) missingFields.Add("PayloadUnit");
        if (!payload.VolumeCapacityCubicMeters.HasValue) missingFields.Add("VolumeCapacityCubicMeters");
        if (string.IsNullOrWhiteSpace(payload.RegistrationCardNumber)) missingFields.Add("RegistrationCardNumber");
        if (string.IsNullOrWhiteSpace(payload.RegistrationIssuingAuthority)) missingFields.Add("RegistrationIssuingAuthority");
        if (!payload.RegistrationIssueDate.HasValue) missingFields.Add("RegistrationIssueDate");
        if (!payload.OwnershipProofType.HasValue) missingFields.Add("OwnershipProofType");

        var validationErrors = ValidateNumericBounds(payload);

        var activeDocs = await _dbContext.VehicleDocuments
            .AsNoTracking()
            .Where(d => d.VehicleDraftId == draft.Id && d.DocumentStatus != "Superseded")
            .ToListAsync(cancellationToken);

        var missingDocs = AllRequiredDocumentTypes
            .Where(req => !activeDocs.Any(d => d.DocumentType == req))
            .ToList();

        var rejectedDocs = activeDocs
            .Where(d => d.DocumentStatus == "Rejected")
            .Select(d => d.DocumentType)
            .ToList();

        bool isReady = missingFields.Count == 0 && missingDocs.Count == 0 && rejectedDocs.Count == 0 && validationErrors.Count == 0;
        return new VehicleReadinessDto(isReady, missingFields, missingDocs, rejectedDocs, validationErrors);
    }

    private List<string> ValidateNumericBounds(VehicleDraftPayload payload)
    {
        var errors = new List<string>();
        var maxYear = _timeProvider.GetUtcNow().Year + _validationOptions.MaxManufactureYearOffset;
        if (payload.ManufactureYear.HasValue &&
            (payload.ManufactureYear.Value < _validationOptions.MinManufactureYear || payload.ManufactureYear.Value > maxYear))
        {
            errors.Add($"ManufactureYear must be between {_validationOptions.MinManufactureYear} and {maxYear}.");
        }

        if (payload.MaxPayload.HasValue)
        {
            var payloadKg = payload.PayloadUnit == PayloadUnit.Ton
                ? payload.MaxPayload.Value * 1000m
                : payload.MaxPayload.Value;
            if (payloadKg <= 0 || payloadKg > _validationOptions.MaxPayloadKg)
            {
                errors.Add($"MaxPayload must be > 0 and <= {_validationOptions.MaxPayloadKg} kg.");
            }
        }

        if (payload.VolumeCapacityCubicMeters.HasValue &&
            (payload.VolumeCapacityCubicMeters.Value <= 0 || payload.VolumeCapacityCubicMeters.Value > _validationOptions.MaxVolumeCubicMeters))
        {
            errors.Add($"VolumeCapacityCubicMeters must be > 0 and <= {_validationOptions.MaxVolumeCubicMeters} m3.");
        }

        return errors;
    }

    private static VehicleDraftViewDto MapDraftView(VehicleDraft draft, IReadOnlyList<VehicleDocument> docs)
    {
        var payload = string.IsNullOrWhiteSpace(draft.PayloadJson)
            ? null
            : JsonSerializer.Deserialize<VehicleDraftPayload>(draft.PayloadJson);

        var docDtos = docs
            .OrderBy(d => d.DocumentType)
            .Select(d => new VehicleDocumentDto(
                d.Id,
                d.DocumentType,
                d.FileName,
                d.MimeType,
                d.FileSizeBytes,
                d.DocumentStatus,
                d.RejectionReason,
                d.UpdatedAtUtc))
            .ToList();

        return new VehicleDraftViewDto(
            draft.Id,
            draft.OwnerUserProfileId,
            draft.DraftSubjectType,
            draft.TargetVehicleId,
            draft.TargetCombinationId,
            draft.DraftStatus,
            payload,
            draft.EditVersion,
            docDtos);
    }
}

