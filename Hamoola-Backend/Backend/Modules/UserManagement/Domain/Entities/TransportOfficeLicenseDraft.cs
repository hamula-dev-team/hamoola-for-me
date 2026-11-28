namespace Hamoola.UserManagement.Domain.Entities;

public sealed class TransportOfficeLicenseDraft
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserProfileId { get; set; }
    public TransportOfficeActivityKind ActivityKind { get; set; }
    public string DraftStatus { get; set; } = "Draft";
    public int EditVersion { get; set; } = 1;
    public Guid SubmissionCycleId { get; set; } = Guid.NewGuid();
    public string? LicensePayload { get; set; }
    public DateTimeOffset? LastActivityAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }
}

