namespace Hamoola.UserManagement.Domain.Entities;

public sealed class DriverLicenseDraft
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserProfileId { get; set; }
    public string DraftStatus { get; set; } = "Draft";
    public string? LicenseNumber { get; set; }
    public DriverLicenseType? LicenseType { get; set; }
    public DateOnly? IssueDate { get; set; }
    public DateOnly? ExpiryDate { get; set; }
    public string? IssuingAuthority { get; set; }
    public int EditVersion { get; set; } = 1;
    public DateTimeOffset LastActivityAtUtc { get; set; }
    public DateTimeOffset? FrozenAtUtc { get; set; }
    public DateTimeOffset? ResumedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public int ConcurrencyVersion { get; set; } = 1;

    public UserProfile? UserProfile { get; set; }
}
