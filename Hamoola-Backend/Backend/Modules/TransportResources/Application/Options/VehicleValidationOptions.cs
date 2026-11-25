namespace Hamoola.TransportResources.Application.Options;

/// <summary>
/// Configurable validation bounds for vehicle manufacture year, payload, and volume capacity.
/// </summary>
public sealed class VehicleValidationOptions
{
    public const string SectionName = "VehicleValidation";

    public int MinManufactureYear { get; set; } = 1970;
    public int MaxManufactureYearOffset { get; set; } = 1;
    public decimal MaxPayloadKg { get; set; } = 200_000m;
    public decimal MaxVolumeCubicMeters { get; set; } = 500m;
}

