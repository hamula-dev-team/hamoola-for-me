using Hamoola.BuildingBlocks.Contracts.Verification;

namespace Hamoola.UserManagement.Domain.Entities;

public enum CaseIngestionStatus
{
    NotAttempted = 0,
    InProgress = 1,
    Delivered = 2,
    RetryPending = 3,
    Failed = 4
}

public sealed class VerificationRequest
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserProfileId { get; set; }
    public Guid SnapshotId { get; set; }
    public int SubmissionNumber { get; set; }
    public DraftSubjectType? DraftSubjectType { get; set; }
    public string RequestStatus { get; set; } = "Pending";
    public Guid? ReviewerAdminId { get; set; }
    public DateTimeOffset SubmittedAtUtc { get; set; }
    public DateTimeOffset? ClaimedAtUtc { get; set; }
    public DateTimeOffset? DecidedAtUtc { get; set; }
    public string? RejectionReasonSummary { get; set; }
    public CaseIngestionStatus IngestionStatus { get; set; } = CaseIngestionStatus.NotAttempted;
    public Guid? IngestionCaseId { get; set; }
    public int IngestionAttemptCount { get; set; }
    public DateTimeOffset? LastIngestionAttemptAtUtc { get; set; }
    public DateTimeOffset? NextIngestionRetryAtUtc { get; set; }
    public string? LastIngestionError { get; set; }
    public DateTimeOffset? IngestionDeliveredAtUtc { get; set; }
    public string? IngestionLeaseOwner { get; set; }
    public DateTimeOffset? IngestionLeaseExpiresAtUtc { get; set; }
    public int ConcurrencyVersion { get; set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }
    public VerificationSnapshot? Snapshot { get; set; }
}

