namespace Hamoola.UserManagement.Domain.Entities;

public enum UserProfileType
{
    IndividualRequester,
    CommercialRequester,
    Driver,
    TransportOffice
}

public sealed class UserProfile
{
    public Guid Id { get; init; }
    public Guid UserId { get; init; }
    public string FullName { get; set; } = string.Empty;
    public UserAccountType AccountType { get; init; }
    public RequesterProfileType? RequesterProfileType { get; init; }
    public UserProfileType ProfileType { get; init; }
    public IdentityProfileData? IdentityData { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}

public abstract record SpecializedProfile(Guid UserProfileId);
public sealed record IndividualRequesterProfile(Guid UserProfileId) : SpecializedProfile(UserProfileId);
public sealed record CommercialRequesterProfile(Guid UserProfileId) : SpecializedProfile(UserProfileId)
{
    public CommercialRegistryData? RegistryData { get; init; }
    public AuthorizedRepresentativeData? RepresentativeData { get; init; }
}

public sealed record DriverProfile(Guid UserProfileId) : SpecializedProfile(UserProfileId)
{
    public DriverLicenseData? LicenseData { get; init; }
    public DriverVehicleData? VehicleData { get; init; }
}
public sealed record TransportOfficeProfile(Guid UserProfileId) : SpecializedProfile(UserProfileId);
