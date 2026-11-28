using Hamoola.BuildingBlocks.Contracts.Verification;

namespace Hamoola.TransportResources.Domain.Entities;

public sealed class VehicleVerificationRequest
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid VehicleDraftId { get; set; }
    public Guid OwnerUserProfileId { get; set; }
    public Guid SnapshotId { get; set; }
    public Guid? VehicleCombinationId { get; set; }
    public int SubmissionNumber { get; set; }
    public DraftSubjectType DraftSubjectType { get; set; }
    public string RequestStatus { get; set; } = "Submitted";
    public Guid? ReviewerAdminId { get; set; }
    public DateTimeOffset? DecidedAtUtc { get; set; }
    public string? RejectionReasonSummary { get; set; }
    public string IngestionStatus { get; set; } = "NotAttempted";
    public Guid? IngestionCaseId { get; set; }
    public int IngestionAttemptCount { get; set; }
    public string? LastIngestionError { get; set; }
    public DateTimeOffset SubmittedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public VehicleVerificationSnapshot? Snapshot { get; set; }
}

