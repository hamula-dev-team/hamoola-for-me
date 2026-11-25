using Hamoola.Administration.Domain.Enums;
using Hamoola.BuildingBlocks.Contracts.Verification;

namespace Hamoola.Administration.Domain.Entities;

public sealed class VerificationCase
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid VerificationRequestId { get; set; }
    public Guid UserId { get; set; }
    public Guid UserProfileId { get; set; }
    public Guid SnapshotId { get; set; }
    public string AccountType { get; set; } = string.Empty;
    public DraftSubjectType? DraftSubjectType { get; set; }
    public Guid? VehicleCombinationId { get; set; }
    public int SubmissionNumber { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public VerificationCaseStatus Status { get; set; } = VerificationCaseStatus.Open;
    public Guid? ActiveClaimId { get; set; }
    public DateTimeOffset SubmittedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? CompletedAtUtc { get; set; }
    public DateTimeOffset? LastReopenedAtUtc { get; set; }
    public int ReopenCount { get; set; } = 0;
    public uint ConcurrencyVersion { get; set; } = 1;

    public ICollection<VerificationClaim> Claims { get; set; } = [];
    public ICollection<VerificationDecision> Decisions { get; set; } = [];
    public ICollection<DocumentAuditRecord> DocumentAudits { get; set; } = [];
    public ICollection<AdminOverrideOperation> OverrideOperations { get; set; } = [];
}

