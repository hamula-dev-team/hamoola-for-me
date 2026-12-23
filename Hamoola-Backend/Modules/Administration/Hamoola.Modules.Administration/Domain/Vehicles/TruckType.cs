namespace Hamoola.Modules.Administration.Domain.Vehicles;

/// <summary>Base truck configuration (e.g. Dyna, Lorry, Six-Wheeler, Tractor Head) with structural classification.</summary>
public sealed class TruckType
{
    private TruckType() { }

    public Guid TruckTypeId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string StructuralCategory { get; private set; } = string.Empty;
    public bool RequiresCustomDescription { get; private set; }
    public decimal DefaultMinPayloadTons { get; private set; }
    public decimal DefaultMaxPayloadTons { get; private set; }
    public int? AxleCount { get; private set; }
    public string? IconKey { get; private set; }
    public string? ImageUrl { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public bool IsProtectedOther =>
        RequiresCustomDescription || Code == "OTHER" || StructuralCategory == "Custom";

    public static TruckType Create(
        string code,
        string nameAr,
        string nameEn,
        string structuralCategory,
        decimal defaultMinPayloadTons,
        decimal defaultMaxPayloadTons,
        int? axleCount,
        string iconKey,
        string? imageUrl,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        return new TruckType
        {
            TruckTypeId = Guid.CreateVersion7(),
            Code = code.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            StructuralCategory = structuralCategory.Trim(),
            RequiresCustomDescription = false,
            DefaultMinPayloadTons = decimal.Round(defaultMinPayloadTons, 2, MidpointRounding.AwayFromZero),
            DefaultMaxPayloadTons = decimal.Round(defaultMaxPayloadTons, 2, MidpointRounding.AwayFromZero),
            AxleCount = axleCount,
            IconKey = iconKey.Trim(),
            ImageUrl = string.IsNullOrWhiteSpace(imageUrl) ? null : imageUrl.Trim(),
            SortOrder = sortOrder,
            IsActive = true,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void Update(
        string nameAr,
        string nameEn,
        string structuralCategory,
        decimal defaultMinPayloadTons,
        decimal defaultMaxPayloadTons,
        int? axleCount,
        string iconKey,
        string? imageUrl,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        if (!IsProtectedOther)
        {
            StructuralCategory = structuralCategory.Trim();
        }
        DefaultMinPayloadTons = decimal.Round(defaultMinPayloadTons, 2, MidpointRounding.AwayFromZero);
        DefaultMaxPayloadTons = decimal.Round(defaultMaxPayloadTons, 2, MidpointRounding.AwayFromZero);
        AxleCount = axleCount;
        IconKey = iconKey.Trim();
        ImageUrl = string.IsNullOrWhiteSpace(imageUrl) ? null : imageUrl.Trim();
        SortOrder = IsProtectedOther ? 999 : sortOrder;
        UpdatedAtUtc = nowUtc;
    }

    public void SetActive(bool isActive, DateTimeOffset nowUtc)
    {
        IsActive = isActive;
        UpdatedAtUtc = nowUtc;
    }

    public void SetSortOrder(int sortOrder, DateTimeOffset nowUtc)
    {
        SortOrder = sortOrder;
        UpdatedAtUtc = nowUtc;
    }
}
