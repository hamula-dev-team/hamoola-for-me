namespace Hamoola.UserManagement.Domain.Entities;

public sealed class CompanyMerchantProfile
{
    public Guid UserProfileId { get; set; }
    public string? CompanyLegalName { get; set; }
    public string? TradeName { get; set; }
    public string? LegalForm { get; set; }
    public string? CommercialRegistrationNumber { get; set; }
    public string? TaxNumber { get; set; }
    public string? PrimaryActivityCode { get; set; }
    public string? SecondaryActivitySummary { get; set; }
    public string? IssuingOffice { get; set; }
    public DateOnly? RegistrationDate { get; set; }
    public DateOnly? RenewalOrExpiryDate { get; set; }
    public string? Governorate { get; set; }
    public string? RegisteredAddress { get; set; }
    public string? OfficialEmail { get; set; }
    public string? OfficialPhone { get; set; }
    public string? BusinessDescription { get; set; }
    public bool IsCommercialApproved { get; set; }
    public Guid? ApprovedCommercialSnapshotId { get; set; }
    public DateTimeOffset? ApprovedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }
    public AuthorizedRepresentative? Representative { get; set; }
}

