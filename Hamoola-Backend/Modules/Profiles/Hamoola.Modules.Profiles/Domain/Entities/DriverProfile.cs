using Hamoola.Modules.Profiles.Domain.Enums;

namespace Hamoola.Modules.Profiles.Domain.Entities;

/// <summary>
/// Verified driver operational profile stored in <c>profiles.drivers</c>.
/// </summary>
public sealed class DriverProfile
{
    private DriverProfile()
    {
    }

    public Guid Id { get; private set; }
    public Guid PortalAccountId { get; private set; }
    public Guid PersonalIdentityId { get; private set; }
    public Guid SourceRequestId { get; private set; }
    public DriverType DriverType { get; private set; }
    public string LicenseNumber { get; private set; } = string.Empty;
    public LicenseCategory LicenseCategory { get; private set; }
    public DateOnly LicenseExpiryDate { get; private set; }
    public OperationalStatus OperationalStatus { get; private set; }
    public Guid ApprovedByStaffId { get; private set; }
    public DateTimeOffset ApprovedAt { get; private set; }
    public string? StatusReason { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
}
