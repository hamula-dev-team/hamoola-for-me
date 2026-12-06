namespace Hamoola.UserManagement.Domain.Entities;

public sealed class IndividualMerchantProfile
{
    public Guid UserProfileId { get; set; }
    public string? BusinessName { get; set; }
    public string? CommercialRegistrationNumber { get; set; }
    public string? PrimaryActivityCode { get; set; }
    public string? BusinessActivityName { get; set; }
    public string? IssuingOffice { get; set; }
    public DateOnly? RegistrationDate { get; set; }
    public DateOnly? RenewalOrExpiryDate { get; set; }
    public string? RegisteredAddress { get; set; }
    public string? City { get; set; }
    public string? BusinessDescription { get; set; }
    public string? TaxNumber { get; set; }
    public bool IsCommercialApproved { get; set; }
    public Guid? ApprovedCommercialSnapshotId { get; set; }
    public DateTimeOffset? ApprovedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }
}

