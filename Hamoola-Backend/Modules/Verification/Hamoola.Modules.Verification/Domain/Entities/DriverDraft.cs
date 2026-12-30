using Hamoola.Modules.Verification.Domain.Enums;

namespace Hamoola.Modules.Verification.Domain.Entities;

public sealed class DriverDraft
{
    private DriverDraft()
    {
    }

    public Guid RequestId { get; private set; }
    public DriverType DriverType { get; private set; }
    public string? LicenseNumber { get; private set; }
    public LicenseCategory? LicenseCategory { get; private set; }
    public DateOnly? LicenseExpiryDate { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public static DriverDraft Create(
        Guid requestId,
        DriverType driverType,
        string? licenseNumber,
        LicenseCategory? licenseCategory,
        DateOnly? licenseExpiryDate,
        DateTimeOffset nowUtc)
    {
        return new DriverDraft
        {
            RequestId = requestId,
            DriverType = driverType,
            LicenseNumber = licenseNumber?.Trim(),
            LicenseCategory = licenseCategory,
            LicenseExpiryDate = licenseExpiryDate,
            CreatedAt = nowUtc,
            UpdatedAt = nowUtc
        };
    }

    public void Update(
        DriverType driverType,
        string? licenseNumber,
        LicenseCategory? licenseCategory,
        DateOnly? licenseExpiryDate,
        DateTimeOffset nowUtc)
    {
        DriverType = driverType;
        LicenseNumber = licenseNumber?.Trim();
        LicenseCategory = licenseCategory;
        LicenseExpiryDate = licenseExpiryDate;
        UpdatedAt = nowUtc;
    }
}
