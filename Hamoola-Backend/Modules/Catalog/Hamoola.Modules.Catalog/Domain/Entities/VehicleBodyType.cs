namespace Hamoola.Modules.Catalog.Domain.Entities;

/// <summary>
/// Represents a vehicle body/cargo structure type in <c>catalog.vehicle_body_types</c>.
/// </summary>
public sealed class VehicleBodyType
{
    private VehicleBodyType() { }

    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public bool IsActive { get; private set; }
}
