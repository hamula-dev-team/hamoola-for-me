using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Execution.Application.Abstractions;
using Hamoola.Modules.Execution.Domain.Assignments;
using Hamoola.Modules.Execution.Domain.Delivery;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace Hamoola.Modules.Execution.Application.Features.Execution;

/// <summary>
/// Execution-owned C-Lite capacity guard (<c>execution.capacity_commitments</c>, DEC-PROD-008).
/// Prevents overlapping commitments for single-truck independent drivers at award time and
/// releases commitments idempotently upon reversal or admin termination.
/// </summary>
internal sealed class CapacityCommitmentGuard(
    IExecutionDbContext db,
    IFleetResourceReader fleetResourceReader,
    TimeProvider timeProvider,
    ILogger<CapacityCommitmentGuard>? logger = null) : ICapacityCommitmentGuard
{
    public const string ProviderUnavailableErrorCode = "Marketplace.Awards.ProviderTemporarilyUnavailable";
    public const string ProviderCapacityConflictErrorCode = "Marketplace.Awards.ProviderCapacityConflict";

    public async Task<Result> CheckAvailabilityForAwardAsync(
        Guid providerAccountId,
        string providerType,
        Guid? vehicleId,
        DateTimeOffset windowStartUtc,
        DateTimeOffset? windowEndUtc,
        bool isShipperFacingAction,
        Guid? excludeAwardId = null,
        CancellationToken ct = default)
    {
        // TransportPartner operates a fleet: capacity conflicts are enforced per driver/vehicle at PH06 assignment.
        if (!string.Equals(providerType, "IndependentDriver", StringComparison.OrdinalIgnoreCase))
        {
            return Result.Success();
        }

        var hasMultiVehicleCatalog = false;
        if (vehicleId.HasValue)
        {
            var fleet = await fleetResourceReader.GetProviderFleetSnapshotAsync(providerAccountId, ct);
            hasMultiVehicleCatalog = fleet.HasRegisteredFleetCatalog && fleet.Vehicles.Count > 1;
        }

        var query = db.CapacityCommitments
            .AsNoTracking()
            .Where(c => c.CommitmentStatus == "Committed");

        if (excludeAwardId.HasValue)
        {
            query = query.Where(c => c.AwardId != excludeAwardId.Value);
        }

        query = hasMultiVehicleCatalog && vehicleId.HasValue
            ? query.Where(c => c.AssignedVehicleId == vehicleId.Value)
            : query.Where(c => c.ProviderAccountId == providerAccountId);

        var candidateWindows = await query
            .Select(c => new { c.AwardId, c.WindowStartUtc, c.WindowEndUtc })
            .ToListAsync(ct);

        var hasOverlap = candidateWindows.Any(c =>
            CapacityCommitment.WindowsOverlap(windowStartUtc, windowEndUtc, c.WindowStartUtc, c.WindowEndUtc));

        if (!hasOverlap)
        {
            return Result.Success();
        }

        logger?.LogInformation(
            "CAPACITY_GUARD_AWARD_CONFLICT: IndependentDriver {ProviderAccountId} blocked due to overlapping commitment (vehicleId={VehicleId}, shipperFacing={IsShipperFacing}).",
            providerAccountId,
            vehicleId,
            isShipperFacingAction);

        return Result.Failure(new DomainError(
            isShipperFacingAction ? ProviderUnavailableErrorCode : ProviderCapacityConflictErrorCode,
            ErrorKind.Conflict));
    }

    public async Task<Result> CommitForFundedAwardAsync(
        CapacityCommitOnAwardRequest request,
        CancellationToken ct = default)
    {
        var lockKey = $"exec:capacity:provider:{request.ProviderAccountId:N}";
        var effectiveStart = request.PickupWindowStartUtc ?? request.AwardedAtUtc;

        return await db.ExecuteWithAdvisoryLockAsync(
            lockKey,
            async innerCt =>
            {
                var existing = await db.CapacityCommitments
                    .FirstOrDefaultAsync(c => c.AwardId == request.AwardId, innerCt);
                if (existing is not null)
                {
                    if (request.VehicleId.HasValue && !existing.AssignedVehicleId.HasValue)
                    {
                        existing.BindAssignedResources(
                            existing.AssignedDriverId,
                            request.VehicleId,
                            existing.AssignedVehiclePlateNormalized,
                            existing.AssignedDriverPhoneNormalized,
                            timeProvider.GetUtcNow());
                        await db.SaveChangesAsync(innerCt);
                    }

                    return Result.Success();
                }

                var availability = await CheckAvailabilityForAwardAsync(
                    request.ProviderAccountId,
                    request.ProviderType,
                    request.VehicleId,
                    effectiveStart,
                    request.DeliveryDeadlineUtc,
                    request.IsShipperFacingAction,
                    excludeAwardId: request.AwardId,
                    ct: innerCt);

                if (!availability.IsSuccess)
                {
                    return availability;
                }

                var nowUtc = timeProvider.GetUtcNow();
                var assignment = await db.LoadAssignments
                    .FirstOrDefaultAsync(a => a.AwardId == request.AwardId, innerCt);

                if (assignment is null)
                {
                    assignment = LoadAssignment.InitializeForFundedAward(
                        request.LoadId,
                        request.AwardId,
                        request.EscrowOperationId,
                        request.OwnerAccountId,
                        request.ProviderAccountId,
                        request.ProviderType,
                        request.PublicLoadNumber,
                        request.PickupWindowStartUtc,
                        request.DeliveryDeadlineUtc,
                        nowUtc);

                    db.LoadAssignments.Add(assignment);
                    db.DeliveryProofs.Add(DeliveryProof.CreateInitial(
                        assignment.AssignmentId, assignment.LoadId, assignment.AwardId, nowUtc));
                    db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
                        assignment.AssignmentId,
                        assignment.LoadId,
                        "AssignmentInitialized",
                        null,
                        "PendingAssignment",
                        actorUserId: null,
                        actorAccountId: request.OwnerAccountId,
                        actorRole: "System",
                        occurredAtUtc: nowUtc,
                        eventCode: "FUNDED_AWARD_READY",
                        eventNotes: $"تم تهيئة تنفيذ الرحلة للحمولة المسندة والممولة {assignment.PublicLoadNumber}."));
                }

                var commitment = CapacityCommitment.CommitForAssignment(
                    assignment.AssignmentId,
                    assignment.AwardId,
                    assignment.LoadId,
                    assignment.ProviderAccountId,
                    effectiveStart,
                    request.DeliveryDeadlineUtc,
                    nowUtc);

                if (request.VehicleId.HasValue)
                {
                    commitment.BindAssignedResources(null, request.VehicleId, null, null, nowUtc);
                }

                db.CapacityCommitments.Add(commitment);

                try
                {
                    await db.SaveChangesAsync(innerCt);
                    return Result.Success();
                }
                catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
                {
                    db.ClearTrackedChanges();
                    var raceWinner = await db.CapacityCommitments
                        .AsNoTracking()
                        .AnyAsync(c => c.AwardId == request.AwardId, innerCt);
                    if (raceWinner)
                    {
                        return Result.Success();
                    }

                    throw;
                }
            },
            shouldCommit: res => res.IsSuccess,
            cancellationToken: ct);
    }

    public async Task ReleaseForAwardAsync(
        Guid awardId,
        string releaseStatus,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken ct = default)
    {
        var safeStatus = releaseStatus is "ReleasedOnCompletion" or "ReleasedOnReversal" or "ReleasedByAdmin"
            ? releaseStatus
            : "ReleasedByAdmin";
        var safeReason = string.IsNullOrWhiteSpace(reason) ? "Award released." : reason.Trim();

        var commitment = await db.CapacityCommitments
            .FirstOrDefaultAsync(c => c.AwardId == awardId, ct);

        var assignment = await db.LoadAssignments
            .FirstOrDefaultAsync(a => a.AwardId == awardId, ct);

        if (commitment is null && assignment is null)
        {
            return;
        }

        if (commitment is not null && commitment.CommitmentStatus == "Committed")
        {
            commitment.Release(safeStatus, safeReason, nowUtc);
        }

        if (assignment is not null
            && assignment.ExecutionStatus is not ("Completed" or "CancelledByReversal" or "TerminatedByAdmin"))
        {
            var prev = assignment.ExecutionStatus;
            var targetStatus = safeStatus == "ReleasedOnReversal" ? "CancelledByReversal" : "TerminatedByAdmin";
            assignment.CancelByReversalOrAdmin(targetStatus, nowUtc);
            db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
                assignment.AssignmentId,
                assignment.LoadId,
                "StatusChanged",
                prev,
                targetStatus,
                actorUserId: null,
                actorAccountId: null,
                actorRole: "System",
                occurredAtUtc: nowUtc,
                eventCode: safeStatus.ToUpperInvariant(),
                eventNotes: safeReason));
        }

        await db.SaveChangesAsync(ct);
    }
}
