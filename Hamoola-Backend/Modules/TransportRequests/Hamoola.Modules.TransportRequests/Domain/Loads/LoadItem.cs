namespace Hamoola.Modules.TransportRequests.Domain.Loads;

/// <summary>Child entity mapped to <c>transport_requests.load_items</c> representing an itemized cargo line.</summary>
public sealed class LoadItem
{
    private LoadItem() { }

    public Guid LoadItemId { get; private set; }
    public Guid LoadId { get; private set; }
    public int ItemOrder { get; private set; }
    public Guid? PickupLocationId { get; private set; }
    public Guid? DropoffLocationId { get; private set; }
    public Guid? CargoItemTypeId { get; private set; }

    public string? ItemDescription { get; private set; }
    public decimal? Quantity { get; private set; }
    public Guid? PackagingUnitId { get; private set; }
    public string? CustomPackagingUnitName { get; private set; }

    public decimal? UnitWeightKg { get; private set; }
    public decimal? TotalItemWeightKg { get; private set; }
    public decimal? LengthCm { get; private set; }
    public decimal? WidthCm { get; private set; }
    public decimal? HeightCm { get; private set; }
    public decimal? UnitVolumeCbm { get; private set; }
    public bool IsStackable { get; private set; } = true;
    public string? Notes { get; private set; }

    public static LoadItem Create(
        Guid loadId,
        int itemOrder,
        Guid? pickupLocationId,
        Guid? dropoffLocationId,
        string? itemDescription,
        decimal? quantity,
        Guid? packagingUnitId,
        string? customPackagingUnitName,
        decimal? unitWeightKg,
        decimal? lengthCm,
        decimal? widthCm,
        decimal? heightCm,
        decimal? unitVolumeCbm,
        bool isStackable,
        string? notes,
        Guid? cargoItemTypeId = null)
    {
        var roundedQty = quantity.HasValue
            ? decimal.Round(quantity.Value, 2, MidpointRounding.AwayFromZero)
            : (decimal?)null;

        var roundedUnitWeight = unitWeightKg.HasValue
            ? decimal.Round(unitWeightKg.Value, 3, MidpointRounding.AwayFromZero)
            : (decimal?)null;

        decimal? totalWeight = roundedQty is > 0 && roundedUnitWeight is > 0
            ? decimal.Round(roundedQty.Value * roundedUnitWeight.Value, 2, MidpointRounding.AwayFromZero)
            : null;

        var hasDims = lengthCm.HasValue && widthCm.HasValue && heightCm.HasValue;
        decimal? computedVolume = hasDims
            ? decimal.Round((lengthCm!.Value * widthCm!.Value * heightCm!.Value) / 1_000_000m, 4, MidpointRounding.AwayFromZero)
            : (unitVolumeCbm.HasValue
                ? decimal.Round(unitVolumeCbm.Value, 4, MidpointRounding.AwayFromZero)
                : null);

        if (computedVolume is <= 0)
        {
            computedVolume = unitVolumeCbm.HasValue
                ? decimal.Round(unitVolumeCbm.Value, 4, MidpointRounding.AwayFromZero)
                : 0.0001m;
        }

        return new LoadItem
        {
            LoadItemId = Guid.CreateVersion7(),
            LoadId = loadId,
            ItemOrder = itemOrder,
            PickupLocationId = pickupLocationId,
            DropoffLocationId = dropoffLocationId,
            CargoItemTypeId = cargoItemTypeId,
            ItemDescription = TrimOrNull(itemDescription),
            Quantity = roundedQty,
            PackagingUnitId = packagingUnitId,
            CustomPackagingUnitName = TrimOrNull(customPackagingUnitName),
            UnitWeightKg = roundedUnitWeight,
            TotalItemWeightKg = totalWeight,
            LengthCm = hasDims ? decimal.Round(lengthCm!.Value, 2, MidpointRounding.AwayFromZero) : null,
            WidthCm = hasDims ? decimal.Round(widthCm!.Value, 2, MidpointRounding.AwayFromZero) : null,
            HeightCm = hasDims ? decimal.Round(heightCm!.Value, 2, MidpointRounding.AwayFromZero) : null,
            UnitVolumeCbm = computedVolume,
            IsStackable = isStackable,
            Notes = TrimOrNull(notes),
        };
    }

    private static string? TrimOrNull(string? v) =>
        string.IsNullOrWhiteSpace(v) ? null : v.Trim();
}
