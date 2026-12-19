namespace Hamoola.Modules.Administration.Domain.Catalogs;

public sealed class AdminAuditLog
{
    private AdminAuditLog() { }

    public Guid AuditId { get; private set; }
    public string ModuleArea { get; private set; } = string.Empty;
    public string TargetEntityType { get; private set; } = string.Empty;
    public Guid TargetEntityId { get; private set; }
    public string ActionCode { get; private set; } = string.Empty;
    public string Summary { get; private set; } = string.Empty;
    public string? Reason { get; private set; }
    public string? PreviousStateJson { get; private set; }
    public string? NewStateJson { get; private set; }
    public Guid ActorUserId { get; private set; }
    public string ActorRole { get; private set; } = string.Empty;
    public string? CorrelationId { get; private set; }
    public DateTimeOffset OccurredAtUtc { get; private set; }

    public static AdminAuditLog Create(
        string moduleArea,
        string targetEntityType,
        Guid targetEntityId,
        string actionCode,
        string summary,
        Guid actorUserId,
        string actorRole,
        DateTimeOffset occurredAtUtc,
        string? reason = null,
        string? previousStateJson = null,
        string? newStateJson = null)
    {
        return new AdminAuditLog
        {
            AuditId = Guid.CreateVersion7(),
            ModuleArea = moduleArea,
            TargetEntityType = targetEntityType,
            TargetEntityId = targetEntityId,
            ActionCode = actionCode,
            Summary = summary,
            Reason = reason,
            PreviousStateJson = previousStateJson,
            NewStateJson = newStateJson,
            ActorUserId = actorUserId,
            ActorRole = actorRole,
            OccurredAtUtc = occurredAtUtc,
        };
    }
}
