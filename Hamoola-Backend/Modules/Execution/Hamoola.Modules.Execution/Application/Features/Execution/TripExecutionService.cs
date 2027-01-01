using System.Security.Cryptography;
using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Execution.Application.Abstractions;
using Hamoola.Modules.Execution.Application.Features.Outbox;
using Hamoola.Modules.Execution.Application.Features.Ratings;
using Hamoola.Modules.Execution.Application.Features.Reliability;
using Hamoola.Modules.Execution.Domain.Assignments;
using Hamoola.Modules.Execution.Domain.Delivery;
using Hamoola.Modules.Execution.Domain.Outbox;
using Hamoola.Modules.Execution.Domain.Ratings;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace Hamoola.Modules.Execution.Application.Features.Execution;

/// <summary>
/// Orchestrates PH06-PH08 Trip Dispatch, C-Lite capacity commitment, sequential milestones,
/// exception logging, salted SHA-256 OTP + ePOD verification, single-payout escrow release,
/// and DEC-PROD-012 operational reliability metrics.
/// </summary>
internal sealed class TripExecutionService(
    IExecutionDbContext db,
    ICurrentActorContext actor,
    IMarketplaceExecutionGateway marketplaceGateway,
    IFinanceEscrowGateway financeEscrowGateway,
    ITransportLoadOperationsGateway transportGateway,
    IGovernancePolicyReader governancePolicyReader,
    IAccountDisplayReader accountDisplayReader,
    IFleetResourceReader fleetResourceReader,
    IFileStorageService fileStorage,
    IOtpSecretProtector otpProtector,
    TimeProvider timeProvider,
    INotificationPublisher? notifications = null,
    ILogger<TripExecutionService>? logger = null)
{
    public const int MinimumTripsForReliability = 5;

    private static readonly HashSet<string> AllowedExceptionCodes = new(StringComparer.Ordinal)
    {
        "MechanicalBreakdown",
        "RouteCheckpointDelay",
        "WeatherOrRoadClosure",
        "ReceiverUnavailable",
        "LoadingBayDelay",
        "CargoOrDocumentIssue",
        "OtherOperationalDelay",
    };

    public async Task<Result<(IReadOnlyList<TripAssignmentSummaryDto> Items, PaginationMeta Meta)>> ListMyAssignmentsAsync(
        string? status,
        string? search,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue)
        {
            return Result<(IReadOnlyList<TripAssignmentSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var providerAccountId = actor.AccountId.Value;

        // Lazily initialize assignment rows for any newly funded awards owned by this carrier.
        var activeAwards = await marketplaceGateway.ListActiveFundedAwardsForProviderAsync(providerAccountId, ct);
        foreach (var awardCtx in activeAwards)
        {
            await EnsureAssignmentInitializedAsync(awardCtx, ct);
        }

        var query = db.LoadAssignments
            .AsNoTracking()
            .Where(a => a.ProviderAccountId == providerAccountId);

        if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "All", StringComparison.OrdinalIgnoreCase))
        {
            var trimmed = status.Trim();
            query = query.Where(a => a.ExecutionStatus == trimmed);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var q = search.Trim();
            query = query.Where(a =>
                a.PublicLoadNumber.Contains(q)
                || (a.AssignedDriverName != null && a.AssignedDriverName.Contains(q))
                || (a.AssignedVehiclePlate != null && a.AssignedVehiclePlate.Contains(q)));
        }

        var (p, ps) = PaginationMeta.Normalize(page, pageSize);
        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderByDescending(a => a.HasActiveException)
            .ThenByDescending(a => a.ExecutionStatus == "PendingAssignment")
            .ThenByDescending(a => a.UpdatedAtUtc)
            .Skip((p - 1) * ps)
            .Take(ps)
            .ToListAsync(ct);

        var items = await ProjectSummariesAsync(rows, ct);
        return Result<(IReadOnlyList<TripAssignmentSummaryDto>, PaginationMeta)>.Success(
            (items, new PaginationMeta(p, ps, total, p * ps < total)));
    }

    public async Task<Result<(IReadOnlyList<TripAssignmentSummaryDto> Items, PaginationMeta Meta)>> ListAdminAssignmentsAsync(
        string? status,
        bool? exceptionsOnly,
        string? search,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        if (!IsAdminRole())
        {
            return Result<(IReadOnlyList<TripAssignmentSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Execution.Access.AdminRequired", ErrorKind.Forbidden));
        }

        var query = db.LoadAssignments.AsNoTracking().AsQueryable();

        if (exceptionsOnly == true)
        {
            query = query.Where(a => a.HasActiveException);
        }

        if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "All", StringComparison.OrdinalIgnoreCase))
        {
            var trimmed = status.Trim();
            query = query.Where(a => a.ExecutionStatus == trimmed);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var q = search.Trim();
            query = query.Where(a =>
                a.PublicLoadNumber.Contains(q)
                || (a.AssignedDriverName != null && a.AssignedDriverName.Contains(q))
                || (a.AssignedVehiclePlate != null && a.AssignedVehiclePlate.Contains(q)));
        }

        var (p, ps) = PaginationMeta.Normalize(page, pageSize);
        var total = await query.CountAsync(ct);
        var rows = await query
            .OrderByDescending(a => a.HasActiveException)
            .ThenByDescending(a => a.ExecutionStatus == "DeliveryProofPending")
            .ThenByDescending(a => a.UpdatedAtUtc)
            .Skip((p - 1) * ps)
            .Take(ps)
            .ToListAsync(ct);

        var items = await ProjectSummariesAsync(rows, ct);
        return Result<(IReadOnlyList<TripAssignmentSummaryDto>, PaginationMeta)>.Success(
            (items, new PaginationMeta(p, ps, total, p * ps < total)));
    }

    public async Task<Result<TripExecutionDetailDto>> GetExecutionByLoadAsync(
        Guid loadId,
        bool adminView,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (adminView && !IsAdminRole())
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Access.AdminRequired", ErrorKind.Forbidden));
        }

        var awardCtx = await marketplaceGateway.GetAwardContextByLoadAsync(loadId, ct);
        var assignment = await db.LoadAssignments
            .OrderByDescending(a => a.CreatedAtUtc)
            .FirstOrDefaultAsync(a => a.LoadId == loadId, ct);

        if (assignment is null)
        {
            if (awardCtx is null || awardCtx.AwardStatus == "CancelledByReversal")
            {
                return Result<TripExecutionDetailDto>.Failure(
                    new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
            }

            if (!adminView && !IsParty(awardCtx.OwnerAccountId, awardCtx.WinningProviderAccountId))
            {
                return Result<TripExecutionDetailDto>.Failure(
                    new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
            }

            assignment = await EnsureAssignmentInitializedAsync(awardCtx, ct);
        }
        else if (!adminView && !IsParty(assignment.OwnerAccountId, assignment.ProviderAccountId))
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
        }

        return Result<TripExecutionDetailDto>.Success(
            await BuildDetailDtoAsync(assignment, awardCtx, revealOwnerOtp: !adminView && IsOwner(assignment.OwnerAccountId), ct));
    }

    public async Task<Result<ProviderFleetSnapshotDto>> GetMyFleetSnapshotAsync(CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue)
        {
            return Result<ProviderFleetSnapshotDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var snapshot = await fleetResourceReader.GetProviderFleetSnapshotAsync(actor.AccountId.Value, ct);
        return Result<ProviderFleetSnapshotDto>.Success(snapshot);
    }

    public async Task<Result<TripExecutionDetailDto>> AssignDriverAndVehicleAsync(
        Guid loadId,
        AssignDriverVehicleRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue || !actor.ActorUserId.HasValue)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var awardCtx = await marketplaceGateway.GetAwardContextByLoadAsync(loadId, ct);
        if (awardCtx is null || awardCtx.AwardStatus != "ActiveEscrowFunded")
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
        }

        if (awardCtx.WinningProviderAccountId != actor.AccountId.Value)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
        }

        var initialized = await EnsureAssignmentInitializedAsync(awardCtx, ct);

        var normPlate = CapacityCommitment.NormalizePlate(request.VehiclePlate);
        var normPhone = CapacityCommitment.NormalizePhone(request.DriverPhone);
        var providerLockKey = $"exec:capacity:provider:{awardCtx.WinningProviderAccountId:N}";
        var extraLockKeys = new List<string>(2);
        if (request.VehicleId.HasValue) extraLockKeys.Add($"exec:capacity:vehicle:{request.VehicleId.Value:N}");
        if (request.DriverId.HasValue) extraLockKeys.Add($"exec:capacity:driver:{request.DriverId.Value:N}");
        extraLockKeys.Sort(StringComparer.Ordinal);

        var lockOutcome = await db.ExecuteWithAdvisoryLockAsync(
            providerLockKey,
            async innerCt =>
            {
                foreach (var extraKey in extraLockKeys)
                {
                    await db.AcquireAdvisoryLockAsync(extraKey, innerCt);
                }

                var assignment = await db.LoadAssignments
                    .FirstOrDefaultAsync(a => a.AssignmentId == initialized.AssignmentId, innerCt);
                if (assignment is null)
                {
                    return Result<(LoadAssignment Assignment, bool IsReassignment)>.Failure(
                        new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
                }

                if (request.ExpectedVersion.HasValue && assignment.ConcurrencyVersion != request.ExpectedVersion.Value)
                {
                    return Result<(LoadAssignment Assignment, bool IsReassignment)>.Failure(
                        new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
                }

                var nowUtc = timeProvider.GetUtcNow();
                var previousStatus = assignment.ExecutionStatus;
                var isReassignment = assignment.AssignedAtUtc.HasValue;

                var commitment = await db.CapacityCommitments
                    .FirstOrDefaultAsync(c => c.AssignmentId == assignment.AssignmentId, innerCt);

                var effectiveStart = commitment?.WindowStartUtc ?? assignment.PickupWindowStartUtc ?? nowUtc;
                var effectiveEnd = commitment?.WindowEndUtc ?? assignment.DeliveryDeadlineUtc;

                var conflictErr = await CheckResourceOverlapAsync(
                    assignment.AssignmentId,
                    assignment.ProviderAccountId,
                    request.DriverId,
                    request.VehicleId,
                    normPlate,
                    normPhone,
                    effectiveStart,
                    effectiveEnd,
                    innerCt);
                if (conflictErr is not null)
                {
                    return Result<(LoadAssignment Assignment, bool IsReassignment)>.Failure(conflictErr);
                }

                var readiness = new ReadinessChecklistSnapshot(
                    request.VehicleRoadworthyConfirmed,
                    request.CargoSpecMatchedConfirmed,
                    request.PickupContactVerified,
                    request.RouteDocumentsReady,
                    request.DriverFitForDutyConfirmed);

                var assignRes = assignment.AssignDriverAndVehicle(
                    request.DriverId,
                    request.DriverName,
                    request.DriverPhone,
                    request.VehicleId,
                    request.VehiclePlate,
                    request.TruckTypeId,
                    request.Notes,
                    readiness,
                    nowUtc);

                if (!assignRes.IsSuccess)
                {
                    return Result<(LoadAssignment Assignment, bool IsReassignment)>.Failure(assignRes.Error!);
                }

                if (commitment is null)
                {
                    commitment = CapacityCommitment.CommitForAssignment(
                        assignment.AssignmentId,
                        assignment.AwardId,
                        assignment.LoadId,
                        assignment.ProviderAccountId,
                        effectiveStart,
                        effectiveEnd,
                        nowUtc);
                    db.CapacityCommitments.Add(commitment);
                }

                commitment.BindAssignedResources(request.DriverId, request.VehicleId, normPlate, normPhone, nowUtc);

                db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
                    assignment.AssignmentId,
                    assignment.LoadId,
                    isReassignment ? "DriverReassigned" : "DriverAssigned",
                    previousStatus,
                    assignment.ExecutionStatus,
                    actor.ActorUserId,
                    actor.AccountId,
                    "WinningProvider",
                    nowUtc,
                    eventCode: isReassignment ? "REASSIGNED" : "ASSIGNED",
                    eventNotes: $"{assignment.AssignedDriverName} • {assignment.AssignedVehiclePlate}" +
                                (string.IsNullOrWhiteSpace(request.Notes) ? string.Empty : $" — {request.Notes.Trim()}")));

                await db.SaveChangesAsync(innerCt);
                return Result<(LoadAssignment Assignment, bool IsReassignment)>.Success((assignment, isReassignment));
            },
            shouldCommit: res => res.IsSuccess,
            cancellationToken: ct);

        if (!lockOutcome.IsSuccess)
        {
            return Result<TripExecutionDetailDto>.Failure(lockOutcome.Error!);
        }

        var (savedAssignment, savedIsReassignment) = lockOutcome.Value!;

        if (notifications is not null)
        {
            var (ownerPortal, ownerRoute) = ResolveOwnerNotificationTarget(awardCtx?.LoadSource, savedAssignment.LoadId);
            await notifications.PublishAsync(new NotificationPublishRequest(
                PortalScope: ownerPortal,
                RecipientAccountId: savedAssignment.OwnerAccountId,
                RecipientStaffId: null,
                TargetStaffRole: null,
                Category: NotificationCategories.Execution,
                Severity: NotificationSeverities.Info,
                EventCode: "Execution.DriverAssigned",
                TitleAr: savedIsReassignment ? "تم تحديث بيانات السائق والمركبة" : "تم تعيين سائق ومركبة لحمولتك",
                TitleEn: savedIsReassignment ? "Driver & Vehicle Updated" : "Driver & Vehicle Assigned",
                BodyAr: $"السائق: {savedAssignment.AssignedDriverName} • اللوحة: {savedAssignment.AssignedVehiclePlate}. يمكنك متابعة مراحل التنفيذ الآن.",
                BodyEn: $"Driver: {savedAssignment.AssignedDriverName} • Plate: {savedAssignment.AssignedVehiclePlate}. Track execution live now.",
                ActionRoute: ownerRoute,
                EntityType: "Trip",
                EntityId: savedAssignment.AssignmentId,
                DedupeKey: $"exec-driver-assigned:{savedAssignment.AssignmentId:N}:{(savedIsReassignment ? timeProvider.GetUtcNow().ToUnixTimeSeconds() : 0)}"), ct);
        }

        return Result<TripExecutionDetailDto>.Success(
            await BuildDetailDtoAsync(savedAssignment, awardCtx, revealOwnerOtp: false, ct));
    }

    private async Task<DomainError?> CheckResourceOverlapAsync(
        Guid currentAssignmentId,
        Guid providerAccountId,
        Guid? driverId,
        Guid? vehicleId,
        string? normPlate,
        string? normPhone,
        DateTimeOffset windowStartUtc,
        DateTimeOffset? windowEndUtc,
        CancellationToken ct)
    {
        if (!driverId.HasValue && !vehicleId.HasValue && string.IsNullOrEmpty(normPlate) && string.IsNullOrEmpty(normPhone))
        {
            return null;
        }

        var candidates = await db.CapacityCommitments
            .AsNoTracking()
            .Where(c => c.CommitmentStatus == "Committed"
                        && c.AssignmentId != currentAssignmentId
                        && (
                            (vehicleId.HasValue && c.AssignedVehicleId == vehicleId.Value)
                            || (driverId.HasValue && c.AssignedDriverId == driverId.Value)
                            || (!string.IsNullOrEmpty(normPlate)
                                && c.ProviderAccountId == providerAccountId
                                && c.AssignedVehiclePlateNormalized == normPlate)
                            || (!string.IsNullOrEmpty(normPhone)
                                && c.ProviderAccountId == providerAccountId
                                && c.AssignedDriverPhoneNormalized == normPhone)
                        ))
            .Join(
                db.LoadAssignments.AsNoTracking(),
                c => c.AssignmentId,
                a => a.AssignmentId,
                (c, a) => new
                {
                    c.ProviderAccountId,
                    c.AssignedVehicleId,
                    c.AssignedDriverId,
                    c.AssignedVehiclePlateNormalized,
                    c.AssignedDriverPhoneNormalized,
                    c.WindowStartUtc,
                    c.WindowEndUtc,
                    a.PublicLoadNumber,
                })
            .ToListAsync(ct);

        var vehicleConflict = false;
        var driverConflict = false;
        string? conflictRef = null;

        foreach (var row in candidates)
        {
            if (!CapacityCommitment.WindowsOverlap(windowStartUtc, windowEndUtc, row.WindowStartUtc, row.WindowEndUtc))
            {
                continue;
            }

            var hitsVehicle = (vehicleId.HasValue && row.AssignedVehicleId == vehicleId.Value)
                || (!string.IsNullOrEmpty(normPlate)
                    && row.ProviderAccountId == providerAccountId
                    && row.AssignedVehiclePlateNormalized == normPlate);
            var hitsDriver = (driverId.HasValue && row.AssignedDriverId == driverId.Value)
                || (!string.IsNullOrEmpty(normPhone)
                    && row.ProviderAccountId == providerAccountId
                    && row.AssignedDriverPhoneNormalized == normPhone);

            if (!hitsVehicle && !hitsDriver)
            {
                continue;
            }

            vehicleConflict |= hitsVehicle;
            driverConflict |= hitsDriver;
            // Never expose another provider's load number if a shared resource ID ever overlaps across accounts.
            conflictRef ??= row.ProviderAccountId == providerAccountId ? row.PublicLoadNumber : "—";
        }

        if (!vehicleConflict && !driverConflict)
        {
            return null;
        }

        var errorCode = (vehicleConflict, driverConflict) switch
        {
            (true, true) => "Execution.Capacity.VehicleAndDriverConflict",
            (true, false) => "Execution.Capacity.VehicleConflict",
            _ => "Execution.Capacity.DriverConflict",
        };

        return new DomainError(errorCode, ErrorKind.Conflict, null, [conflictRef ?? "—"]);
    }

    public async Task<Result<TripExecutionDetailDto>> AdvanceMilestoneAsync(
        Guid loadId,
        AdvanceMilestoneRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue || !actor.ActorUserId.HasValue)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var target = (request.TargetStatus ?? string.Empty).Trim();
        var nowUtc = timeProvider.GetUtcNow();
        LoadAssignment? assignment = null;
        AdminLoadStatusSyncResult? lockedLoadSync = null;
        Result<bool> stepOutcome;

        try
        {
            stepOutcome = await db.ExecuteWithAdvisoryLockAsync(
                $"exec-assignment:{loadId:N}",
                async token =>
                {
                    assignment = await db.LoadAssignments
                        .OrderByDescending(a => a.CreatedAtUtc)
                        .FirstOrDefaultAsync(a => a.LoadId == loadId, token);
                    if (assignment is null)
                    {
                        return Result<bool>.Failure(
                            new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
                    }

                    if (assignment.ProviderAccountId != actor.AccountId.Value)
                    {
                        return Result<bool>.Failure(
                            new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
                    }

                    if (request.ExpectedVersion.HasValue && assignment.ConcurrencyVersion != request.ExpectedVersion.Value)
                    {
                        return Result<bool>.Failure(
                            new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
                    }

                    var prevStatus = assignment.ExecutionStatus;

                    // Validate domain milestone transition FIRST before any cross-module lock/sync.
                    var advRes = assignment.AdvanceMilestone(target, nowUtc);
                    if (!advRes.IsSuccess)
                    {
                        return Result<bool>.Failure(advRes.Error!);
                    }

                    // For InTransit, transition TransportRequests.loads under its row lock.
                    // SyncLoadStatusAsync unconditionally verifies EscrowFunded status and dispatch documents readiness (1C.1).
                    if (target == "InTransit")
                    {
                        var syncRes = await transportGateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
                            assignment.LoadId,
                            "InTransit",
                            null,
                            actor.ActorUserId,
                            "PartnerDispatcher",
                            "EXECUTION_IN_TRANSIT",
                            "Carrier confirmed cargo loaded and departed pickup."), token);

                        if (!syncRes.IsSuccess)
                        {
                            if (syncRes.Error?.Code == "TransportRequests.Loads.DispatchDocumentsIncomplete")
                            {
                                return Result<bool>.Failure(
                                    new DomainError("Execution.Dispatch.RequiredDocumentsMissing", ErrorKind.Unprocessable, null, syncRes.Error.Args));
                            }
                            return Result<bool>.Failure(syncRes.Error!);
                        }
                        lockedLoadSync = syncRes.Value;
                    }

                    db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
                        assignment.AssignmentId,
                        assignment.LoadId,
                        "StatusChanged",
                        prevStatus,
                        assignment.ExecutionStatus,
                        actor.ActorUserId,
                        actor.AccountId,
                        "WinningProvider",
                        nowUtc,
                        eventCode: target,
                        eventNotes: request.Notes,
                        latitude: request.Latitude,
                        longitude: request.Longitude));

                    // When arriving at dropoff, issue fresh salted SHA-256 Delivery OTP for exclusive owner reveal.
                    if (target == "ArrivedAtDropoff")
                    {
                        var proof = await EnsureDeliveryProofAsync(assignment, nowUtc, token);
                        if (string.IsNullOrWhiteSpace(proof.OtpHashSha256))
                        {
                            IssueFreshOtp(proof, nowUtc);
                            db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
                                assignment.AssignmentId,
                                assignment.LoadId,
                                "OtpGenerated",
                                assignment.ExecutionStatus,
                                assignment.ExecutionStatus,
                                actor.ActorUserId,
                                actor.AccountId,
                                "System",
                                nowUtc,
                                eventCode: "DELIVERY_OTP_ISSUED",
                                eventNotes: "6-digit delivery OTP issued for load owner verification."));
                        }
                    }

                    if (target == "InTransit")
                    {
                        var staleRollbacks = await db.OutboxMessages
                            .Where(m => m.AggregateId == assignment.AssignmentId
                                     && m.EventType == ExecutionOutboxDispatcher.LoadStatusSyncEventType
                                     && (m.MessageStatus == "Pending" || m.MessageStatus == "RetryScheduled"))
                            .ToListAsync(token);
                        foreach (var stale in staleRollbacks)
                        {
                            stale.MarkPublished(nowUtc);
                        }
                    }

                    await db.SaveChangesAsync(token);
                    return Result<bool>.Success(true);
                },
                res => res.IsSuccess,
                ct);
        }
        catch (Exception ex)
        {
            if (lockedLoadSync is not null && lockedLoadSync.PreviousStatus != lockedLoadSync.CurrentStatus && assignment is not null)
            {
                await CompensateInTransitSyncSafeAsync(assignment, lockedLoadSync, actor.ActorUserId, nowUtc, ex);
            }
            throw;
        }

        if (!stepOutcome.IsSuccess || assignment is null)
        {
            if (lockedLoadSync is not null && lockedLoadSync.PreviousStatus != lockedLoadSync.CurrentStatus && assignment is not null)
            {
                await CompensateInTransitSyncSafeAsync(assignment, lockedLoadSync, actor.ActorUserId, nowUtc, null);
            }
            return Result<TripExecutionDetailDto>.Failure(
                stepOutcome.Error ?? new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
        }

        var awardCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(assignment.AwardId, ct);

        if (notifications is not null)
        {
            var (ownerPortal, ownerRoute) = ResolveOwnerNotificationTarget(awardCtx?.LoadSource, assignment.LoadId);
            if (target == "InTransit")
            {
                await notifications.PublishAsync(new NotificationPublishRequest(
                    PortalScope: ownerPortal,
                    RecipientAccountId: assignment.OwnerAccountId,
                    RecipientStaffId: null,
                    TargetStaffRole: null,
                    Category: NotificationCategories.Execution,
                    Severity: NotificationSeverities.Info,
                    EventCode: "Execution.InTransit",
                    TitleAr: "انطلقت شحنتك في الطريق",
                    TitleEn: "Your Shipment Is Now In Transit",
                    BodyAr: "أكد الناقل إتمام التحميل وانطلاق الشاحنة نحو وجهة التفريغ.",
                    BodyEn: "The carrier confirmed cargo loading and departed toward the destination.",
                    ActionRoute: ownerRoute,
                    EntityType: "Trip",
                    EntityId: assignment.AssignmentId,
                    DedupeKey: $"exec-intransit-notif:{assignment.AssignmentId:N}"), ct);
            }
            else if (target == "ArrivedAtDropoff")
            {
                // Security invariant: NEVER embed raw 6-digit OTP digits inside notification text.
                await notifications.PublishAsync(new NotificationPublishRequest(
                    PortalScope: ownerPortal,
                    RecipientAccountId: assignment.OwnerAccountId,
                    RecipientStaffId: null,
                    TargetStaffRole: null,
                    Category: NotificationCategories.Execution,
                    Severity: NotificationSeverities.Critical,
                    EventCode: "Execution.ArrivedAtDropoffOtpReady",
                    TitleAr: "وصلت الشحنة — رمز تأكيد التسليم جاهز",
                    TitleEn: "Shipment Arrived — Delivery OTP Ready",
                    BodyAr: "وصلت الشاحنة إلى نقطة التفريغ. افتح صفحة الحمولة لعرض رمز التسليم المؤقت وتزويد المستلم به بعد المعاينة.",
                    BodyEn: "The truck arrived at dropoff. Open the load page to view the temporary delivery code once cargo is inspected.",
                    ActionRoute: ownerRoute,
                    EntityType: "Trip",
                    EntityId: assignment.AssignmentId,
                    DedupeKey: $"exec-dropoff-otp-ready:{assignment.AssignmentId:N}"), ct);
            }
        }

        return Result<TripExecutionDetailDto>.Success(
            await BuildDetailDtoAsync(assignment, awardCtx, revealOwnerOtp: false, ct));
    }

    public async Task<Result<TripExecutionDetailDto>> ReportExceptionAsync(
        Guid loadId,
        ReportExecutionExceptionRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue || !actor.ActorUserId.HasValue)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (string.IsNullOrWhiteSpace(request.ExceptionCode) || !AllowedExceptionCodes.Contains(request.ExceptionCode.Trim()))
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Milestone.ExceptionCodeRequired", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(request.Summary) || request.Summary.Trim().Length < 5)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Milestone.NotesRequired", ErrorKind.Validation));
        }

        var assignment = await db.LoadAssignments
            .OrderByDescending(a => a.CreatedAtUtc)
            .FirstOrDefaultAsync(a => a.LoadId == loadId, ct);
        if (assignment is null)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
        }

        if (assignment.ProviderAccountId != actor.AccountId.Value)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
        }

        if (assignment.ExecutionStatus is "Completed" or "CancelledByReversal" or "TerminatedByAdmin")
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Milestone.InvalidTransition", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        assignment.RecordException(request.ExceptionCode, request.Summary, nowUtc);
        db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
            assignment.AssignmentId,
            assignment.LoadId,
            "ExceptionReported",
            assignment.ExecutionStatus,
            assignment.ExecutionStatus,
            actor.ActorUserId,
            actor.AccountId,
            "WinningProvider",
            nowUtc,
            eventCode: request.ExceptionCode,
            eventNotes: request.Summary,
            latitude: request.Latitude,
            longitude: request.Longitude));

        await db.SaveChangesAsync(ct);

        var awardCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(assignment.AwardId, ct);

        if (notifications is not null)
        {
            var (ownerPortal, ownerRoute) = ResolveOwnerNotificationTarget(awardCtx?.LoadSource, assignment.LoadId);
            await notifications.PublishBatchAsync(
            [
                new NotificationPublishRequest(
                    PortalScope: ownerPortal,
                    RecipientAccountId: assignment.OwnerAccountId,
                    RecipientStaffId: null,
                    TargetStaffRole: null,
                    Category: NotificationCategories.Execution,
                    Severity: NotificationSeverities.Critical,
                    EventCode: "Execution.ExceptionReported",
                    TitleAr: "تنبيه عارض تشغيلي على الرحلة",
                    TitleEn: "Operational Exception Reported on Trip",
                    BodyAr: "أبلغ الناقل عن عارض تشغيلي أثناء تنفيذ الرحلة. راجع سجل الرحلة والتفاصيل الآن.",
                    BodyEn: "The carrier reported an operational exception during transit. Review the trip timeline now.",
                    ActionRoute: ownerRoute,
                    EntityType: "Trip",
                    EntityId: assignment.AssignmentId,
                    DedupeKey: $"exec-exception:{assignment.AssignmentId:N}:{nowUtc.ToUnixTimeSeconds()}:owner"),
                new NotificationPublishRequest(
                    PortalScope: NotificationPortalScopes.AdminWeb,
                    RecipientAccountId: null,
                    RecipientStaffId: null,
                    TargetStaffRole: NotificationStaffRoles.Admin,
                    Category: NotificationCategories.Execution,
                    Severity: NotificationSeverities.Critical,
                    EventCode: "Execution.ExceptionReported",
                    TitleAr: "عارض تشغيلي عاجل يتطلب متابعة برج التحكم",
                    TitleEn: "Urgent Trip Exception Requires Control Tower Review",
                    BodyAr: "تم تسجيل عارض تشغيلي على رحلة نشطة. افتح برج متابعة التنفيذ للمعالجة.",
                    BodyEn: "An operational exception was logged on an active trip. Open the execution control tower to review.",
                    ActionRoute: $"/operations/loads-marketplace/{assignment.LoadId}",
                    EntityType: "Trip",
                    EntityId: assignment.AssignmentId,
                    DedupeKey: $"exec-exception:{assignment.AssignmentId:N}:{nowUtc.ToUnixTimeSeconds()}:admin"),
            ], ct);
        }

        return Result<TripExecutionDetailDto>.Success(
            await BuildDetailDtoAsync(assignment, awardCtx, revealOwnerOtp: false, ct));
    }

    public async Task<Result<TripExecutionDetailDto>> ResolveExceptionByAdminAsync(
        Guid loadId,
        ResolveExecutionExceptionRequest request,
        CancellationToken ct = default)
    {
        if (!IsAdminRole() || !actor.ActorUserId.HasValue)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Access.AdminRequired", ErrorKind.Forbidden));
        }

        if (string.IsNullOrWhiteSpace(request.ResolutionNotes) || request.ResolutionNotes.Trim().Length < 5)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Milestone.NotesRequired", ErrorKind.Validation));
        }

        var assignment = await db.LoadAssignments
            .OrderByDescending(a => a.CreatedAtUtc)
            .FirstOrDefaultAsync(a => a.LoadId == loadId, ct);
        if (assignment is null)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        assignment.ResolveActiveException(nowUtc);
        db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
            assignment.AssignmentId,
            assignment.LoadId,
            "ExceptionResolved",
            assignment.ExecutionStatus,
            assignment.ExecutionStatus,
            actor.ActorUserId,
            actor.AccountId,
            ResolveAdminActorRole(),
            nowUtc,
            eventCode: "EXCEPTION_RESOLVED",
            eventNotes: request.ResolutionNotes));

        await db.SaveChangesAsync(ct);

        var awardCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(assignment.AwardId, ct);
        return Result<TripExecutionDetailDto>.Success(
            await BuildDetailDtoAsync(assignment, awardCtx, revealOwnerOtp: false, ct));
    }

    public async Task<Result<DeliveryEvidenceFileDto>> UploadEpodFileAsync(
        Guid loadId,
        string originalFileName,
        string declaredMimeType,
        ReadOnlyMemory<byte> content,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue || !actor.ActorUserId.HasValue)
        {
            return Result<DeliveryEvidenceFileDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var assignment = await db.LoadAssignments
            .OrderByDescending(a => a.CreatedAtUtc)
            .FirstOrDefaultAsync(a => a.LoadId == loadId, ct);
        if (assignment is null)
        {
            return Result<DeliveryEvidenceFileDto>.Failure(
                new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
        }

        if (assignment.ProviderAccountId != actor.AccountId.Value && !IsAdminRole())
        {
            return Result<DeliveryEvidenceFileDto>.Failure(
                new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
        }

        if (assignment.ExecutionStatus is not ("ArrivedAtDropoff" or "DeliveryProofPending" or "InTransit"))
        {
            return Result<DeliveryEvidenceFileDto>.Failure(
                new DomainError("Execution.Delivery.NotAtDropoff", ErrorKind.Conflict));
        }

        if (content.Length == 0
            || content.Length > fileStorage.MaxFileSizeBytes
            || !fileStorage.IsAllowedDocumentPayload(content.Span, declaredMimeType, out var normalizedMime, out _))
        {
            return Result<DeliveryEvidenceFileDto>.Failure(
                new DomainError("Execution.Delivery.InvalidFile", ErrorKind.Validation));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var proof = await EnsureDeliveryProofAsync(assignment, nowUtc, ct);
        var fileId = Guid.CreateVersion7();
        var hash = Convert.ToHexString(SHA256.HashData(content.Span));

        var stored = await fileStorage.SaveVerificationDocumentAsync(
            actor.ActorUserId.Value,
            assignment.AssignmentId,
            $"epod_{fileId:N}",
            normalizedMime,
            content,
            ct);

        var fileRef = new DeliveryEvidenceFileRef(
            fileId,
            string.IsNullOrWhiteSpace(originalFileName) ? $"epod-{fileId:N}" : Path.GetFileName(originalFileName.Trim()),
            stored.MimeType,
            stored.SizeBytes,
            stored.StorageKey,
            hash,
            nowUtc,
            actor.ActorUserId.Value,
            LegalHoldActive: false);

        proof.AddEvidenceFile(fileRef, nowUtc);
        db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
            assignment.AssignmentId,
            assignment.LoadId,
            "EpodFileUploaded",
            assignment.ExecutionStatus,
            assignment.ExecutionStatus,
            actor.ActorUserId,
            actor.AccountId,
            IsAdminRole() ? ResolveAdminActorRole() : "WinningProvider",
            nowUtc,
            eventCode: "EPOD_FILE_UPLOADED",
            eventNotes: fileRef.FileName));

        await db.SaveChangesAsync(ct);

        return Result<DeliveryEvidenceFileDto>.Success(new DeliveryEvidenceFileDto(
            fileRef.FileId,
            fileRef.FileName,
            fileRef.MimeType,
            fileRef.FileSizeBytes,
            fileRef.UploadedAtUtc,
            fileRef.LegalHoldActive));
    }

    public async Task<Result<RetrievedFileStream>> DownloadEpodFileAsync(
        Guid loadId,
        Guid fileId,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated)
        {
            return Result<RetrievedFileStream>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var assignment = await db.LoadAssignments
            .AsNoTracking()
            .OrderByDescending(a => a.CreatedAtUtc)
            .FirstOrDefaultAsync(a => a.LoadId == loadId, ct);
        if (assignment is null)
        {
            return Result<RetrievedFileStream>.Failure(
                new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
        }

        if (!IsAdminRole() && !IsParty(assignment.OwnerAccountId, assignment.ProviderAccountId))
        {
            return Result<RetrievedFileStream>.Failure(
                new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
        }

        var proof = await db.DeliveryProofs
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.AssignmentId == assignment.AssignmentId, ct);

        var fileRef = proof?.ParseEvidenceFiles().FirstOrDefault(f => f.FileId == fileId);
        if (fileRef is null)
        {
            return Result<RetrievedFileStream>.Failure(
                new DomainError("Execution.Delivery.FileNotFound", ErrorKind.NotFound));
        }

        var stream = await fileStorage.OpenReadAsync(fileRef.StorageKey, ct);
        if (stream is null)
        {
            return Result<RetrievedFileStream>.Failure(
                new DomainError("Execution.Delivery.FileNotFound", ErrorKind.NotFound));
        }

        return Result<RetrievedFileStream>.Success(new RetrievedFileStream(
            stream.Content,
            fileRef.MimeType,
            fileRef.FileName));
    }

    public async Task<Result<TripExecutionDetailDto>> RegenerateOwnerOtpAsync(
        Guid loadId,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue || !actor.ActorUserId.HasValue)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var assignment = await db.LoadAssignments
            .OrderByDescending(a => a.CreatedAtUtc)
            .FirstOrDefaultAsync(a => a.LoadId == loadId, ct);
        if (assignment is null)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
        }

        if (assignment.OwnerAccountId != actor.AccountId.Value)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
        }

        if (assignment.ExecutionStatus is not ("ArrivedAtDropoff" or "DeliveryProofPending"))
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Delivery.NotAtDropoff", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var proof = await EnsureDeliveryProofAsync(assignment, nowUtc, ct);
        if (proof.EscrowReleaseCommitId.HasValue)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Delivery.AlreadySettled", ErrorKind.Conflict));
        }

        IssueFreshOtp(proof, nowUtc);
        db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
            assignment.AssignmentId,
            assignment.LoadId,
            "OtpRegenerated",
            assignment.ExecutionStatus,
            assignment.ExecutionStatus,
            actor.ActorUserId,
            actor.AccountId,
            "LoadOwner",
            nowUtc,
            eventCode: "DELIVERY_OTP_REGENERATED",
            eventNotes: "Load owner issued a fresh 6-digit delivery confirmation code."));

        await db.SaveChangesAsync(ct);

        var awardCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(assignment.AwardId, ct);
        return Result<TripExecutionDetailDto>.Success(
            await BuildDetailDtoAsync(assignment, awardCtx, revealOwnerOtp: true, ct));
    }

    public async Task<Result<TripExecutionDetailDto>> SubmitDeliveryProofAsync(
        Guid loadId,
        SubmitDeliveryProofRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue || !actor.ActorUserId.HasValue)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        return await db.ExecuteWithAdvisoryLockAsync(
            $"execution:delivery:{loadId:N}",
            async token =>
            {
                var assignment = await db.LoadAssignments
                    .OrderByDescending(a => a.CreatedAtUtc)
                    .FirstOrDefaultAsync(a => a.LoadId == loadId, token);
                if (assignment is null)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
                }

                if (assignment.ProviderAccountId != actor.AccountId.Value)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
                }

                if (assignment.ExecutionStatus == "Completed")
                {
                    var settledCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(assignment.AwardId, token);
                    return Result<TripExecutionDetailDto>.Success(
                        await BuildDetailDtoAsync(assignment, settledCtx, revealOwnerOtp: false, token));
                }

                if (assignment.ExecutionStatus is not ("ArrivedAtDropoff" or "DeliveryProofPending"))
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Delivery.NotAtDropoff", ErrorKind.Conflict));
                }

                var nowUtc = timeProvider.GetUtcNow();
                var proof = await EnsureDeliveryProofAsync(assignment, nowUtc, token);

                if (proof.ParseEvidenceFiles().Count == 0)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Delivery.EvidenceRequired", ErrorKind.Validation));
                }

                var hasOtpCandidate = !string.IsNullOrWhiteSpace(request.OtpCode);
                if (!hasOtpCandidate && !request.SubmitWithoutOtpFallback)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Delivery.OtpRequiredOrFallback", ErrorKind.Validation));
                }

                var settings = (await governancePolicyReader.GetPublishingContextAsync(token)).SystemSettings;
                var awardCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(assignment.AwardId, token);
                if (awardCtx is null)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
                }

                if (hasOtpCandidate)
                {
                    var otpRes = proof.VerifyOtpCode(request.OtpCode!, actor.ActorUserId.Value, nowUtc);
                    if (!otpRes.IsSuccess)
                    {
                        db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
                            assignment.AssignmentId,
                            assignment.LoadId,
                            "OtpFailedAttempt",
                            assignment.ExecutionStatus,
                            assignment.ExecutionStatus,
                            actor.ActorUserId,
                            actor.AccountId,
                            "WinningProvider",
                            nowUtc,
                            eventCode: otpRes.Error!.Code,
                            eventNotes: $"Attempt {proof.OtpAttemptCount}/{proof.OtpMaxAttempts}"));
                        await db.SaveChangesAsync(token);
                        return Result<TripExecutionDetailDto>.Failure(otpRes.Error!);
                    }

                    db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
                        assignment.AssignmentId,
                        assignment.LoadId,
                        "OtpVerified",
                        assignment.ExecutionStatus,
                        assignment.ExecutionStatus,
                        actor.ActorUserId,
                        actor.AccountId,
                        "WinningProvider",
                        nowUtc,
                        eventCode: "OTP_VERIFIED",
                        eventNotes: "Receiver delivery OTP matched salted SHA-256 digest."));
                }

                proof.RecordSubmission(
                    request.ReceiverName,
                    request.ReceiverPhone,
                    request.DeliveryNotes,
                    actor.ActorUserId.Value,
                    verifiedByOtp: hasOtpCandidate,
                    nowUtc,
                    settings.SettlementAutoConfirmHours);

                db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
                    assignment.AssignmentId,
                    assignment.LoadId,
                    "EpodSubmitted",
                    assignment.ExecutionStatus,
                    hasOtpCandidate ? "Delivered" : "DeliveryProofPending",
                    actor.ActorUserId,
                    actor.AccountId,
                    "WinningProvider",
                    nowUtc,
                    eventCode: hasOtpCandidate ? "EPOD_WITH_OTP" : "EPOD_PENDING_SHIPPER",
                    eventNotes: request.DeliveryNotes));

                // Dual-Mode Policy: Valid OTP immediately attempts Single-Payout Escrow Release unless DisputeLocked.
                if (hasOtpCandidate)
                {
                    if (awardCtx.HasOpenDispute || awardCtx.HasActiveReversal)
                    {
                        assignment.MarkDeliveryProofPending(nowUtc);
                        await db.SaveChangesAsync(token);
                        return Result<TripExecutionDetailDto>.Failure(
                            new DomainError("Execution.Delivery.BlockedByDisputeOrReversal", ErrorKind.Conflict));
                    }

                    var idemKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
                        ? $"exec-release:otp:{assignment.AssignmentId:N}"
                        : request.IdempotencyKey.Trim();

                    var releaseRes = await SettleAndCompleteAsync(
                        assignment,
                        proof,
                        awardCtx,
                        finalProofStatus: "VerifiedByOtp",
                        confirmedByActorId: actor.ActorUserId.Value,
                        confirmedByRole: "WinningProvider",
                        idempotencyKey: idemKey,
                        overrideReason: null,
                        nowUtc,
                        token);

                    if (!releaseRes.IsSuccess)
                    {
                        // Persist verified OTP + DeliveryProofPending so progress is never lost if Finance blocks on DisputeLock.
                        assignment.MarkDeliveryProofPending(nowUtc);
                        await db.SaveChangesAsync(token);
                        return Result<TripExecutionDetailDto>.Failure(releaseRes.Error!);
                    }
                }
                else
                {
                    assignment.MarkDeliveryProofPending(nowUtc);
                    await db.SaveChangesAsync(token);

                    if (notifications is not null)
                    {
                        var (ownerPortal, ownerRoute) = ResolveOwnerNotificationTarget(awardCtx.LoadSource, assignment.LoadId);
                        await notifications.PublishAsync(new NotificationPublishRequest(
                            PortalScope: ownerPortal,
                            RecipientAccountId: assignment.OwnerAccountId,
                            RecipientStaffId: null,
                            TargetStaffRole: null,
                            Category: NotificationCategories.Execution,
                            Severity: NotificationSeverities.Warning,
                            EventCode: "Execution.EpodSubmitted",
                            TitleAr: "تم رفع إثبات التسليم بانتظار تأكيدك",
                            TitleEn: "Delivery Proof Uploaded — Confirmation Needed",
                            BodyAr: "رفع شريك النقل مستندات إثبات التسليم (ePOD). يرجى مراجعتها وتأكيد الاستلام لتحرير أجرة النقل.",
                            BodyEn: "The carrier uploaded delivery proof (ePOD). Review the files and confirm receipt to release freight payout.",
                            ActionRoute: ownerRoute,
                            EntityType: "Trip",
                            EntityId: assignment.AssignmentId,
                            DedupeKey: $"exec-epod-pending:{assignment.AssignmentId:N}"), token);
                    }
                }

                if (assignment.ExecutionStatus == "Completed" && notifications is not null)
                {
                    var (ownerPortal, ownerRoute) = ResolveOwnerNotificationTarget(awardCtx.LoadSource, assignment.LoadId);
                    await notifications.PublishBatchAsync(
                    [
                        new NotificationPublishRequest(
                            PortalScope: NotificationPortalScopes.PartnerWeb,
                            RecipientAccountId: assignment.ProviderAccountId,
                            RecipientStaffId: null,
                            TargetStaffRole: null,
                            Category: NotificationCategories.Execution,
                            Severity: NotificationSeverities.Success,
                            EventCode: "Execution.DeliveryConfirmedAndSettled",
                            TitleAr: "تم توثيق التسليم وتحويل أجرة النقل",
                            TitleEn: "Delivery Verified & Freight Payout Released",
                            BodyAr: "تم التحقق من رمز التسليم وإثبات التسليم وتحويل أجرة النقل بالكامل إلى محفظتك.",
                            BodyEn: "Delivery code and ePOD were verified and the freight payout has been released to your wallet.",
                            ActionRoute: $"/execution/{assignment.LoadId}",
                            EntityType: "Trip",
                            EntityId: assignment.AssignmentId,
                            DedupeKey: $"exec-settled:{assignment.AssignmentId:N}:provider"),
                        new NotificationPublishRequest(
                            PortalScope: ownerPortal,
                            RecipientAccountId: assignment.OwnerAccountId,
                            RecipientStaffId: null,
                            TargetStaffRole: null,
                            Category: NotificationCategories.Execution,
                            Severity: NotificationSeverities.Success,
                            EventCode: "Execution.DeliveryConfirmedAndSettled",
                            TitleAr: "اكتمل تسليم حمولتك بنجاح",
                            TitleEn: "Shipment Delivery Completed",
                            BodyAr: "تم توثيق استلام الشحنة وإتمام التسوية المالية للرحلة بنجاح.",
                            BodyEn: "Shipment delivery was verified and the trip financial settlement is complete.",
                            ActionRoute: ownerRoute,
                            EntityType: "Trip",
                            EntityId: assignment.AssignmentId,
                            DedupeKey: $"exec-settled:{assignment.AssignmentId:N}:owner"),
                    ], token);
                }

                return Result<TripExecutionDetailDto>.Success(
                    await BuildDetailDtoAsync(assignment, awardCtx, revealOwnerOtp: false, token));
            },
            shouldCommit: _ => true, // Failed OTP attempt counts must persist inside the transaction.
            ct);
    }

    public async Task<Result<TripExecutionDetailDto>> ConfirmDeliveryByShipperAsync(
        Guid loadId,
        ConfirmShipperDeliveryRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue || !actor.ActorUserId.HasValue)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        return await db.ExecuteWithAdvisoryLockAsync(
            $"execution:delivery:{loadId:N}",
            async token =>
            {
                var assignment = await db.LoadAssignments
                    .OrderByDescending(a => a.CreatedAtUtc)
                    .FirstOrDefaultAsync(a => a.LoadId == loadId, token);
                if (assignment is null)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
                }

                if (assignment.OwnerAccountId != actor.AccountId.Value)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Access.Forbidden", ErrorKind.Forbidden));
                }

                if (assignment.ExecutionStatus == "Completed")
                {
                    var doneCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(assignment.AwardId, token);
                    return Result<TripExecutionDetailDto>.Success(
                        await BuildDetailDtoAsync(assignment, doneCtx, revealOwnerOtp: false, token));
                }

                if (assignment.ExecutionStatus is not ("DeliveryProofPending" or "ArrivedAtDropoff"))
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Delivery.NotPendingConfirmation", ErrorKind.Conflict));
                }

                var awardCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(assignment.AwardId, token);
                if (awardCtx is null)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
                }

                if (awardCtx.HasOpenDispute || awardCtx.HasActiveReversal)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Delivery.BlockedByDisputeOrReversal", ErrorKind.Conflict));
                }

                var nowUtc = timeProvider.GetUtcNow();
                var proof = await EnsureDeliveryProofAsync(assignment, nowUtc, token);

                db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
                    assignment.AssignmentId,
                    assignment.LoadId,
                    "ShipperConfirmedDelivery",
                    assignment.ExecutionStatus,
                    "Completed",
                    actor.ActorUserId,
                    actor.AccountId,
                    "LoadOwner",
                    nowUtc,
                    eventCode: "SHIPPER_CONFIRMED",
                    eventNotes: request.ConfirmationNotes));

                var idemKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
                    ? $"exec-release:shipper:{assignment.AssignmentId:N}"
                    : request.IdempotencyKey.Trim();

                var releaseRes = await SettleAndCompleteAsync(
                    assignment,
                    proof,
                    awardCtx,
                    finalProofStatus: "ConfirmedByShipper",
                    confirmedByActorId: actor.ActorUserId.Value,
                    confirmedByRole: "LoadOwner",
                    idempotencyKey: idemKey,
                    overrideReason: null,
                    nowUtc,
                    token);

                if (!releaseRes.IsSuccess)
                {
                    return Result<TripExecutionDetailDto>.Failure(releaseRes.Error!);
                }

                if (notifications is not null)
                {
                    await notifications.PublishAsync(new NotificationPublishRequest(
                        PortalScope: NotificationPortalScopes.PartnerWeb,
                        RecipientAccountId: assignment.ProviderAccountId,
                        RecipientStaffId: null,
                        TargetStaffRole: null,
                        Category: NotificationCategories.Execution,
                        Severity: NotificationSeverities.Success,
                        EventCode: "Execution.DeliveryConfirmedAndSettled",
                        TitleAr: "أكد الشاحن الاستلام وتم تحويل الأجرة",
                        TitleEn: "Shipper Confirmed Delivery & Payout Released",
                        BodyAr: "أكد الشاحن استلام الشحنة وتم تحويل أجرة النقل إلى محفظتك بنجاح.",
                        BodyEn: "The shipper confirmed delivery and the freight payout was released to your wallet.",
                        ActionRoute: $"/execution/{assignment.LoadId}",
                        EntityType: "Trip",
                        EntityId: assignment.AssignmentId,
                        DedupeKey: $"exec-settled:{assignment.AssignmentId:N}:provider"), token);
                }

                return Result<TripExecutionDetailDto>.Success(
                    await BuildDetailDtoAsync(assignment, awardCtx, revealOwnerOtp: false, token));
            },
            shouldCommit: r => r.IsSuccess,
            ct);
    }

    public async Task<Result<TripExecutionDetailDto>> OverrideDeliveryBySuperAdminAsync(
        Guid loadId,
        AdminDeliveryOverrideRequest request,
        CancellationToken ct = default)
    {
        if (!IsSuperAdmin() || !actor.ActorUserId.HasValue)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Access.SuperAdminRequired", ErrorKind.Forbidden));
        }

        if (string.IsNullOrWhiteSpace(request.OverrideReason) || request.OverrideReason.Trim().Length < 10)
        {
            return Result<TripExecutionDetailDto>.Failure(
                new DomainError("Execution.Delivery.OverrideReasonRequired", ErrorKind.Validation));
        }

        return await db.ExecuteWithAdvisoryLockAsync(
            $"execution:delivery:{loadId:N}",
            async token =>
            {
                var assignment = await db.LoadAssignments
                    .OrderByDescending(a => a.CreatedAtUtc)
                    .FirstOrDefaultAsync(a => a.LoadId == loadId, token);
                if (assignment is null)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
                }

                if (assignment.ExecutionStatus == "Completed")
                {
                    var doneCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(assignment.AwardId, token);
                    return Result<TripExecutionDetailDto>.Success(
                        await BuildDetailDtoAsync(assignment, doneCtx, revealOwnerOtp: false, token));
                }

                var awardCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(assignment.AwardId, token);
                if (awardCtx is null)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Assignment.NotFound", ErrorKind.NotFound));
                }

                if (awardCtx.HasOpenDispute || awardCtx.HasActiveReversal)
                {
                    return Result<TripExecutionDetailDto>.Failure(
                        new DomainError("Execution.Delivery.BlockedByDisputeOrReversal", ErrorKind.Conflict));
                }

                var nowUtc = timeProvider.GetUtcNow();
                var proof = await EnsureDeliveryProofAsync(assignment, nowUtc, token);

                db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
                    assignment.AssignmentId,
                    assignment.LoadId,
                    "AdminDeliveryOverride",
                    assignment.ExecutionStatus,
                    "Completed",
                    actor.ActorUserId,
                    actor.AccountId,
                    "SuperAdmin",
                    nowUtc,
                    eventCode: "SUPERADMIN_DELIVERY_OVERRIDE",
                    eventNotes: request.OverrideReason));

                var idemKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
                    ? $"exec-release:override:{assignment.AssignmentId:N}"
                    : request.IdempotencyKey.Trim();

                var releaseRes = await SettleAndCompleteAsync(
                    assignment,
                    proof,
                    awardCtx,
                    finalProofStatus: "OverriddenBySuperAdmin",
                    confirmedByActorId: actor.ActorUserId.Value,
                    confirmedByRole: "SuperAdmin",
                    idempotencyKey: idemKey,
                    overrideReason: request.OverrideReason,
                    nowUtc,
                    token);

                if (!releaseRes.IsSuccess)
                {
                    return Result<TripExecutionDetailDto>.Failure(releaseRes.Error!);
                }

                if (notifications is not null)
                {
                    var (ownerPortal, ownerRoute) = ResolveOwnerNotificationTarget(awardCtx.LoadSource, assignment.LoadId);
                    await notifications.PublishBatchAsync(
                    [
                        new NotificationPublishRequest(
                            PortalScope: NotificationPortalScopes.PartnerWeb,
                            RecipientAccountId: assignment.ProviderAccountId,
                            RecipientStaffId: null,
                            TargetStaffRole: null,
                            Category: NotificationCategories.Execution,
                            Severity: NotificationSeverities.Success,
                            EventCode: "Execution.DeliveryConfirmedAndSettled",
                            TitleAr: "تم اعتماد التسليم إدارياً وتحويل الأجرة",
                            TitleEn: "Delivery Approved by Admin & Payout Released",
                            BodyAr: "اعتمدت الإدارة العليا تسليم الرحلة وتم تحويل أجرة النقل إلى محفظتك.",
                            BodyEn: "SuperAdmin finalized delivery verification and released the freight payout to your wallet.",
                            ActionRoute: $"/execution/{assignment.LoadId}",
                            EntityType: "Trip",
                            EntityId: assignment.AssignmentId,
                            DedupeKey: $"exec-settled:{assignment.AssignmentId:N}:provider"),
                        new NotificationPublishRequest(
                            PortalScope: ownerPortal,
                            RecipientAccountId: assignment.OwnerAccountId,
                            RecipientStaffId: null,
                            TargetStaffRole: null,
                            Category: NotificationCategories.Execution,
                            Severity: NotificationSeverities.Info,
                            EventCode: "Execution.DeliveryConfirmedAndSettled",
                            TitleAr: "تم اعتماد إغلاق تسليم الحمولة إدارياً",
                            TitleEn: "Shipment Delivery Finalized by Admin",
                            BodyAr: "أكملت الإدارة العليا مراجعة إثبات التسليم وأغلقت الرحلة.",
                            BodyEn: "SuperAdmin completed delivery proof review and finalized the shipment.",
                            ActionRoute: ownerRoute,
                            EntityType: "Trip",
                            EntityId: assignment.AssignmentId,
                            DedupeKey: $"exec-settled:{assignment.AssignmentId:N}:owner"),
                    ], token);
                }

                return Result<TripExecutionDetailDto>.Success(
                    await BuildDetailDtoAsync(assignment, awardCtx, revealOwnerOtp: false, token));
            },
            shouldCommit: r => r.IsSuccess,
            ct);
    }

    public async Task<Result<AdminExecutiveExecutionSummaryDto>> GetAdminExecutiveSummaryAsync(
        CancellationToken ct = default)
    {
        if (!IsAdminRole())
        {
            return Result<AdminExecutiveExecutionSummaryDto>.Failure(
                new DomainError("Execution.Access.AdminRequired", ErrorKind.Forbidden));
        }

        var assignments = await db.LoadAssignments
            .AsNoTracking()
            .Select(a => new { a.AssignmentId, a.ExecutionStatus, a.HasActiveException })
            .ToListAsync(ct);

        static bool IsTerminal(string status) =>
            status is "Completed" or "CancelledByReversal" or "TerminatedByAdmin";

        var activeTrips = assignments.Where(a => !IsTerminal(a.ExecutionStatus)).ToList();
        var activeTripsCount = activeTrips.Count;
        var pendingAssignmentCount = activeTrips.Count(a => a.ExecutionStatus == "PendingAssignment");
        var inTransitCount = activeTrips.Count(a => a.ExecutionStatus != "PendingAssignment");
        var activeExceptionsCount = activeTrips.Count(a => a.HasActiveException);

        var completedIds = assignments
            .Where(a => a.ExecutionStatus == "Completed")
            .Select(a => a.AssignmentId)
            .ToArray();
        var completedTripsCount = completedIds.Length;

        var openClaimsCount = await db.PostClosureClaims
            .AsNoTracking()
            .CountAsync(c => c.ClaimStatus == "Open" || c.ClaimStatus == "UnderInvestigation", ct);

        var heldRatingsCount = await db.TripRatings
            .AsNoTracking()
            .CountAsync(r => r.ModerationStatus == "HeldForModeration", ct);

        var cleanEpodTripsCount = 0;
        var settledByCurrency = new List<CurrencySettlementVolumeDto>();

        if (completedIds.Length > 0)
        {
            var completedProofs = await db.DeliveryProofs
                .AsNoTracking()
                .Where(p => completedIds.Contains(p.AssignmentId))
                .Select(p => new
                {
                    p.ProofStatus,
                    p.ReleasedCurrencyCode,
                    p.ReleasedNetPayoutAmount,
                    p.ReleasedPlatformFeeAmount,
                })
                .ToListAsync(ct);

            cleanEpodTripsCount = completedProofs.Count(p =>
                p.ProofStatus is "VerifiedByOtp" or "ConfirmedByShipper" or "AutoConfirmed");

            settledByCurrency = completedProofs
                .Where(p => !string.IsNullOrWhiteSpace(p.ReleasedCurrencyCode))
                .GroupBy(p => p.ReleasedCurrencyCode!.Trim().ToUpperInvariant())
                .Select(g => new CurrencySettlementVolumeDto(
                    CurrencyCode: g.Key,
                    CompletedTripsCount: g.Count(),
                    TotalAgreedFreightAmount: decimal.Round(
                        g.Sum(x => (x.ReleasedNetPayoutAmount ?? 0m) + (x.ReleasedPlatformFeeAmount ?? 0m)),
                        2,
                        MidpointRounding.AwayFromZero),
                    TotalNetPayoutAmount: decimal.Round(
                        g.Sum(x => x.ReleasedNetPayoutAmount ?? 0m),
                        2,
                        MidpointRounding.AwayFromZero)))
                .OrderBy(x => x.CurrencyCode, StringComparer.Ordinal)
                .ToList();
        }

        decimal? cleanEpodRatePercent = completedTripsCount > 0
            ? decimal.Round((decimal)cleanEpodTripsCount / completedTripsCount * 100m, 1, MidpointRounding.AwayFromZero)
            : null;

        return Result<AdminExecutiveExecutionSummaryDto>.Success(new AdminExecutiveExecutionSummaryDto(
            ActiveTripsCount: activeTripsCount,
            PendingAssignmentCount: pendingAssignmentCount,
            InTransitCount: inTransitCount,
            ActiveExceptionsCount: activeExceptionsCount,
            OpenPostClosureClaimsCount: openClaimsCount,
            HeldRatingsCount: heldRatingsCount,
            CompletedTripsCount: completedTripsCount,
            CleanEpodTripsCount: cleanEpodTripsCount,
            CleanEpodRatePercent: cleanEpodRatePercent,
            SettledByCurrency: settledByCurrency));
    }

    public async Task<Result<CarrierReliabilityDto>> GetCarrierReliabilityAsync(
        Guid providerAccountId,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated)
        {
            return Result<CarrierReliabilityDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        return Result<CarrierReliabilityDto>.Success(await ComputeCarrierReliabilityAsync(providerAccountId, ct));
    }

    internal async Task<CarrierReliabilityDto> ComputeCarrierReliabilityAsync(
        Guid providerAccountId,
        CancellationToken ct)
    {
        var assignments = await db.LoadAssignments
            .AsNoTracking()
            .Where(a => a.ProviderAccountId == providerAccountId
                     && (a.ExecutionStatus == "Completed"
                         || a.ExecutionStatus == "CancelledByReversal"
                         || a.ExecutionStatus == "TerminatedByAdmin")
                     && a.FaultAttribution != "ForceMajeure")
            .Select(a => new { a.AssignmentId, a.ExecutionStatus, a.FaultAttribution })
            .ToListAsync(ct);

        var resolvedCount = assignments.Count;
        var completedIds = assignments.Where(a => a.ExecutionStatus == "Completed").Select(a => a.AssignmentId).ToArray();
        var completedCount = completedIds.Length;
        var providerFaultCancels = assignments.Count(a =>
            a.ExecutionStatus is "CancelledByReversal" or "TerminatedByAdmin"
            && a.FaultAttribution is "Provider" or "Shared");

        var cleanEpodCount = completedIds.Length == 0
            ? 0
            : await db.DeliveryProofs
                .AsNoTracking()
                .CountAsync(p => completedIds.Contains(p.AssignmentId)
                              && (p.ProofStatus == "VerifiedByOtp"
                                  || p.ProofStatus == "ConfirmedByShipper"
                                  || p.ProofStatus == "AutoConfirmed"), ct);

        var faultClaimsCount = await db.PostClosureClaims
            .AsNoTracking()
            .CountAsync(c => c.AgainstAccountId == providerAccountId
                          && (c.LiableParty == "Provider" || c.LiableParty == "Shared")
                          && (c.ClaimStatus == "LiabilityDetermined"
                              || c.ClaimStatus == "CompensationApproved"
                              || c.ClaimStatus == "SettledViaSecurityDeposit"
                              || c.ClaimStatus == "SettledManually"), ct);

        var sufficient = resolvedCount >= MinimumTripsForReliability;
        decimal? completionRate = sufficient && resolvedCount > 0
            ? decimal.Round((decimal)completedCount / resolvedCount * 100m, 1, MidpointRounding.AwayFromZero)
            : null;
        decimal? cleanEpodRate = sufficient && completedCount > 0
            ? decimal.Round((decimal)cleanEpodCount / completedCount * 100m, 1, MidpointRounding.AwayFromZero)
            : null;

        var publishedStars = await db.TripRatings
            .AsNoTracking()
            .Where(r => r.RatedProviderAccountId == providerAccountId && r.ModerationStatus == "Published")
            .Select(r => (int)r.OverallStars)
            .ToListAsync(ct);

        var publishedRatingsCount = publishedStars.Count;
        var isRatingSufficient = publishedRatingsCount >= TripRating.MinimumRatingsForAverage;
        decimal? avgRating = isRatingSufficient && publishedRatingsCount > 0
            ? decimal.Round((decimal)publishedStars.Average(), 2, MidpointRounding.AwayFromZero)
            : null;

        var tier = CarrierReliabilityReader.ResolveTier(sufficient, completionRate, cleanEpodRate);

        return new CarrierReliabilityDto(
            providerAccountId,
            resolvedCount,
            completedCount,
            providerFaultCancels,
            cleanEpodCount,
            faultClaimsCount,
            MinimumTripsForReliability,
            sufficient,
            completionRate,
            cleanEpodRate,
            tier,
            publishedRatingsCount,
            TripRating.MinimumRatingsForAverage,
            isRatingSufficient,
            avgRating);
    }

    private async Task<Result> SettleAndCompleteAsync(
        LoadAssignment assignment,
        DeliveryProof proof,
        AwardExecutionContextDto awardCtx,
        string finalProofStatus,
        Guid confirmedByActorId,
        string confirmedByRole,
        string idempotencyKey,
        string? overrideReason,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var escrowReleaseRes = await financeEscrowGateway.ReleaseEscrowToProviderAsync(
            new ReleaseEscrowToProviderCommand(
                EscrowOperationId: assignment.EscrowOperationId,
                LoadId: assignment.LoadId,
                LoadAwardId: assignment.AwardId,
                WinningProviderAccountId: assignment.ProviderAccountId,
                ReleasedByActorUserId: confirmedByActorId,
                IdempotencyKey: idempotencyKey,
                Notes: overrideReason ?? $"Verified delivery ({finalProofStatus}) for {assignment.PublicLoadNumber}"),
            ct);

        if (!escrowReleaseRes.IsSuccess)
        {
            return Result.Failure(escrowReleaseRes.Error!);
        }

        var released = escrowReleaseRes.Value!;
        proof.MarkSettled(
            finalProofStatus,
            confirmedByActorId,
            confirmedByRole,
            idempotencyKey,
            released.LedgerCommitId,
            released.ProviderNetPayoutAmount,
            released.PlatformFeeAmount,
            released.CurrencyCode,
            nowUtc,
            overrideReason);

        var completeRes = assignment.MarkCompleted(nowUtc);
        if (!completeRes.IsSuccess)
        {
            return completeRes;
        }

        var commitment = await db.CapacityCommitments
            .FirstOrDefaultAsync(c => c.AssignmentId == assignment.AssignmentId, ct);
        commitment?.Release("ReleasedOnCompletion", "Trip completed and escrow released.", nowUtc);

        db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
            assignment.AssignmentId,
            assignment.LoadId,
            "EscrowReleased",
            "Delivered",
            "Completed",
            confirmedByActorId,
            actor.AccountId,
            confirmedByRole,
            nowUtc,
            eventCode: "SINGLE_PAYOUT_RELEASED",
            eventNotes: $"Net payout {released.ProviderNetPayoutAmount:0.##} {released.CurrencyCode} released (commit {released.LedgerCommitId:N})."));

        db.OutboxMessages.Add(ExecutionOutboxMessage.CreatePending(
            ExecutionOutboxDispatcher.LoadStatusSyncEventType,
            "LoadAssignment",
            assignment.AssignmentId,
            JsonSerializer.Serialize(new ExecutionLoadStatusSyncPayload(
                assignment.LoadId,
                "Completed",
                confirmedByActorId,
                confirmedByRole == "SuperAdmin" ? "SuperAdmin" : "System",
                "EXECUTION_COMPLETED",
                $"Delivery verified ({finalProofStatus}) and freight escrow released.")),
            nowUtc,
            idempotencyKey: $"exec-completed-load:{assignment.AssignmentId:N}"));

        db.OutboxMessages.Add(ExecutionOutboxMessage.CreatePending(
            ExecutionOutboxDispatcher.AwardCompleteSyncEventType,
            "LoadAssignment",
            assignment.AssignmentId,
            JsonSerializer.Serialize(new ExecutionAwardCompleteSyncPayload(
                assignment.AwardId,
                nowUtc)),
            nowUtc,
            idempotencyKey: $"exec-completed-award:{assignment.AssignmentId:N}"));

        await db.SaveChangesAsync(ct);

        // Best-effort immediate cross-module sync (Outbox remains crash-safe backstop).
        await transportGateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
            assignment.LoadId,
            "Completed",
            null,
            confirmedByActorId,
            confirmedByRole == "SuperAdmin" ? "SuperAdmin" : "System",
            "EXECUTION_COMPLETED",
            $"Delivery verified ({finalProofStatus}) and freight escrow released."), ct);

        await marketplaceGateway.MarkAwardCompletedAsync(assignment.AwardId, nowUtc, ct);

        return Result.Success();
    }

    private async Task<LoadAssignment> EnsureAssignmentInitializedAsync(
        AwardExecutionContextDto awardCtx,
        CancellationToken ct)
    {
        var existing = await db.LoadAssignments
            .FirstOrDefaultAsync(a => a.AwardId == awardCtx.AwardId, ct);
        if (existing is not null)
        {
            return existing;
        }

        var nowUtc = timeProvider.GetUtcNow();
        var created = LoadAssignment.InitializeForFundedAward(
            awardCtx.LoadId,
            awardCtx.AwardId,
            awardCtx.EscrowOperationId,
            awardCtx.OwnerAccountId,
            awardCtx.WinningProviderAccountId,
            awardCtx.WinningProviderType,
            awardCtx.PublicLoadNumber,
            awardCtx.PickupWindowStartUtc,
            awardCtx.DeliveryDeadlineUtc,
            nowUtc);

        db.LoadAssignments.Add(created);
        db.CapacityCommitments.Add(CapacityCommitment.CommitForAssignment(
            created.AssignmentId,
            created.AwardId,
            created.LoadId,
            created.ProviderAccountId,
            awardCtx.PickupWindowStartUtc ?? nowUtc,
            awardCtx.DeliveryDeadlineUtc,
            nowUtc));
        db.DeliveryProofs.Add(DeliveryProof.CreateInitial(created.AssignmentId, created.LoadId, created.AwardId, nowUtc));
        db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
            created.AssignmentId,
            created.LoadId,
            "AssignmentInitialized",
            null,
            "PendingAssignment",
            actor.ActorUserId,
            actor.AccountId,
            "System",
            nowUtc,
            eventCode: "FUNDED_AWARD_READY",
            eventNotes: $"تم تهيئة تنفيذ الرحلة للحمولة المسندة والممولة {created.PublicLoadNumber}."));

        try
        {
            await db.SaveChangesAsync(ct);
            return created;
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            db.ClearTrackedChanges();
            var raceWinner = await db.LoadAssignments
                .FirstOrDefaultAsync(a => a.AwardId == awardCtx.AwardId, ct);
            if (raceWinner is not null)
            {
                return raceWinner;
            }

            throw;
        }
    }

    private async Task<DeliveryProof> EnsureDeliveryProofAsync(
        LoadAssignment assignment,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var existing = await db.DeliveryProofs.FirstOrDefaultAsync(p => p.AssignmentId == assignment.AssignmentId, ct);
        if (existing is not null) return existing;

        var created = DeliveryProof.CreateInitial(assignment.AssignmentId, assignment.LoadId, assignment.AwardId, nowUtc);
        db.DeliveryProofs.Add(created);
        return created;
    }

    private void IssueFreshOtp(DeliveryProof proof, DateTimeOffset nowUtc)
    {
        var plainOtp = DeliveryProof.GenerateNumericOtp(6);
        var salt = DeliveryProof.GenerateSalt();
        var hash = DeliveryProof.ComputeSaltedOtpHash(plainOtp, salt);
        var protectedPayload = otpProtector.ProtectOtp(plainOtp);
        proof.IssueOtp(hash, salt, protectedPayload, nowUtc, DeliveryProof.DefaultOtpValidityHours);
    }

    private async Task<IReadOnlyList<TripAssignmentSummaryDto>> ProjectSummariesAsync(
        IReadOnlyList<LoadAssignment> rows,
        CancellationToken ct)
    {
        if (rows.Count == 0) return [];

        var accountIds = rows.SelectMany(r => new[] { r.OwnerAccountId, r.ProviderAccountId }).Distinct().ToArray();
        var names = await accountDisplayReader.GetAccountSummariesAsync(accountIds, ct);

        var assignmentIds = rows.Select(r => r.AssignmentId).ToArray();
        var proofsByAssignment = await db.DeliveryProofs
            .AsNoTracking()
            .Where(p => assignmentIds.Contains(p.AssignmentId))
            .ToDictionaryAsync(p => p.AssignmentId, p => p.ProofStatus, ct);

        var result = new List<TripAssignmentSummaryDto>(rows.Count);
        foreach (var row in rows)
        {
            var awardCtx = await marketplaceGateway.GetAwardContextByAwardIdAsync(row.AwardId, ct);
            names.TryGetValue(row.OwnerAccountId, out var ownerDisp);
            names.TryGetValue(row.ProviderAccountId, out var providerDisp);
            proofsByAssignment.TryGetValue(row.AssignmentId, out var proofStatus);

            result.Add(new TripAssignmentSummaryDto(
                row.AssignmentId,
                row.LoadId,
                row.AwardId,
                row.PublicLoadNumber,
                row.OwnerAccountId,
                ownerDisp?.DisplayName ?? row.OwnerAccountId.ToString("N")[..8],
                row.ProviderAccountId,
                providerDisp?.DisplayName ?? row.ProviderAccountId.ToString("N")[..8],
                row.ProviderType,
                row.ExecutionStatus,
                row.AssignedDriverName,
                row.AssignedDriverPhone,
                row.AssignedVehiclePlate,
                row.HasActiveException,
                row.LatestExceptionCode,
                row.LatestExceptionSummary,
                row.LatestExceptionAtUtc,
                proofStatus ?? "NotSubmitted",
                awardCtx?.HasOpenDispute ?? false,
                awardCtx?.HasActiveReversal ?? false,
                awardCtx?.AgreedFreightAmount ?? 0m,
                awardCtx?.EstimatedNetPayoutAmount ?? 0m,
                awardCtx?.CurrencyCode ?? "YER",
                row.PickupWindowStartUtc,
                row.DeliveryDeadlineUtc,
                row.CompletedAtUtc,
                row.ConcurrencyVersion,
                row.UpdatedAtUtc,
                awardCtx?.OriginDisplayAr,
                awardCtx?.OriginDisplayEn,
                awardCtx?.DestinationDisplayAr,
                awardCtx?.DestinationDisplayEn,
                awardCtx?.CargoCategoryAr,
                awardCtx?.CargoCategoryEn,
                awardCtx?.EstimatedTotalWeightKg,
                awardCtx?.TruckSpecAr,
                awardCtx?.TruckSpecEn));
        }

        return result;
    }

    private async Task<TripExecutionDetailDto> BuildDetailDtoAsync(
        LoadAssignment assignment,
        AwardExecutionContextDto? awardCtx,
        bool revealOwnerOtp,
        CancellationToken ct)
    {
        var names = await accountDisplayReader.GetAccountSummariesAsync(
            [assignment.OwnerAccountId, assignment.ProviderAccountId], ct);
        names.TryGetValue(assignment.OwnerAccountId, out var ownerDisp);
        names.TryGetValue(assignment.ProviderAccountId, out var providerDisp);

        var proof = await db.DeliveryProofs
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.AssignmentId == assignment.AssignmentId, ct);

        var events = await db.LoadExecutionEvents
            .AsNoTracking()
            .Where(e => e.AssignmentId == assignment.AssignmentId)
            .OrderBy(e => e.OccurredAtUtc)
            .Select(e => new ExecutionTimelineEventDto(
                e.EventId,
                e.EventType,
                e.FromStatus,
                e.ToStatus,
                e.ActorRole,
                e.EventCode,
                e.EventNotes,
                e.Latitude,
                e.Longitude,
                e.OccurredAtUtc))
            .ToListAsync(ct);

        var claims = await db.PostClosureClaims
            .AsNoTracking()
            .Where(c => c.AssignmentId == assignment.AssignmentId)
            .OrderByDescending(c => c.CreatedAtUtc)
            .ToListAsync(ct);

        var claimDtos = claims.Select(c => new PostClosureClaimDto(
            c.ClaimId,
            c.ClaimCode,
            c.AssignmentId,
            c.LoadId,
            c.AwardId,
            c.PublicLoadNumber,
            c.FiledByAccountId,
            c.FiledByRole,
            c.AgainstAccountId,
            names.TryGetValue(c.FiledByAccountId, out var f) ? f.DisplayName : null,
            names.TryGetValue(c.AgainstAccountId, out var a) ? a.DisplayName : null,
            c.ClaimCategory,
            c.ClaimSummary,
            c.ClaimedAmount,
            c.CurrencyCode,
            c.ParseEvidenceFiles().Select(ef => new DeliveryEvidenceFileDto(
                ef.FileId, ef.FileName, ef.MimeType, ef.FileSizeBytes, ef.UploadedAtUtc, ef.LegalHoldActive)).ToList(),
            c.ClaimStatus,
            c.LegalHoldApplied,
            c.InvestigationNotes,
            c.InvestigatedAtUtc,
            c.LiableParty,
            c.ApprovedCompensationAmount,
            c.SettlementChannel,
            c.SecurityDepositCaseId,
            c.DecisionNotes,
            c.DecidedAtUtc,
            c.ConcurrencyVersion,
            c.CreatedAtUtc,
            c.UpdatedAtUtc)).ToList();

        var reliability = await ComputeCarrierReliabilityAsync(assignment.ProviderAccountId, ct);
        var settings = (await governancePolicyReader.GetPublishingContextAsync(ct)).SystemSettings;
        var nowUtc = timeProvider.GetUtcNow();

        DateTimeOffset? claimDeadline = assignment.CompletedAtUtc.HasValue
            ? assignment.CompletedAtUtc.Value.AddHours(Math.Max(1, settings.DisputeClaimWindowHours))
            : null;
        var canFileClaim = assignment.ExecutionStatus == "Completed"
            && claimDeadline.HasValue
            && nowUtc <= claimDeadline.Value;

        string? ownerOtpCode = null;
        if (revealOwnerOtp
            && proof is not null
            && proof.OtpVerifiedAtUtc is null
            && !proof.OtpLockedAtUtc.HasValue
            && (!proof.OtpExpiresAtUtc.HasValue || nowUtc <= proof.OtpExpiresAtUtc.Value)
            && !string.IsNullOrWhiteSpace(proof.OtpProtectedPayload))
        {
            ownerOtpCode = otpProtector.TryUnprotectOtp(proof.OtpProtectedPayload);
        }

        ReadinessChecklistSnapshot? checklist = null;
        if (!string.IsNullOrWhiteSpace(assignment.ReadinessChecklistJson) && assignment.ReadinessChecklistJson != "{}")
        {
            try { checklist = JsonSerializer.Deserialize<ReadinessChecklistSnapshot>(assignment.ReadinessChecklistJson); }
            catch { checklist = null; }
        }

        var nextMilestone = assignment.ExecutionStatus switch
        {
            "Assigned" => "EnRouteToPickup",
            "EnRouteToPickup" => "ArrivedAtPickup",
            "ArrivedAtPickup" => "LoadingStarted",
            "LoadingStarted" => "InTransit",
            "InTransit" => "ArrivedAtDropoff",
            _ => null,
        };

        var proofDto = proof is not null
            ? new DeliveryProofSummaryDto(
                proof.DeliveryProofId,
                proof.ProofStatus,
                !string.IsNullOrWhiteSpace(proof.OtpHashSha256),
                proof.OtpExpiresAtUtc,
                proof.OtpAttemptCount,
                proof.OtpMaxAttempts,
                proof.OtpLockedAtUtc.HasValue || proof.OtpAttemptCount >= proof.OtpMaxAttempts,
                proof.OtpVerifiedAtUtc.HasValue,
                proof.OtpVerifiedAtUtc,
                ownerOtpCode,
                proof.ReceiverName,
                proof.ReceiverPhone,
                proof.DeliveryNotes,
                proof.ParseEvidenceFiles().Select(ef => new DeliveryEvidenceFileDto(
                    ef.FileId, ef.FileName, ef.MimeType, ef.FileSizeBytes, ef.UploadedAtUtc, ef.LegalHoldActive)).ToList(),
                proof.SubmittedAtUtc,
                proof.ShipperConfirmationDeadlineUtc,
                proof.ConfirmedAtUtc,
                proof.ConfirmedByRole,
                proof.AdminOverrideReason,
                proof.EscrowReleaseCommitId,
                proof.EscrowReleasedAtUtc,
                proof.ReleasedNetPayoutAmount,
                proof.ReleasedPlatformFeeAmount,
                proof.ReleasedCurrencyCode)
            : new DeliveryProofSummaryDto(
                Guid.Empty, "NotSubmitted", false, null, 0, DeliveryProof.DefaultOtpMaxAttempts,
                false, false, null, null, null, null, null, [], null, null, null, null, null,
                null, null, null, null, null);

        var existingRatingEntity = await db.TripRatings
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.AssignmentId == assignment.AssignmentId, ct);

        TripRatingDto? existingRatingDto = existingRatingEntity is null
            ? null
            : new TripRatingDto(
                existingRatingEntity.RatingId,
                existingRatingEntity.AssignmentId,
                existingRatingEntity.LoadId,
                existingRatingEntity.PublicLoadNumber,
                existingRatingEntity.RaterAccountId,
                ownerDisp?.DisplayName,
                existingRatingEntity.RatedProviderAccountId,
                providerDisp?.DisplayName,
                existingRatingEntity.OverallStars,
                existingRatingEntity.OperationalTags,
                existingRatingEntity.CommentText,
                existingRatingEntity.ModerationStatus,
                existingRatingEntity.AutoHeldReason,
                existingRatingEntity.ModerationReason,
                existingRatingEntity.ModeratedAtUtc,
                existingRatingEntity.CreatedAtUtc);

        var canSubmitRating = assignment.ExecutionStatus == "Completed"
            && assignment.CompletedAtUtc.HasValue
            && existingRatingEntity is null
            && IsOwner(assignment.OwnerAccountId)
            && nowUtc <= assignment.CompletedAtUtc.Value.AddDays(TripRating.RatingWindowDays);

        var includeOwnerInternalDetails = IsOwner(assignment.OwnerAccountId) || IsAdminRole();
        var dispatchDocsRes = await transportGateway.VerifyDispatchDocumentsReadinessAsync(
            assignment.LoadId,
            includeOwnerInternalDetails,
            ct);
        var dispatchDocs = dispatchDocsRes.IsSuccess ? dispatchDocsRes.Value : null;

        return new TripExecutionDetailDto(
            assignment.AssignmentId,
            assignment.LoadId,
            assignment.AwardId,
            assignment.EscrowOperationId,
            assignment.PublicLoadNumber,
            assignment.OwnerAccountId,
            ownerDisp?.DisplayName ?? assignment.OwnerAccountId.ToString("N")[..8],
            assignment.ProviderAccountId,
            providerDisp?.DisplayName ?? assignment.ProviderAccountId.ToString("N")[..8],
            assignment.ProviderType,
            assignment.ExecutionStatus,
            nextMilestone,
            assignment.AssignedDriverId,
            assignment.AssignedDriverName,
            assignment.AssignedDriverPhone,
            assignment.AssignedVehicleId,
            assignment.AssignedVehiclePlate,
            assignment.AssignedTruckTypeId,
            assignment.AssignmentNotes,
            checklist,
            assignment.ReadinessConfirmedAtUtc,
            assignment.ReassignmentCount,
            assignment.HasActiveException,
            assignment.LatestExceptionCode,
            assignment.LatestExceptionSummary,
            assignment.LatestExceptionAtUtc,
            awardCtx?.HasOpenDispute ?? false,
            awardCtx?.HasActiveReversal ?? false,
            awardCtx?.AgreedFreightAmount ?? 0m,
            awardCtx?.OwnerFeeAmount ?? 0m,
            awardCtx?.ProviderCommissionAmount ?? 0m,
            awardCtx?.EstimatedNetPayoutAmount ?? 0m,
            awardCtx?.CurrencyCode ?? proof?.ReleasedCurrencyCode ?? "YER",
            assignment.PickupWindowStartUtc,
            assignment.DeliveryDeadlineUtc,
            assignment.AssignedAtUtc,
            assignment.EnRouteAtUtc,
            assignment.ArrivedPickupAtUtc,
            assignment.LoadingStartedAtUtc,
            assignment.DepartedPickupAtUtc,
            assignment.ArrivedDropoffAtUtc,
            assignment.DeliveredAtUtc,
            assignment.CompletedAtUtc,
            claimDeadline,
            canFileClaim,
            assignment.ConcurrencyVersion,
            proofDto,
            reliability,
            events,
            claimDtos,
            canSubmitRating,
            existingRatingDto,
            awardCtx?.OriginDisplayAr,
            awardCtx?.OriginDisplayEn,
            awardCtx?.DestinationDisplayAr,
            awardCtx?.DestinationDisplayEn,
            awardCtx?.CargoCategoryAr,
            awardCtx?.CargoCategoryEn,
            awardCtx?.EstimatedTotalWeightKg,
            awardCtx?.TruckSpecAr,
            awardCtx?.TruckSpecEn,
            dispatchDocs);
    }

    private async Task CompensateInTransitSyncSafeAsync(
        LoadAssignment assignment,
        AdminLoadStatusSyncResult lockedLoadSync,
        Guid? actorUserId,
        DateTimeOffset nowUtc,
        Exception? cause)
    {
        try
        {
            db.ClearTrackedChanges();
            await db.ExecuteWithAdvisoryLockAsync(
                $"exec-assignment:{assignment.LoadId:N}",
                async token =>
                {
                    var liveStatus = await db.LoadAssignments
                        .AsNoTracking()
                        .Where(a => a.AssignmentId == assignment.AssignmentId)
                        .Select(a => a.ExecutionStatus)
                        .FirstOrDefaultAsync(token);

                    if (ExecutionOutboxDispatcher.IsAssignmentPastOrAtInTransit(liveStatus))
                    {
                        logger?.LogInformation(
                            "EXECUTION_IN_TRANSIT_ROLLBACK_SKIPPED_ALREADY_ADVANCED: Assignment {AssignmentId} already at {ExecutionStatus}; skipping rollback for Load {LoadId}.",
                            assignment.AssignmentId,
                            liveStatus,
                            assignment.LoadId);
                        return true;
                    }

                    var needsOutboxFallback = false;
                    try
                    {
                        var rollbackRes = await transportGateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
                            assignment.LoadId,
                            lockedLoadSync.PreviousStatus,
                            lockedLoadSync.DraftVersion,
                            actorUserId,
                            "System",
                            "EXECUTION_IN_TRANSIT_ROLLBACK",
                            "Rolled back load status because Execution milestone commit failed."), token);

                        if (rollbackRes.IsSuccess)
                        {
                            return true;
                        }

                        // Conflict means another legitimate transition already incremented DraftVersion; never overwrite it.
                        if (rollbackRes.Error?.Kind == ErrorKind.Conflict)
                        {
                            logger?.LogWarning(
                                "EXECUTION_IN_TRANSIT_ROLLBACK_SKIPPED_CONFLICT: Load {LoadId} version moved beyond {ExpectedVersion}; leaving newer status untouched.",
                                assignment.LoadId,
                                lockedLoadSync.DraftVersion);
                            return true;
                        }

                        needsOutboxFallback = true;
                        logger?.LogError(
                            "EXECUTION_IN_TRANSIT_ROLLBACK_FAILED: Load {LoadId} rollback returned {ErrorCode}; persisting durable outbox retry.",
                            assignment.LoadId,
                            rollbackRes.Error?.Code ?? "UNKNOWN");
                    }
                    catch (Exception rollbackEx)
                    {
                        needsOutboxFallback = true;
                        logger?.LogError(
                            rollbackEx,
                            cause is null ? "EXECUTION_IN_TRANSIT_ROLLBACK_EXCEPTION" : "EXECUTION_IN_TRANSIT_ROLLBACK_EXCEPTION_AFTER_COMMIT_FAILURE");
                    }

                    if (!needsOutboxFallback)
                    {
                        return true;
                    }

                    var idemKey = $"exec-intransit-rollback:{assignment.AssignmentId:N}:v{lockedLoadSync.DraftVersion}";
                    var exists = await db.OutboxMessages
                        .AnyAsync(m => m.IdempotencyKey == idemKey, token);
                    if (!exists)
                    {
                        db.OutboxMessages.Add(ExecutionOutboxMessage.CreatePending(
                            ExecutionOutboxDispatcher.LoadStatusSyncEventType,
                            "LoadAssignment",
                            assignment.AssignmentId,
                            JsonSerializer.Serialize(new ExecutionLoadStatusSyncPayload(
                                assignment.LoadId,
                                lockedLoadSync.PreviousStatus,
                                actorUserId,
                                "System",
                                "EXECUTION_IN_TRANSIT_ROLLBACK",
                                "Durable retry to roll back load status after Execution milestone commit failure.",
                                ExpectedDraftVersion: lockedLoadSync.DraftVersion)),
                            nowUtc,
                            idempotencyKey: idemKey));
                        await db.SaveChangesAsync(token);
                    }

                    return true;
                },
                _ => true,
                CancellationToken.None);
        }
        catch (Exception outboxEx)
        {
            logger?.LogCritical(
                outboxEx,
                "EXECUTION_IN_TRANSIT_OUTBOX_FALLBACK_FAILED: Load {LoadId} stuck at {CurrentStatus} (expected {PreviousStatus}, version {DraftVersion}); manual reconciliation required.",
                assignment.LoadId,
                lockedLoadSync.CurrentStatus,
                lockedLoadSync.PreviousStatus,
                lockedLoadSync.DraftVersion);
        }
    }

    private static (string PortalScope, string ActionRoute) ResolveOwnerNotificationTarget(
        string? loadSource,
        Guid loadId) =>
        string.Equals(loadSource, "Outbound", StringComparison.OrdinalIgnoreCase)
            ? (NotificationPortalScopes.PartnerWeb, $"/outbound-loads/{loadId}")
            : (NotificationPortalScopes.ShipperWeb, $"/loads/active/{loadId}");

    private bool IsOwner(Guid ownerAccountId) =>
        actor.AccountId.HasValue && actor.AccountId.Value == ownerAccountId;

    private bool IsParty(Guid ownerAccountId, Guid providerAccountId) =>
        actor.AccountId.HasValue
        && (actor.AccountId.Value == ownerAccountId || actor.AccountId.Value == providerAccountId);

    private bool IsAdminRole() =>
        actor.IsAuthenticated && actor.IsInRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.FinanceAdmin);

    private bool IsSuperAdmin() =>
        actor.IsAuthenticated && actor.IsInRole(HamoolaActorRoles.SuperAdmin);

    private string ResolveAdminActorRole() =>
        actor.IsInRole(HamoolaActorRoles.SuperAdmin)
            ? "SuperAdmin"
            : actor.IsInRole(HamoolaActorRoles.FinanceAdmin)
                ? "FinanceAdmin"
                : "Admin";
}
