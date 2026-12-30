namespace Hamoola.Modules.Execution.Domain.Assignments;

/// <summary>
/// C-Lite operational capacity commitment (<c>execution.capacity_commitments</c>, DEC-PROD-008).
/// Prevents double-counting between award commitment and PH06 assignment, and releases on completion/reversal.
/// </summary>
public sealed class CapacityCommitment
{
    private CapacityCommitment() { }

    public Guid CommitmentId { get; private set; }
    public Guid AssignmentId { get; private set; }
    public Guid AwardId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid ProviderAccountId { get; private set; }
    public Guid? AssignedVehicleId { get; private set; }
    public Guid? AssignedDriverId { get; private set; }
    public string CommitmentStatus { get; private set; } = "Committed";
    public DateTimeOffset WindowStartUtc { get; private set; }
    public DateTimeOffset? WindowEndUtc { get; private set; }
    public DateTimeOffset? ReleasedAtUtc { get; private set; }
    public string? ReleaseReason { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static CapacityCommitment CommitForAssignment(
        Guid assignmentId,
        Guid awardId,
        Guid loadId,
        Guid providerAccountId,
        DateTimeOffset windowStartUtc,
        DateTimeOffset? windowEndUtc,
        DateTimeOffset nowUtc) => new()
        {
            CommitmentId = Guid.CreateVersion7(),
            AssignmentId = assignmentId,
            AwardId = awardId,
            LoadId = loadId,
            ProviderAccountId = providerAccountId,
            CommitmentStatus = "Committed",
            WindowStartUtc = windowStartUtc,
            WindowEndUtc = windowEndUtc,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };

    public void BindAssignedResources(Guid? driverId, Guid? vehicleId, DateTimeOffset nowUtc)
    {
        AssignedDriverId = driverId;
        AssignedVehicleId = vehicleId;
        UpdatedAtUtc = nowUtc;
    }

    public void Release(string status, string reason, DateTimeOffset nowUtc)
    {
        if (CommitmentStatus != "Committed")
        {
            return;
        }

        CommitmentStatus = status;
        ReleaseReason = reason.Trim();
        ReleasedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
    }
}
