using Hamoola.BuildingBlocks.Contracts.Verification;

namespace Hamoola.UserManagement.Domain.Entities;

public sealed class VerificationSnapshot
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserProfileId { get; set; }
    public int SubmissionNumber { get; set; }
    public string AccountType { get; set; } = string.Empty;
    public DraftSubjectType? DraftSubjectType { get; set; }
    public string SnapshotDataPayload { get; set; } = string.Empty;
    public string SnapshotSha256 { get; set; } = string.Empty;
    public DateTimeOffset CapturedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }
    public VerificationRequest? VerificationRequest { get; set; }
    public ICollection<VerificationSnapshotDocument> Documents { get; set; } = [];
}

