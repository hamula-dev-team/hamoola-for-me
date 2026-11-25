namespace Hamoola.UserManagement.Domain.Entities;

public sealed class CommercialProfile
{
    public Guid UserProfileId { get; set; }
    public string? CommercialRegistrationNumber { get; set; }
    public string? TaxNumber { get; set; }
    public string? CompanyLegalName { get; set; }
    public string? AuthorizedRepresentativeName { get; set; }
    public string? RepresentativeNationalId { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }
}

