using Hamoola.Administration.Domain.Enums;

namespace Hamoola.Administration.Domain.Entities;

public sealed class AdminOverrideOperation
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid CaseId { get; set; }
    public Guid SuperAdminId { get; set; }
    public string SuperAdminName { get; set; } = string.Empty;
    public AdminOverrideType OperationType { get; set; }
    public string Justification { get; set; } = string.Empty;
    public string? DetailsPayload { get; set; }
    public DateTimeOffset ExecutedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public VerificationCase? Case { get; set; }
}

