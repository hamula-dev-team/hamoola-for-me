namespace Hamoola.UserManagement.Domain.Entities;

public sealed class UserProfileDraft
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserProfileId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string DraftStatus { get; set; } = "Draft";
    public string? CommonIdentityPayload { get; set; }
    public string? SpecializedPayload { get; set; }
    public int EditVersion { get; set; } = 1;
    public string? CommercialPayload { get; set; }
    public string? CommercialDraftStatus { get; set; }
    public int CommercialEditVersion { get; set; } = 1;
    public DateTimeOffset? CommercialLastActivityAtUtc { get; set; }
    public DateTimeOffset? CommercialUpdatedAtUtc { get; set; }
    public string? OfficeFoundationPayload { get; set; }
    public string? OfficeFoundationDraftStatus { get; set; }
    public int OfficeFoundationEditVersion { get; set; } = 1;
    public Guid? OfficeFoundationSubmissionCycleId { get; set; }
    public DateTimeOffset? OfficeFoundationLastActivityAtUtc { get; set; }
    public DateTimeOffset? OfficeFoundationUpdatedAtUtc { get; set; }
    public DateTimeOffset LastActivityAtUtc { get; set; }
    public DateTimeOffset? FrozenAtUtc { get; set; }
    public DateTimeOffset? ResumedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }
}

