namespace Hamoola.UserManagement.Domain.Entities;

public sealed record DriverProfile
{
    public Guid UserProfileId { get; set; }
    public string? DriverLicenseNumber { get; set; }
    public DateOnly? LicenseIssueDate { get; set; }
    public DateOnly? LicenseExpiryDate { get; set; }
    public string? LicenseType { get; set; }
    public string? LicenseIssuingAuthority { get; set; }
    public bool IsDriverLicenseApproved { get; set; }
    public Guid? ApprovedLicenseSnapshotId { get; set; }
    public int OfficialLicenseVersion { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }

    // Backward-compatibility properties for in-memory service
    public DriverLicenseData? LicenseData { get; init; }
    public DriverVehicleData? VehicleData { get; init; }

    public DriverProfile() { }

    public DriverProfile(Guid userProfileId)
    {
        UserProfileId = userProfileId;
    }
}

