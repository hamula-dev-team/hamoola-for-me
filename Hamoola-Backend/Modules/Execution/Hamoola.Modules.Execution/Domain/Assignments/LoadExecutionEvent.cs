namespace Hamoola.Modules.Execution.Domain.Assignments;

/// <summary>
/// Append-only execution timeline &amp; audit event mapped to <c>execution.load_execution_events</c>.
/// Protected against UPDATE/DELETE by PostgreSQL trigger <c>trg_execution_events_append_only</c>.
/// </summary>
public sealed class LoadExecutionEvent
{
    private LoadExecutionEvent() { }

    public Guid EventId { get; private set; }
    public Guid AssignmentId { get; private set; }
    public Guid LoadId { get; private set; }
    public string EventType { get; private set; } = string.Empty;
    public string? FromStatus { get; private set; }
    public string? ToStatus { get; private set; }
    public Guid? ActorUserId { get; private set; }
    public Guid? ActorAccountId { get; private set; }
    public string ActorRole { get; private set; } = "System";
    public string? EventCode { get; private set; }
    public string? EventNotes { get; private set; }
    public decimal? Latitude { get; private set; }
    public decimal? Longitude { get; private set; }
    public string MetadataJson { get; private set; } = "{}";
    public DateTimeOffset OccurredAtUtc { get; private set; }

    public static LoadExecutionEvent Record(
        Guid assignmentId,
        Guid loadId,
        string eventType,
        string? fromStatus,
        string? toStatus,
        Guid? actorUserId,
        Guid? actorAccountId,
        string actorRole,
        DateTimeOffset occurredAtUtc,
        string? eventCode = null,
        string? eventNotes = null,
        decimal? latitude = null,
        decimal? longitude = null,
        string? metadataJson = null) => new()
        {
            EventId = Guid.CreateVersion7(),
            AssignmentId = assignmentId,
            LoadId = loadId,
            EventType = eventType,
            FromStatus = fromStatus,
            ToStatus = toStatus,
            ActorUserId = actorUserId,
            ActorAccountId = actorAccountId,
            ActorRole = actorRole,
            EventCode = string.IsNullOrWhiteSpace(eventCode) ? null : eventCode.Trim(),
            EventNotes = string.IsNullOrWhiteSpace(eventNotes) ? null : eventNotes.Trim(),
            Latitude = latitude,
            Longitude = longitude,
            MetadataJson = string.IsNullOrWhiteSpace(metadataJson) ? "{}" : metadataJson,
            OccurredAtUtc = occurredAtUtc,
        };
}
