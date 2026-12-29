using Hamoola.Modules.Verification.Domain.Enums;

namespace Hamoola.Modules.Verification.Domain.Entities;

public sealed class VerificationRequestSection
{
    private VerificationRequestSection()
    {
    }

    public Guid Id { get; private set; }
    public Guid RequestId { get; private set; }
    public VerificationSectionType SectionType { get; private set; }
    public VerificationSectionStatus Status { get; private set; }
    public string? RejectionReason { get; private set; }
    public string? RejectType { get; private set; }
    public string? RejectionCode { get; private set; }
    public DateTimeOffset? SubmittedAt { get; private set; }
    public Guid? ReviewedByStaffId { get; private set; }
    public DateTimeOffset? ReviewedAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
}
