using Hamoola.Modules.Catalog.Domain.Enums;

namespace Hamoola.Modules.Catalog.Domain.Entities;

/// <summary>
/// Maps permitted driving license categories to transport unit types in <c>catalog.license_vehicle_compatibilities</c>.
/// </summary>
public sealed class LicenseVehicleCompatibility
{
    private LicenseVehicleCompatibility() { }

    public LicenseCategory LicenseCategory { get; private set; }
    public string TransportUnitType { get; private set; } = string.Empty;
    public bool IsActive { get; private set; }
    public string? NotesAr { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public VehicleUnitType? UnitType { get; private set; }
}
