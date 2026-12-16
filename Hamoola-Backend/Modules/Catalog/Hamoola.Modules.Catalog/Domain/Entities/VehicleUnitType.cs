namespace Hamoola.Modules.Catalog.Domain.Entities;

/// <summary>
/// Represents a transport vehicle unit type in <c>catalog.vehicle_unit_types</c>.
/// </summary>
public sealed class VehicleUnitType
{
    private VehicleUnitType() { }

    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public bool IsActive { get; private set; }
}
