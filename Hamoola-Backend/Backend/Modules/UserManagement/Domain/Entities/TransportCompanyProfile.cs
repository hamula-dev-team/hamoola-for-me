namespace Hamoola.UserManagement.Domain.Entities;

public sealed record TransportCompanyProfile
{
    public Guid UserProfileId { get; set; }
    public string? CommercialRegistrationNumber { get; set; }
    public string? TaxNumber { get; set; }
    public string? FleetOperatorLicenseNumber { get; set; }
    public DateOnly? FleetOperatorLicenseExpiryDate { get; set; }
    public string? AuthorizedManagerName { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }

    public TransportCompanyProfile() { }

    public TransportCompanyProfile(Guid userProfileId)
    {
        UserProfileId = userProfileId;
    }
}
