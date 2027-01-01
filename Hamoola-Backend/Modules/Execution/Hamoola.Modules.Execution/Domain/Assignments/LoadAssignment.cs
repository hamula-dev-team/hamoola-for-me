using System.Text.Json;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Execution.Domain.Assignments;

/// <summary>
/// Aggregate root mapped to <c>execution.load_assignments</c> governing PH06-PH08 trip dispatch,
/// 5-point pre-trip readiness, sequential milestones, exceptions, and completion.
/// </summary>
public sealed class LoadAssignment
{
    public static readonly string[] OrderedMilestones =
    [
        "PendingAssignment",
        "Assigned",
        "EnRouteToPickup",
        "ArrivedAtPickup",
        "LoadingStarted",
        "InTransit",
        "ArrivedAtDropoff",
        "DeliveryProofPending",
        "Delivered",
        "Completed",
    ];

    private LoadAssignment() { }

    public Guid AssignmentId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid AwardId { get; private set; }
    public Guid EscrowOperationId { get; private set; }
    public Guid OwnerAccountId { get; private set; }
    public Guid ProviderAccountId { get; private set; }
    public string ProviderType { get; private set; } = string.Empty;
    public string PublicLoadNumber { get; private set; } = string.Empty;

    public string ExecutionStatus { get; private set; } = "PendingAssignment";

    public Guid? AssignedDriverId { get; private set; }
    public string? AssignedDriverName { get; private set; }
    public string? AssignedDriverPhone { get; private set; }
    public Guid? AssignedVehicleId { get; private set; }
    public string? AssignedVehiclePlate { get; private set; }
    public Guid? AssignedTruckTypeId { get; private set; }
    public string? AssignmentNotes { get; private set; }
    public string ReadinessChecklistJson { get; private set; } = "{}";
    public DateTimeOffset? ReadinessConfirmedAtUtc { get; private set; }
    public int ReassignmentCount { get; private set; }

    public bool HasActiveException { get; private set; }
    public string? LatestExceptionCode { get; private set; }
    public string? LatestExceptionSummary { get; private set; }
    public DateTimeOffset? LatestExceptionAtUtc { get; private set; }

    public DateTimeOffset? PickupWindowStartUtc { get; private set; }
    public DateTimeOffset? DeliveryDeadlineUtc { get; private set; }
    public DateTimeOffset? AssignedAtUtc { get; private set; }
    public DateTimeOffset? EnRouteAtUtc { get; private set; }
    public DateTimeOffset? ArrivedPickupAtUtc { get; private set; }
    public DateTimeOffset? LoadingStartedAtUtc { get; private set; }
    public DateTimeOffset? DepartedPickupAtUtc { get; private set; }
    public DateTimeOffset? ArrivedDropoffAtUtc { get; private set; }
    public DateTimeOffset? DeliveredAtUtc { get; private set; }
    public DateTimeOffset? CompletedAtUtc { get; private set; }

    public string FaultAttribution { get; private set; } = "None";
    public int ConcurrencyVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static LoadAssignment InitializeForFundedAward(
        Guid loadId,
        Guid awardId,
        Guid escrowOperationId,
        Guid ownerAccountId,
        Guid providerAccountId,
        string providerType,
        string publicLoadNumber,
        DateTimeOffset? pickupWindowStartUtc,
        DateTimeOffset? deliveryDeadlineUtc,
        DateTimeOffset nowUtc) => new()
        {
            AssignmentId = Guid.CreateVersion7(),
            LoadId = loadId,
            AwardId = awardId,
            EscrowOperationId = escrowOperationId,
            OwnerAccountId = ownerAccountId,
            ProviderAccountId = providerAccountId,
            ProviderType = providerType,
            PublicLoadNumber = publicLoadNumber,
            ExecutionStatus = "PendingAssignment",
            PickupWindowStartUtc = pickupWindowStartUtc,
            DeliveryDeadlineUtc = deliveryDeadlineUtc,
            ReadinessChecklistJson = "{}",
            FaultAttribution = "None",
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };

    public Result AssignDriverAndVehicle(
        Guid? driverId,
        string driverName,
        string driverPhone,
        Guid? vehicleId,
        string vehiclePlate,
        Guid? truckTypeId,
        string? notes,
        ReadinessChecklistSnapshot readiness,
        DateTimeOffset nowUtc)
    {
        if (ExecutionStatus is not ("PendingAssignment" or "Assigned" or "EnRouteToPickup" or "ArrivedAtPickup"))
        {
            return Result.Failure(
                new DomainError("Execution.Assignment.CannotReassignAfterPickup", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(driverName)
            || string.IsNullOrWhiteSpace(driverPhone)
            || string.IsNullOrWhiteSpace(vehiclePlate))
        {
            return Result.Failure(
                new DomainError("Execution.Assignment.DriverAndVehicleRequired", ErrorKind.Validation));
        }

        if (!readiness.IsAllConfirmed)
        {
            return Result.Failure(
                new DomainError("Execution.Assignment.ReadinessIncomplete", ErrorKind.Validation));
        }

        var isReassignment = AssignedAtUtc.HasValue;
        AssignedDriverId = driverId;
        AssignedDriverName = driverName.Trim();
        AssignedDriverPhone = driverPhone.Trim();
        AssignedVehicleId = vehicleId;
        AssignedVehiclePlate = vehiclePlate.Trim();
        AssignedTruckTypeId = truckTypeId;
        AssignmentNotes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim();
        ReadinessChecklistJson = JsonSerializer.Serialize(readiness);
        ReadinessConfirmedAtUtc = nowUtc;

        if (isReassignment)
        {
            ReassignmentCount++;
        }
        else
        {
            AssignedAtUtc = nowUtc;
            ExecutionStatus = "Assigned";
        }

        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result AdvanceMilestone(string targetStatus, DateTimeOffset nowUtc)
    {
        var allowedNext = ExecutionStatus switch
        {
            "Assigned" => "EnRouteToPickup",
            "EnRouteToPickup" => "ArrivedAtPickup",
            "ArrivedAtPickup" => "LoadingStarted",
            "LoadingStarted" => "InTransit",
            "InTransit" => "ArrivedAtDropoff",
            _ => null,
        };

        if (allowedNext is null || !string.Equals(allowedNext, targetStatus, StringComparison.Ordinal))
        {
            return Result.Failure(
                new DomainError("Execution.Milestone.InvalidTransition", ErrorKind.Conflict));
        }

        ExecutionStatus = targetStatus;
        switch (targetStatus)
        {
            case "EnRouteToPickup": EnRouteAtUtc = nowUtc; break;
            case "ArrivedAtPickup": ArrivedPickupAtUtc = nowUtc; break;
            case "LoadingStarted": LoadingStartedAtUtc = nowUtc; break;
            case "InTransit": DepartedPickupAtUtc = nowUtc; break;
            case "ArrivedAtDropoff": ArrivedDropoffAtUtc = nowUtc; break;
        }

        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result MarkDeliveryProofPending(DateTimeOffset nowUtc)
    {
        if (ExecutionStatus is not ("ArrivedAtDropoff" or "DeliveryProofPending"))
        {
            return Result.Failure(
                new DomainError("Execution.Delivery.NotAtDropoff", ErrorKind.Conflict));
        }

        ExecutionStatus = "DeliveryProofPending";
        DeliveredAtUtc ??= nowUtc;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result MarkCompleted(DateTimeOffset nowUtc)
    {
        if (ExecutionStatus == "Completed")
        {
            return Result.Success();
        }

        if (ExecutionStatus is not ("ArrivedAtDropoff" or "DeliveryProofPending" or "Delivered" or "InTransit"))
        {
            return Result.Failure(
                new DomainError("Execution.Milestone.InvalidTransition", ErrorKind.Conflict));
        }

        DeliveredAtUtc ??= nowUtc;
        CompletedAtUtc = nowUtc;
        ExecutionStatus = "Completed";
        HasActiveException = false;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public void RecordException(string code, string summary, DateTimeOffset nowUtc)
    {
        HasActiveException = true;
        LatestExceptionCode = code.Trim();
        LatestExceptionSummary = summary.Trim();
        LatestExceptionAtUtc = nowUtc;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void ResolveActiveException(DateTimeOffset nowUtc)
    {
        HasActiveException = false;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void SetFaultAttribution(string attribution, DateTimeOffset nowUtc)
    {
        FaultAttribution = attribution;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void CancelByReversalOrAdmin(string targetStatus, DateTimeOffset nowUtc)
    {
        if (ExecutionStatus is "Completed" or "CancelledByReversal" or "TerminatedByAdmin")
        {
            return;
        }

        ExecutionStatus = targetStatus == "CancelledByReversal" ? "CancelledByReversal" : "TerminatedByAdmin";
        HasActiveException = false;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }
}

public sealed record ReadinessChecklistSnapshot(
    bool VehicleRoadworthyConfirmed,
    bool CargoSpecMatchedConfirmed,
    bool PickupContactVerified,
    bool RouteDocumentsReady,
    bool DriverFitForDutyConfirmed)
{
    public bool IsAllConfirmed =>
        VehicleRoadworthyConfirmed
        && CargoSpecMatchedConfirmed
        && PickupContactVerified
        && RouteDocumentsReady
        && DriverFitForDutyConfirmed;
}
