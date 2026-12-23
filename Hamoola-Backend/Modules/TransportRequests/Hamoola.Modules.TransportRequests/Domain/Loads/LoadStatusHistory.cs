namespace Hamoola.Modules.TransportRequests.Domain.Loads;

/// <summary>Append-only audit trail of Load status transitions mapped to <c>transport_requests.load_status_history</c>.</summary>
public sealed class LoadStatusHistory
{
    private LoadStatusHistory() { }

    public Guid HistoryId { get; private set; }
    public Guid LoadId { get; private set; }
    public string? FromStatus { get; private set; }
    public string ToStatus { get; private set; } = null!;
    public Guid? ChangedByAccountId { get; private set; }
    public Guid? ChangedByActorUserId { get; private set; }
    public string ActorRole { get; private set; } = null!;
    public string? ReasonCode { get; private set; }
    public string? ReasonNotes { get; private set; }
    public DateTimeOffset OccurredAtUtc { get; private set; }

    public static LoadStatusHistory RecordTransition(
        Guid loadId,
        string? fromStatus,
        string toStatus,
        Guid? changedByAccountId,
        Guid? changedByActorUserId,
        string? actorRole,
        string? reasonCode,
        string? reasonNotes,
        DateTimeOffset occurredAtUtc)
    {
        var normalizedRole = NormalizeActorRole(actorRole);
        if (changedByAccountId is null && changedByActorUserId is null)
        {
            normalizedRole = "System";
        }

        return new LoadStatusHistory
        {
            HistoryId = Guid.CreateVersion7(),
            LoadId = loadId,
            FromStatus = string.IsNullOrWhiteSpace(fromStatus) ? null : fromStatus.Trim(),
            ToStatus = toStatus.Trim(),
            ChangedByAccountId = changedByAccountId,
            ChangedByActorUserId = changedByActorUserId,
            ActorRole = normalizedRole,
            ReasonCode = string.IsNullOrWhiteSpace(reasonCode) ? null : reasonCode.Trim(),
            ReasonNotes = string.IsNullOrWhiteSpace(reasonNotes) ? null : reasonNotes.Trim(),
            OccurredAtUtc = occurredAtUtc,
        };
    }

    private static string NormalizeActorRole(string? actorRole)
    {
        var role = actorRole?.Trim();
        return role switch
        {
            "ShipperOwner" => "ShipperOwner",
            "PartnerDispatcher" => "PartnerDispatcher",
            "Driver" or "IndependentDriver" or "FleetDriver" => "Driver",
            "Admin" => "Admin",
            "FinanceAdmin" => "FinanceAdmin",
            "SuperAdmin" => "SuperAdmin",
            _ => "System",
        };
    }
}
