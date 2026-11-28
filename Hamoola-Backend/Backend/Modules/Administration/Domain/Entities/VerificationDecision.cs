using Hamoola.Administration.Domain.Enums;

namespace Hamoola.Administration.Domain.Entities;

public sealed class VerificationDecision
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid CaseId { get; set; }
    public Guid ReviewerId { get; set; }
    public string ReviewerName { get; set; } = string.Empty;
    public VerificationDecisionType DecisionType { get; set; }
    public VerificationProcessingStatus ProcessingStatus { get; set; }
    public string? ReviewNotes { get; set; }
    public DateTimeOffset DecidedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? CompletedAtUtc { get; set; }
    public int RetryCount { get; set; } = 0;
    public string? LastFailureError { get; set; }
    public DateTimeOffset? NextRetryAtUtc { get; set; }
    public bool IsExhausted { get; set; } = false;

    public string? LeaseOwner { get; set; }
    public Guid? LeaseToken { get; set; }
    public DateTimeOffset? LeaseExpiresAtUtc { get; set; }
    public DateTimeOffset? LastAttemptAtUtc { get; set; }
    public Guid? TargetDraftId { get; set; }
    public string? TargetActivityKind { get; set; }
    public uint xmin { get; set; }

    public VerificationCase? Case { get; set; }
    public ICollection<RejectionReasonItem> RejectionReasons { get; set; } = [];
}

