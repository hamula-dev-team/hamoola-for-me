using System.Security.Claims;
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
using Hamoola.TransportResources.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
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
    private readonly IVehicleReferenceGuard _referenceGuard;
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
        IVerificationCaseIngestionService? caseIngestionService = null,
        IVehicleReferenceGuard? referenceGuard = null)
    {
        _dbContext = dbContext;
        _storageEngine = storageEngine;
        _validationOptions = validationOptions.Value;
        _timeProvider = timeProvider;
        _logger = logger;
        _caseIngestionService = caseIngestionService;
        _referenceGuard = referenceGuard ?? new VehicleReferenceGuard(dbContext);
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

        var actionRequiredDraftIds = drafts
            .Where(d => string.Equals(d.DraftStatus, "ActionRequired", StringComparison.Ordinal))
            .Select(d => d.Id)
            .ToList();

        var rejectionSummaries = new Dictionary<Guid, string?>();
        if (actionRequiredDraftIds.Count > 0)
        {
            var rejectedRequests = await _dbContext.VehicleVerificationRequests
                .AsNoTracking()
                .Where(r => actionRequiredDraftIds.Contains(r.VehicleDraftId)
                         && r.RequestStatus == "Rejected")
                .OrderByDescending(r => r.DecidedAtUtc ?? r.UpdatedAtUtc)
                .Select(r => new { r.VehicleDraftId, r.RejectionReasonSummary })
                .ToListAsync(cancellationToken);

            foreach (var req in rejectedRequests)
            {
                rejectionSummaries.TryAdd(req.VehicleDraftId, req.RejectionReasonSummary);
            }
        }

        var result = drafts
            .Select(d => MapDraftView(
                d,
                docs.Where(doc => doc.VehicleDraftId == d.Id).ToList(),
                rejectionSummaries.GetValueOrDefault(d.Id)))
            .ToList();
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

        if (request.DraftSubjectType == DraftSubjectType.VehicleIntegrated)
        {
            if (request.TargetCombinationId.HasValue)
            {
                return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                    "VehicleIntegrated drafts cannot reference a TargetCombinationId.",
                    "INVALID_TARGET_COMBINATION");
            }

            if (request.TargetVehicleId.HasValue)
            {
                var targetVehicle = await _dbContext.Vehicles
                    .AsNoTracking()
                    .FirstOrDefaultAsync(
                        v => v.Id == request.TargetVehicleId.Value && v.OwnerUserProfileId == userProfileId,
                        cancellationToken);

                if (targetVehicle is null)
                {
                    return VehicleOperationResult<VehicleDraftViewDto>.NotFound("Target Vehicle not found.");
                }

                if (targetVehicle.UnitRole != VehicleUnitRole.Integrated)
                {
                    return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                        $"Target vehicle unit role '{targetVehicle.UnitRole}' does not match '{request.DraftSubjectType}'.",
                        "VEHICLE_ROLE_MISMATCH");
                }

                if (!targetVehicle.IsApproved)
                {
                    return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                        "Target vehicle must be approved before creating a replacement draft.",
                        "TARGET_VEHICLE_NOT_APPROVED");
                }
            }
        }
        else
        {
            var expectedRole = request.DraftSubjectType == DraftSubjectType.VehicleTractor
                ? VehicleUnitRole.Tractor
                : VehicleUnitRole.Trailer;

            if (request.TargetVehicleId.HasValue)
            {
                var targetVehicle = await _dbContext.Vehicles
                    .AsNoTracking()
                    .FirstOrDefaultAsync(
                        v => v.Id == request.TargetVehicleId.Value && v.OwnerUserProfileId == userProfileId,
                        cancellationToken);

                if (targetVehicle is null)
                {
                    return VehicleOperationResult<VehicleDraftViewDto>.NotFound("Target Vehicle not found.");
                }

                if (targetVehicle.UnitRole != expectedRole)
                {
                    return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                        $"Target vehicle unit role '{targetVehicle.UnitRole}' does not match '{request.DraftSubjectType}'.",
                        "VEHICLE_ROLE_MISMATCH");
                }

                if (!targetVehicle.IsApproved)
                {
                    return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                        "Target vehicle must be approved before creating a replacement draft.",
                        "TARGET_VEHICLE_NOT_APPROVED");
                }

                if (!request.TargetCombinationId.HasValue)
                {
                    return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                        "Partial replacement of a tractor or trailer requires TargetCombinationId.",
                        "MISSING_TARGET_COMBINATION");
                }
            }

            if (request.TargetCombinationId.HasValue)
            {
                var existingCombo = await _dbContext.VehicleCombinations
                    .AsNoTracking()
                    .FirstOrDefaultAsync(
                        c => c.Id == request.TargetCombinationId.Value && c.OwnerUserProfileId == userProfileId,
                        cancellationToken);

                if (existingCombo is null)
                {
                    return VehicleOperationResult<VehicleDraftViewDto>.NotFound("Target VehicleCombination not found.");
                }

                if (existingCombo.ReplacedByCombinationId.HasValue)
                {
                    return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                        "Target VehicleCombination has already been replaced.",
                        "COMBINATION_ALREADY_REPLACED");
                }

                var targetSlotVehicleId = expectedRole == VehicleUnitRole.Tractor
                    ? existingCombo.TractorVehicleId
                    : existingCombo.TrailerVehicleId;
                var counterpartVehicleId = expectedRole == VehicleUnitRole.Tractor
                    ? existingCombo.TrailerVehicleId
                    : existingCombo.TractorVehicleId;

                if (request.TargetVehicleId.HasValue)
                {
                    // Partial replacement (Q5): verify TargetVehicleId occupies the expected role slot
                    // in existingCombo and that its counterpart belongs to the same owner.
                    if (targetSlotVehicleId == Guid.Empty || targetSlotVehicleId != request.TargetVehicleId.Value)
                    {
                        return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                            "TargetVehicleId does not match the specified role in TargetCombinationId.",
                            "TARGET_VEHICLE_COMBINATION_MISMATCH");
                    }

                    if (counterpartVehicleId == Guid.Empty)
                    {
                        return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                            "Partial replacement requires an existing counterpart vehicle in TargetCombinationId.",
                            "INVALID_COMBINATION_COUNTERPART");
                    }

                    var counterpartValid = await _dbContext.Vehicles
                        .AsNoTracking()
                        .AnyAsync(
                            v => v.Id == counterpartVehicleId && v.OwnerUserProfileId == userProfileId,
                            cancellationToken);

                    if (!counterpartValid)
                    {
                        return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                            "Counterpart vehicle in TargetCombinationId is invalid or belongs to another owner.",
                            "INVALID_COMBINATION_COUNTERPART");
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
                else
                {
                    // Initial pairing flow (Tractor + Trailer before activation): only allowed for an unactivated
                    // initial combination whose target slot has not yet been populated or drafted.
                    if (existingCombo.IsActive
                        || existingCombo.OfficialVersion > 0
                        || existingCombo.ReplacedCombinationId.HasValue
                        || targetSlotVehicleId != Guid.Empty)
                    {
                        return VehicleOperationResult<VehicleDraftViewDto>.BadRequest(
                            "Cannot attach a new part without TargetVehicleId to an active, promoted, or populated VehicleCombination.",
                            "INVALID_COMBINATION_PAIRING");
                    }

                    var duplicateSlotDraft = await _dbContext.VehicleDrafts
                        .AsNoTracking()
                        .AnyAsync(
                            d => d.OwnerUserProfileId == userProfileId
                                 && d.TargetCombinationId == existingCombo.Id
                                 && d.DraftSubjectType == request.DraftSubjectType,
                            cancellationToken);

                    if (duplicateSlotDraft)
                    {
                        return VehicleOperationResult<VehicleDraftViewDto>.Conflict(
                            "A draft for this role already exists on the target VehicleCombination.",
                            "DUPLICATE_COMBINATION_SLOT_DRAFT");
                    }
                }
            }
            else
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
        if (request is null)
        {
            return VehicleOperationResult<VehicleDraftViewDto>.BadRequest("Invalid update request.");
        }

        var draft = await _dbContext.VehicleDrafts
            .FirstOrDefaultAsync(d => d.Id == draftId && d.OwnerUserProfileId == userProfileId, cancellationToken);

        if (draft is null)
        {
            return VehicleOperationResult<VehicleDraftViewDto>.NotFound("VehicleDraft not found.");
        }

        if (ValidateDraftMutable<VehicleDraftViewDto>(draft) is { } stateError)
        {
            return stateError;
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
        draft.EditVersion++;
        draft.LastActivityAtUtc = now;
        draft.UpdatedAtUtc = now;
        draft.ConcurrencyVersion++;

        await _dbContext.SaveChangesAsync(cancellationToken);

        var docs = await _dbContext.VehicleDocuments
            .AsNoTracking()
            .Where(d => d.VehicleDraftId == draft.Id && d.DocumentStatus != "Superseded")
            .ToListAsync(cancellationToken);

        string? rejectionReasonSummary = null;
        if (string.Equals(draft.DraftStatus, "ActionRequired", StringComparison.Ordinal))
        {
            rejectionReasonSummary = await _dbContext.VehicleVerificationRequests
                .AsNoTracking()
                .Where(r => r.VehicleDraftId == draft.Id && r.RequestStatus == "Rejected")
                .OrderByDescending(r => r.DecidedAtUtc ?? r.UpdatedAtUtc)
                .Select(r => r.RejectionReasonSummary)
                .FirstOrDefaultAsync(cancellationToken);
        }

        return VehicleOperationResult<VehicleDraftViewDto>.Success(MapDraftView(draft, docs, rejectionReasonSummary));
    }

    public async Task<VehicleOperationResult<VehicleDocumentDto>> UploadDocumentAsync(
        Guid userProfileId,
        Guid draftId,
        string documentType,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        if (userProfileId == Guid.Empty || draftId == Guid.Empty || string.IsNullOrWhiteSpace(documentType) || contentStream is null)
        {
            return VehicleOperationResult<VehicleDocumentDto>.BadRequest("Invalid upload parameters.");
        }

        if (expectedEditVersion <= 0)
        {
            return VehicleOperationResult<VehicleDocumentDto>.BadRequest(
                "expectedEditVersion is required and must be greater than zero.",
                "EXPECTED_EDIT_VERSION_REQUIRED");
        }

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

        if (ValidateDraftMutable<VehicleDocumentDto>(draft) is { } stateError)
        {
            return stateError;
        }

        if (draft.EditVersion != expectedEditVersion)
        {
            return VehicleOperationResult<VehicleDocumentDto>.Conflict(
                $"Expected EditVersion {expectedEditVersion} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var existingActive = await _dbContext.VehicleDocuments
            .FirstOrDefaultAsync(
                d => d.VehicleDraftId == draft.Id && d.DocumentType == canonicalDocType && d.DocumentStatus != "Superseded",
                cancellationToken);

        if (existingActive is not null)
        {
            return VehicleOperationResult<VehicleDocumentDto>.Conflict(
                $"An active document of type '{canonicalDocType}' already exists. Use replacement (PUT) instead.",
                "DOCUMENT_ALREADY_EXISTS");
        }

        return await StagePromoteAndPersistDocumentAsync(
            userProfileId,
            draft,
            canonicalDocType,
            originalFileName,
            declaredContentType,
            contentStream,
            replacedDoc: null,
            successStatusCode: 201,
            cancellationToken);
    }

    public async Task<VehicleOperationResult<VehicleDocumentDto>> ReplaceDocumentAsync(
        Guid userProfileId,
        Guid draftId,
        Guid documentId,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        if (userProfileId == Guid.Empty || draftId == Guid.Empty || documentId == Guid.Empty || contentStream is null)
        {
            return VehicleOperationResult<VehicleDocumentDto>.BadRequest("Invalid replacement parameters.");
        }

        if (expectedEditVersion <= 0)
        {
            return VehicleOperationResult<VehicleDocumentDto>.BadRequest(
                "expectedEditVersion is required and must be greater than zero.",
                "EXPECTED_EDIT_VERSION_REQUIRED");
        }

        var draft = await _dbContext.VehicleDrafts
            .FirstOrDefaultAsync(d => d.Id == draftId && d.OwnerUserProfileId == userProfileId, cancellationToken);

        if (draft is null)
        {
            return VehicleOperationResult<VehicleDocumentDto>.NotFound("VehicleDraft not found.");
        }

        if (ValidateDraftMutable<VehicleDocumentDto>(draft) is { } stateError)
        {
            return stateError;
        }

        if (draft.EditVersion != expectedEditVersion)
        {
            return VehicleOperationResult<VehicleDocumentDto>.Conflict(
                $"Expected EditVersion {expectedEditVersion} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var existingDoc = await _dbContext.VehicleDocuments
            .FirstOrDefaultAsync(
                d => d.Id == documentId
                  && d.VehicleDraftId == draft.Id
                  && d.OwnerUserProfileId == userProfileId
                  && AllRequiredDocumentTypes.Contains(d.DocumentType)
                  && d.DocumentStatus != "Superseded",
                cancellationToken);

        if (existingDoc is null)
        {
            return VehicleOperationResult<VehicleDocumentDto>.NotFound("Active vehicle document to replace was not found.");
        }

        return await StagePromoteAndPersistDocumentAsync(
            userProfileId,
            draft,
            existingDoc.DocumentType,
            originalFileName,
            declaredContentType,
            contentStream,
            replacedDoc: existingDoc,
            successStatusCode: 200,
            cancellationToken);
    }

    public async Task<VehicleOperationResult<bool>> DeleteDocumentAsync(
        Guid userProfileId,
        Guid draftId,
        Guid documentId,
        int expectedEditVersion,
        CancellationToken cancellationToken = default)
    {
        if (userProfileId == Guid.Empty || draftId == Guid.Empty || documentId == Guid.Empty)
        {
            return VehicleOperationResult<bool>.BadRequest("Invalid deletion parameters.");
        }

        if (expectedEditVersion <= 0)
        {
            return VehicleOperationResult<bool>.BadRequest(
                "expectedEditVersion is required and must be greater than zero.",
                "EXPECTED_EDIT_VERSION_REQUIRED");
        }

        var draft = await _dbContext.VehicleDrafts
            .FirstOrDefaultAsync(d => d.Id == draftId && d.OwnerUserProfileId == userProfileId, cancellationToken);

        if (draft is null)
        {
            return VehicleOperationResult<bool>.NotFound("VehicleDraft not found.");
        }

        if (ValidateDraftMutable<bool>(draft) is { } stateError)
        {
            return stateError;
        }

        if (draft.EditVersion != expectedEditVersion)
        {
            return VehicleOperationResult<bool>.Conflict(
                $"Expected EditVersion {expectedEditVersion} does not match {draft.EditVersion}.",
                "CONCURRENCY_CONFLICT");
        }

        var existingDoc = await _dbContext.VehicleDocuments
            .FirstOrDefaultAsync(
                d => d.Id == documentId
                  && d.VehicleDraftId == draft.Id
                  && d.OwnerUserProfileId == userProfileId
                  && AllRequiredDocumentTypes.Contains(d.DocumentType)
                  && d.DocumentStatus != "Superseded",
                cancellationToken);

        if (existingDoc is null)
        {
            return VehicleOperationResult<bool>.NotFound("Vehicle document not found in active draft.");
        }

        bool hasHistoricalReferences = await IsDocumentHistoricallyReferencedAsync(existingDoc, cancellationToken);
        var now = _timeProvider.GetUtcNow();

        if (hasHistoricalReferences)
        {
            existingDoc.DocumentStatus = "Superseded";
            existingDoc.UpdatedAtUtc = now;
        }
        else
        {
            _dbContext.VehicleDocuments.Remove(existingDoc);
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
            return VehicleOperationResult<bool>.Conflict(
                "Concurrency conflict: VehicleDraft was modified concurrently during document deletion.",
                "CONCURRENCY_CONFLICT");
        }

        if (!hasHistoricalReferences)
        {
            await TryDeleteFileQuietlyAsync(existingDoc.StoragePath);
        }

        return VehicleOperationResult<bool>.Success(true);
    }

    public async Task<VehicleDocumentDownloadResult> GetDocumentStreamAsync(
        Guid? callerUserProfileId,
        Guid draftId,
        Guid documentId,
        ClaimsPrincipal caller,
        CancellationToken cancellationToken = default)
    {
        if (draftId == Guid.Empty || documentId == Guid.Empty)
        {
            return VehicleDocumentDownloadResult.Failed("INVALID_REQUEST", "Draft or document ID is invalid.");
        }

        var document = await _dbContext.VehicleDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(
                d => d.Id == documentId
                  && d.VehicleDraftId == draftId
                  && AllRequiredDocumentTypes.Contains(d.DocumentType)
                  && d.DocumentStatus != "Superseded",
                cancellationToken);

        if (document is null)
        {
            return VehicleDocumentDownloadResult.Failed("NOT_FOUND", "Vehicle document not found.");
        }

        var isOwner = callerUserProfileId.HasValue
            && callerUserProfileId.Value != Guid.Empty
            && document.OwnerUserProfileId == callerUserProfileId.Value;

        var isReviewerOrAdmin = caller.IsInRole("Admin")
            || caller.IsInRole("VerificationReviewer")
            || caller.HasClaim("role", "Admin")
            || caller.HasClaim("role", "VerificationReviewer");

        if (!isOwner && !isReviewerOrAdmin)
        {
            return VehicleDocumentDownloadResult.Failed("FORBIDDEN", "You do not have permission to view this document.");
        }

        if (!await _storageEngine.FileExistsAsync(document.StoragePath, cancellationToken))
        {
            return VehicleDocumentDownloadResult.Failed("FILE_MISSING", "Physical file missing on disk.");
        }

        var stream = await _storageEngine.OpenReadStreamAsync(document.StoragePath, cancellationToken);
        return VehicleDocumentDownloadResult.Success(
            stream,
            document.FileName,
            document.MimeType,
            document.FileSizeBytes,
            document.Sha256Hash);
    }

    private async Task<VehicleOperationResult<VehicleDocumentDto>> StagePromoteAndPersistDocumentAsync(
        Guid userProfileId,
        VehicleDraft draft,
        string canonicalDocType,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        VehicleDocument? replacedDoc,
        int successStatusCode,
        CancellationToken cancellationToken)
    {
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

        bool oldDocReferenced = replacedDoc is not null
            && await IsDocumentHistoricallyReferencedAsync(replacedDoc, cancellationToken);

        string? promotedPath = null;
        IDbContextTransaction? transaction = _dbContext.Database.IsRelational()
            ? await _dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            if (replacedDoc is not null)
            {
                if (oldDocReferenced)
                {
                    replacedDoc.DocumentStatus = "Superseded";
                    replacedDoc.ReplacedByDocumentId = docId;
                    replacedDoc.UpdatedAtUtc = now;
                }
                else
                {
                    _dbContext.VehicleDocuments.Remove(replacedDoc);
                }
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

            // Flush metadata + concurrency token inside TX BEFORE promoting temp -> permanent.
            await _dbContext.SaveChangesAsync(cancellationToken);

            // Promote to exact target path and verify disk presence + path equality before Commit.
            promotedPath = await _storageEngine.PromoteTempFileToPathAsync(
                tempResult.TempRelativePath,
                permPath,
                cancellationToken);

            if (!string.Equals(promotedPath, permPath, StringComparison.Ordinal) ||
                !await _storageEngine.FileExistsAsync(promotedPath, cancellationToken))
            {
                throw new IOException($"Promoted vehicle document path '{promotedPath}' does not match expected path '{permPath}' or is missing on disk.");
            }

            if (transaction is not null)
            {
                await transaction.CommitAsync(cancellationToken);
            }

            if (replacedDoc is not null && !oldDocReferenced)
            {
                await TryDeleteFileQuietlyAsync(replacedDoc.StoragePath);
            }

            return VehicleOperationResult<VehicleDocumentDto>.Success(new VehicleDocumentDto(
                newDoc.Id,
                newDoc.DocumentType,
                newDoc.FileName,
                newDoc.MimeType,
                newDoc.FileSizeBytes,
                newDoc.DocumentStatus,
                newDoc.RejectionReason,
                newDoc.UpdatedAtUtc), successStatusCode);
        }
        catch (DbUpdateConcurrencyException)
        {
            await CompensateFailedWriteAsync(transaction, tempResult.TempRelativePath, permPath, promotedPath);
            return VehicleOperationResult<VehicleDocumentDto>.Conflict(
                "Concurrency conflict: VehicleDraft was modified concurrently during document upload.",
                "CONCURRENCY_CONFLICT");
        }
        catch (DbUpdateException)
        {
            await CompensateFailedWriteAsync(transaction, tempResult.TempRelativePath, permPath, promotedPath);
            return VehicleOperationResult<VehicleDocumentDto>.Conflict(
                $"An active document of type '{canonicalDocType}' already exists or conflicts with current draft state.",
                "DOCUMENT_ALREADY_EXISTS");
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            await CompensateFailedWriteAsync(transaction, tempResult.TempRelativePath, permPath, promotedPath);
            _logger.LogError(ex, "Vehicle document persistence/promotion failed for draft {DraftId} type {DocumentType}", draft.Id, canonicalDocType);
            return VehicleOperationResult<VehicleDocumentDto>.Conflict(
                "Failed to persist and promote vehicle document.",
                "STORAGE_PROMOTION_FAILED") with { StatusCode = 500 };
        }
        finally
        {
            if (transaction is not null)
            {
                await transaction.DisposeAsync();
            }
        }
    }

    private async Task CompensateFailedWriteAsync(
        IDbContextTransaction? transaction,
        string tempRelativePath,
        string permPath,
        string? promotedPath)
    {
        if (transaction is not null)
        {
            await transaction.RollbackAsync(CancellationToken.None);
        }

        _dbContext.ChangeTracker.Clear();
        await TryDeleteFileQuietlyAsync(tempRelativePath);
        await TryDeleteFileQuietlyAsync(permPath);
        if (!string.IsNullOrWhiteSpace(promotedPath) && !string.Equals(promotedPath, permPath, StringComparison.Ordinal))
        {
            await TryDeleteFileQuietlyAsync(promotedPath);
        }
    }

    private async Task<bool> IsDocumentHistoricallyReferencedAsync(VehicleDocument doc, CancellationToken cancellationToken) =>
        await _referenceGuard.HasHistoricalReferencesAsync(doc.StoragePath, cancellationToken) ||
        await _referenceGuard.HasHistoricalReferencesByDocumentIdAsync(doc.Id, cancellationToken);

    private async Task TryDeleteFileQuietlyAsync(string? relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath))
        {
            return;
        }

        try
        {
            await _storageEngine.DeleteFileAsync(relativePath, CancellationToken.None);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to clean up physical file {Path}", relativePath);
        }
    }

    private static VehicleOperationResult<T>? ValidateDraftMutable<T>(VehicleDraft draft, bool isSubmit = false)
    {
        if (draft.DraftStatus == "Frozen")
        {
            return VehicleOperationResult<T>.Conflict(
                "VehicleDraft is frozen. Preview only until resumed.",
                "DRAFT_FROZEN");
        }

        if (draft.DraftStatus is "Submitted" or "UnderReview")
        {
            return VehicleOperationResult<T>.Conflict(
                isSubmit
                    ? "VehicleDraft is already submitted."
                    : "VehicleDraft is locked while under review.",
                isSubmit ? "DRAFT_ALREADY_SUBMITTED" : "DRAFT_LOCKED");
        }

        if (draft.DraftStatus == "Approved")
        {
            return VehicleOperationResult<T>.Conflict(
                "Approved VehicleDraft cannot be modified.",
                "DRAFT_APPROVED");
        }

        return null;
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

        if (ValidateDraftMutable<SubmitVehicleDraftResponse>(draft, isSubmit: true) is { } stateError)
        {
            return stateError;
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

    private static VehicleDraftViewDto MapDraftView(
        VehicleDraft draft,
        IReadOnlyList<VehicleDocument> docs,
        string? rejectionReasonSummary = null)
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
            docDtos,
            rejectionReasonSummary);
    }
}

