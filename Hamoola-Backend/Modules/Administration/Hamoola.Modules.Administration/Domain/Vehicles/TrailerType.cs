namespace Hamoola.Modules.Administration.Domain.Vehicles;

/// <summary>Semi-trailer or heavy trailer attachment paired with articulated tractor heads.</summary>
public sealed class TrailerType
{
    private TrailerType() { }

    public Guid TrailerTypeId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public Guid? EquivalentBodyTypeId { get; private set; }
    public bool RequiresTemperatureControl { get; private set; }
    public decimal? StandardLengthFeet { get; private set; }
    public decimal MaxPayloadTons { get; private set; }
    public string IconKey { get; private set; } = string.Empty;
    public string? ImageUrl { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static TrailerType Create(
        string code,
        string nameAr,
        string nameEn,
        Guid? equivalentBodyTypeId,
        decimal? standardLengthFeet,
        decimal maxPayloadTons,
        string iconKey,
        string? imageUrl,
        int sortOrder,
        DateTimeOffset nowUtc,
        bool requiresTemperatureControl = false)
    {
        return new TrailerType
        {
            TrailerTypeId = Guid.CreateVersion7(),
            Code = code.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            EquivalentBodyTypeId = equivalentBodyTypeId,
            RequiresTemperatureControl = requiresTemperatureControl,
            StandardLengthFeet = standardLengthFeet is { } len
                ? decimal.Round(len, 2, MidpointRounding.AwayFromZero)
                : null,
            MaxPayloadTons = decimal.Round(maxPayloadTons, 2, MidpointRounding.AwayFromZero),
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
        Guid? equivalentBodyTypeId,
        decimal? standardLengthFeet,
        decimal maxPayloadTons,
        string iconKey,
        string? imageUrl,
        int sortOrder,
        DateTimeOffset nowUtc,
        bool requiresTemperatureControl = false)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        EquivalentBodyTypeId = equivalentBodyTypeId;
        RequiresTemperatureControl = requiresTemperatureControl;
        StandardLengthFeet = standardLengthFeet is { } len
            ? decimal.Round(len, 2, MidpointRounding.AwayFromZero)
            : null;
        MaxPayloadTons = decimal.Round(maxPayloadTons, 2, MidpointRounding.AwayFromZero);
        IconKey = iconKey.Trim();
        ImageUrl = string.IsNullOrWhiteSpace(imageUrl) ? null : imageUrl.Trim();
        SortOrder = sortOrder;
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
