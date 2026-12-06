using Hamoola.Administration.Domain.Enums;

namespace Hamoola.Administration.Domain.Entities;

public sealed class DocumentAuditRecord
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid CaseId { get; set; }
    public Guid DocumentId { get; set; }
    public Guid ReviewerId { get; set; }
    public DocumentAuditStatus Status { get; set; } = DocumentAuditStatus.PendingReview;
    public string? ReasonCode { get; set; }
    public string? ReviewerNotes { get; set; }
    public DateTimeOffset AuditedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public VerificationCase? Case { get; set; }
}

