namespace Hamoola.UserManagement.Domain.Entities;

public sealed record TransportOfficeProfile
{
    public Guid UserProfileId { get; set; }
    public string? CommercialRegistrationNumber { get; set; }
    public string? BrokerLicenseNumber { get; set; }
    public DateOnly? BrokerLicenseExpiryDate { get; set; }
    public string? OfficeManagerName { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }

    public TransportOfficeProfile() { }

    public TransportOfficeProfile(Guid userProfileId)
    {
        UserProfileId = userProfileId;
    }
}

