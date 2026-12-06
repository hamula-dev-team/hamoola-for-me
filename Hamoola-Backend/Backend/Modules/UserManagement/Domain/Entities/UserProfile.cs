namespace Hamoola.UserManagement.Domain.Entities;

public enum UserProfileType
{
    Customer,
    IndividualMerchant,
    CompanyMerchant,
    Driver,
    TransportOffice,
    TransportCompany
}

public sealed class UserProfile
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserId { get; init; }
    public string FullName { get; set; } = string.Empty;
    public UserAccountType AccountType { get; init; }
    public UserProfileType ProfileType { get; init; }
    public string VerificationStatus { get; set; } = "Unverified";
    public int VerifiedVersion { get; set; } = 0;
    public string? OfficialIdentityPayload { get; set; }
    public int OfficialIdentityVersion { get; set; } = 0;
    public bool IsIdentityApproved { get; set; } = false;
    public Guid? ApprovedIdentitySnapshotId { get; set; }
    public DateTimeOffset? ApprovedAtUtc { get; set; }
    public IdentityProfileData? IdentityData { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    // Navigation properties
    public UserProfileDraft? Draft { get; set; }
    public IndividualProfile? IndividualProfile { get; set; }
    public IndividualMerchantProfile? IndividualMerchantProfile { get; set; }
    public CompanyMerchantProfile? CompanyMerchantProfile { get; set; }
    public DriverProfile? DriverProfile { get; set; }
    public TransportOfficeProfile? TransportOfficeProfile { get; set; }
    public TransportCompanyProfile? TransportCompanyProfile { get; set; }
    public ICollection<ProfileDocument> Documents { get; set; } = [];
    public ICollection<VerificationRequest> VerificationRequests { get; set; } = [];
    public ICollection<VerificationSnapshot> Snapshots { get; set; } = [];
}

public abstract record SpecializedProfile(Guid UserProfileId);
public sealed record IndividualRequesterProfile(Guid UserProfileId) : SpecializedProfile(UserProfileId);
public sealed record CommercialRequesterProfile(Guid UserProfileId) : SpecializedProfile(UserProfileId)
{
    public CommercialRegistryData? RegistryData { get; init; }
    public AuthorizedRepresentativeData? RepresentativeData { get; init; }
}
