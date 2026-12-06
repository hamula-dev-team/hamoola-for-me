using Hamoola.Administration.Domain.Enums;

namespace Hamoola.Administration.Domain.Entities;

public sealed class AdminAuditLog
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid PerformedByUserId { get; init; }
    public string PerformedByRole { get; init; } = string.Empty;
    public string Action { get; init; } = string.Empty;
    public string TargetType { get; init; } = string.Empty;
    public string? TargetId { get; init; }
    public string? Details { get; init; }
    public string? MetadataJson { get; init; }
    public string IpAddress { get; init; } = string.Empty;
    public AdminAuditSeverity Severity { get; init; } = AdminAuditSeverity.Info;
    public DateTimeOffset TimestampUtc { get; init; } = DateTimeOffset.UtcNow;
}
