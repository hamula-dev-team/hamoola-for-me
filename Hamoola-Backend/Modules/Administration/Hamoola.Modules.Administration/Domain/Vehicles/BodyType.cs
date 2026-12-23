namespace Hamoola.Modules.Administration.Domain.Vehicles;

/// <summary>Cargo body/enclosure type mounted on rigid trucks (e.g. Flatbed, Reefer, Tipper, Tanker).</summary>
public sealed class BodyType
{
    private BodyType() { }

    public Guid BodyTypeId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public bool RequiresTemperatureControl { get; private set; }
    public string IconKey { get; private set; } = string.Empty;
    public string? ImageUrl { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static BodyType Create(
        string code,
        string nameAr,
        string nameEn,
        bool requiresTemperatureControl,
        string iconKey,
        string? imageUrl,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        return new BodyType
        {
            BodyTypeId = Guid.CreateVersion7(),
            Code = code.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            RequiresTemperatureControl = requiresTemperatureControl,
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
        bool requiresTemperatureControl,
        string iconKey,
        string? imageUrl,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        RequiresTemperatureControl = requiresTemperatureControl;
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
