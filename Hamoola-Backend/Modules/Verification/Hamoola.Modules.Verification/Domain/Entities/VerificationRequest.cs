using Hamoola.Modules.Verification.Domain.Enums;

namespace Hamoola.Modules.Verification.Domain.Entities;

public sealed class VerificationRequest
{
    private VerificationRequest()
    {
    }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public Guid PortalAccountId { get; private set; }
    public VerificationRequestType RequestType { get; private set; }
    public Guid? SubmissionGroupId { get; private set; }
    public short AttemptNumber { get; private set; }
    public VerificationRequestStatus Status { get; private set; }
    public DateTimeOffset? SubmittedAt { get; private set; }
    public Guid? ReviewedByStaffId { get; private set; }
    public DateTimeOffset? ReviewedAt { get; private set; }
    public string? RejectionReason { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public Guid? AssignedStaffId { get; private set; }
    public DateTimeOffset? AssignedAt { get; private set; }
    public DateTimeOffset? AssignmentExpiresAt { get; private set; }
    public int AssignmentVersion { get; private set; }
    public string? ReviewDraftData { get; private set; }
    public string? ReviewDraftNotes { get; private set; }
    public uint RowVersion { get; private set; }

    public static VerificationRequest CreateDraft(
        Guid id,
        Guid userId,
        Guid portalAccountId,
        VerificationRequestType requestType,
        DateTimeOffset nowUtc)
    {
        return new VerificationRequest
        {
            Id = id,
            UserId = userId,
            PortalAccountId = portalAccountId,
            RequestType = requestType,
            AttemptNumber = 1,
            Status = VerificationRequestStatus.Draft,
            CreatedAt = nowUtc,
            UpdatedAt = nowUtc
        };
    }

    public void MarkSubmitted(DateTimeOffset submittedAtUtc)
    {
        Status = VerificationRequestStatus.Submitted;
        SubmittedAt = submittedAtUtc;
        ReviewedByStaffId = null;
        ReviewedAt = null;
        RejectionReason = null;
        UpdatedAt = submittedAtUtc;
    }
}
