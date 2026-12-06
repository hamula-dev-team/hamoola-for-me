using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportResources.Domain.Entities;
using Hamoola.TransportResources.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.TransportResources.Infrastructure.Coordinators;

public sealed class VehiclePromotionCoordinator : IVehiclePromotionCoordinator
{
    private readonly TransportResourcesDbContext _dbContext;
    private readonly ILogger<VehiclePromotionCoordinator> _logger;
    private readonly IFinalDriverVerificationCoordinator? _finalDriverCoordinator;

    public VehiclePromotionCoordinator(
        TransportResourcesDbContext dbContext,
        ILogger<VehiclePromotionCoordinator> logger,
        IFinalDriverVerificationCoordinator? finalDriverCoordinator = null)
    {
        _dbContext = dbContext;
        _logger = logger;
        _finalDriverCoordinator = finalDriverCoordinator;
    }

    public async Task<PromotionExecutionResult> PromoteVehicleAsync(
        PromotionExecutionRequest request,
        CancellationToken cancellationToken = default)
    {
        var vRequest = await _dbContext.VehicleVerificationRequests
            .Include(r => r.Snapshot)
            .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

        if (vRequest is null || vRequest.Snapshot is null)
        {
            return new PromotionExecutionResult(
                false,
                PromotionFailureReason.RequestNotFound,
                $"Vehicle verification request {request.VerificationRequestId} not found.");
        }

        if (vRequest.RequestStatus == "Approved")
        {
            return new PromotionExecutionResult(true, PromotionFailureReason.None, null, 0, vRequest.OwnerUserProfileId);
        }

        var draft = await _dbContext.VehicleDrafts
            .FirstOrDefaultAsync(d => d.Id == vRequest.VehicleDraftId, cancellationToken);

        if (draft is null)
        {
            return new PromotionExecutionResult(false, PromotionFailureReason.RequestNotFound, "VehicleDraft not found.");
        }

        var unitRole = vRequest.DraftSubjectType switch
        {
            DraftSubjectType.VehicleTractor => VehicleUnitRole.Tractor,
            DraftSubjectType.VehicleTrailer => VehicleUnitRole.Trailer,
            _ => VehicleUnitRole.Integrated
        };

        if (draft.OwnerUserProfileId != vRequest.OwnerUserProfileId)
        {
            return new PromotionExecutionResult(
                false,
                PromotionFailureReason.InvalidState,
                "Vehicle draft owner does not match verification request owner.");
        }

        if (unitRole == VehicleUnitRole.Integrated && vRequest.VehicleCombinationId.HasValue)
        {
            return new PromotionExecutionResult(
                false,
                PromotionFailureReason.InvalidState,
                "Integrated vehicle promotion cannot reference a VehicleCombination.");
        }

        Vehicle? targetOldVehicle = null;
        if (draft.TargetVehicleId.HasValue)
        {
            targetOldVehicle = await _dbContext.Vehicles
                .FirstOrDefaultAsync(
                    v => v.Id == draft.TargetVehicleId.Value && v.OwnerUserProfileId == vRequest.OwnerUserProfileId,
                    cancellationToken);

            if (targetOldVehicle is null)
            {
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.InvalidState,
                    $"Target vehicle {draft.TargetVehicleId.Value} was not found for owner {vRequest.OwnerUserProfileId}.");
            }

            if (targetOldVehicle.UnitRole != unitRole)
            {
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.InvalidState,
                    $"Target vehicle unit role '{targetOldVehicle.UnitRole}' does not match '{unitRole}'.");
            }
        }

        VehicleCombination? targetCombo = null;
        if (unitRole is VehicleUnitRole.Tractor or VehicleUnitRole.Trailer && vRequest.VehicleCombinationId.HasValue)
        {
            targetCombo = await _dbContext.VehicleCombinations
                .FirstOrDefaultAsync(
                    c => c.Id == vRequest.VehicleCombinationId.Value && c.OwnerUserProfileId == vRequest.OwnerUserProfileId,
                    cancellationToken);

            if (targetCombo is null)
            {
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.InvalidState,
                    $"Target VehicleCombination {vRequest.VehicleCombinationId.Value} was not found for owner {vRequest.OwnerUserProfileId}.");
            }

            if (targetCombo.ReplacedCombinationId.HasValue)
            {
                var replacedOwned = await _dbContext.VehicleCombinations
                    .AsNoTracking()
                    .AnyAsync(
                        c => c.Id == targetCombo.ReplacedCombinationId.Value
                             && c.OwnerUserProfileId == vRequest.OwnerUserProfileId,
                        cancellationToken);

                if (!replacedOwned)
                {
                    return new PromotionExecutionResult(
                        false,
                        PromotionFailureReason.InvalidState,
                        "Replaced VehicleCombination ownership mismatch.");
                }
            }

            if (targetOldVehicle is not null)
            {
                var expectedTargetId = unitRole == VehicleUnitRole.Tractor
                    ? targetCombo.TractorVehicleId
                    : targetCombo.TrailerVehicleId;
                if (expectedTargetId != Guid.Empty && expectedTargetId != targetOldVehicle.Id)
                {
                    return new PromotionExecutionResult(
                        false,
                        PromotionFailureReason.InvalidState,
                        "TargetVehicleId does not match the expected slot in target VehicleCombination.");
                }
            }
        }

        var payload = JsonSerializer.Deserialize<VehicleDraftPayload>(vRequest.Snapshot.SnapshotDataPayload)
            ?? new VehicleDraftPayload();

        var now = request.ApprovedAtUtc;
        vRequest.RequestStatus = "Approved";
        vRequest.ReviewerAdminId = request.ReviewerAdminId;
        vRequest.DecidedAtUtc = now;
        vRequest.UpdatedAtUtc = now;

        draft.DraftStatus = "Approved";
        draft.UpdatedAtUtc = now;
        draft.ConcurrencyVersion++;

        var maxPayloadKg = payload.PayloadUnit == PayloadUnit.Ton
            ? (payload.MaxPayload ?? 0m) * 1000m
            : (payload.MaxPayload ?? 0m);

        var promotedVehicle = new Vehicle
        {
            Id = Guid.NewGuid(),
            OwnerUserProfileId = vRequest.OwnerUserProfileId,
            OwnerUserId = draft.OwnerUserId,
            UnitRole = unitRole,
            VehicleType = payload.VehicleType ?? VehicleType.HeavyTruck,
            Make = payload.Make,
            Model = payload.Model,
            ManufactureYear = payload.ManufactureYear ?? now.Year,
            PlateNumber = payload.PlateNumber ?? string.Empty,
            ChassisNumber = payload.ChassisNumber ?? string.Empty,
            Color = payload.Color,
            TrailerType = payload.TrailerType,
            BodyType = payload.BodyType ?? VehicleBodyType.ClosedBox,
            MaxPayloadKg = maxPayloadKg,
            InputPayloadUnit = payload.PayloadUnit ?? PayloadUnit.Kilogram,
            VolumeCapacityCubicMeters = payload.VolumeCapacityCubicMeters ?? 0m,
            RegistrationCardNumber = payload.RegistrationCardNumber,
            RegistrationIssuingAuthority = payload.RegistrationIssuingAuthority,
            RegistrationIssueDate = payload.RegistrationIssueDate,
            RegistrationExpiryDate = payload.RegistrationExpiryDate,
            OwnershipProofType = payload.OwnershipProofType,
            IsApproved = true,
            IsActive = unitRole == VehicleUnitRole.Integrated,
            OfficialVersion = 1,
            ApprovedSnapshotId = vRequest.SnapshotId,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        if (unitRole == VehicleUnitRole.Integrated && targetOldVehicle is not null)
        {
            targetOldVehicle.IsActive = false;
            targetOldVehicle.ReplacedByVehicleId = promotedVehicle.Id;
            targetOldVehicle.UpdatedAtUtc = now;
            promotedVehicle.OfficialVersion = targetOldVehicle.OfficialVersion + 1;
        }

        _dbContext.Vehicles.Add(promotedVehicle);

        // Link into VehicleCombination for Tractor / Trailer (never activating before compatibility approval)
        if (targetCombo is not null)
        {
            if (targetOldVehicle is not null)
            {
                targetOldVehicle.ReplacedByVehicleId = promotedVehicle.Id;
                promotedVehicle.OfficialVersion = targetOldVehicle.OfficialVersion + 1;
            }

            if (unitRole == VehicleUnitRole.Tractor)
            {
                targetCombo.TractorVehicleId = promotedVehicle.Id;
            }
            else
            {
                targetCombo.TrailerVehicleId = promotedVehicle.Id;
            }

            targetCombo.UpdatedAtUtc = now;
        }

        await _dbContext.SaveChangesAsync(cancellationToken);

        // Only evaluate FinalDriverVerificationCoordinator immediately for Integrated vehicles.
        // Tractor/Trailer combinations trigger evaluation once CompatibilityCoordinator activates the combination.
        if (unitRole == VehicleUnitRole.Integrated && _finalDriverCoordinator is not null)
        {
            var finalResult = await _finalDriverCoordinator.EvaluateAndPromoteDriverAsync(
                new FinalDriverVerificationRequest(draft.OwnerUserId, vRequest.OwnerUserProfileId, now),
                cancellationToken);

            if (finalResult.IsTransientFailure)
            {
                return new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.TransientError,
                    finalResult.ErrorMessage ?? "Transient failure evaluating final driver verification.",
                    0,
                    vRequest.OwnerUserProfileId);
            }
        }

        return new PromotionExecutionResult(true, PromotionFailureReason.None, null, 0, vRequest.OwnerUserProfileId);
    }
}

