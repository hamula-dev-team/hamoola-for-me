namespace Hamoola.Modules.Verification.Domain.Entities;

public sealed class AuditEvent
{
    private AuditEvent()
    {
    }

    public Guid Id { get; private set; }
    public Guid RequestId { get; private set; }
    public string? SectionCode { get; private set; }
    public string EventType { get; private set; } = string.Empty;
    public string ActorType { get; private set; } = string.Empty;
    public Guid? ActorId { get; private set; }
    public string Payload { get; private set; } = "{}";
    public DateTimeOffset CreatedAt { get; private set; }
}
