namespace Hamoola.UserManagement.Domain.Entities;

public sealed class IndividualProfile
{
    public Guid UserProfileId { get; set; }
    public string? NationalIdNumber { get; set; }
    public DateOnly? BirthDate { get; set; }
    public string? Nationality { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }
}

