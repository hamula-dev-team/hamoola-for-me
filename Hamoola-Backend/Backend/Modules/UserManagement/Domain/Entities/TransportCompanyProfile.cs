namespace Hamoola.UserManagement.Domain.Entities;

/// <summary>
/// Aggregate root representing a verified Transport Company profile, its foundation identity,
/// and associated activity licenses.
/// </summary>
public sealed class TransportCompanyProfile
{
    public Guid UserProfileId { get; set; }
    public Guid? LegalFormId { get; set; }
    public string? CompanyNameAr { get; set; }
    public string? CompanyNameEn { get; set; }
    public string? CommercialRegistrationNumber { get; set; }
    public string? TaxNumber { get; set; }
    public Guid? FoundationDocumentId { get; set; }
    public bool IsFoundationApproved { get; set; }
    public TransportCompanyAccountVerificationStatus AccountVerificationStatus { get; set; } = TransportCompanyAccountVerificationStatus.PendingIdentity;
    public TransportCompanyActivityKind[] SelectedActivityKinds { get; set; } = [];

    // Legacy fields retained for backward compatibility
    public string? FleetOperatorLicenseNumber { get; set; }
    public DateOnly? FleetOperatorLicenseExpiryDate { get; set; }
    public string? AuthorizedManagerName { get; set; }

    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public uint xmin { get; set; }

    // Navigation
    public UserProfile? UserProfile { get; set; }
    public CompanyLegalFormCatalog? LegalForm { get; set; }
    public VerificationDocument? FoundationDocument { get; set; }
    public ICollection<TransportCompanyLicense> Licenses { get; set; } = [];
    public ICollection<TransportCompanyLicenseDraft> LicenseDrafts { get; set; } = [];
    public ICollection<TransportCompanyFoundationDraft> FoundationDrafts { get; set; } = [];

    public TransportCompanyProfile() { }

    public TransportCompanyProfile(Guid userProfileId)
    {
        UserProfileId = userProfileId;
    }
}
