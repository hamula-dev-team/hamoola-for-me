namespace Hamoola.Modules.Administration.Domain.CargoCatalogs;

/// <summary>Packaging and handling unit (e.g. Carton, Pallet, Bag) selected for shipment line items.</summary>
public sealed class PackagingUnit
{
    private PackagingUnit() { }

    public Guid PackagingUnitId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public bool RequiresCustomDescription { get; private set; }
    public bool VisibleToIndividualShipper { get; private set; }
    public string IconKey { get; private set; } = string.Empty;
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static PackagingUnit Create(
        string code,
        string nameAr,
        string nameEn,
        string iconKey,
        bool visibleToIndividualShipper,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        return new PackagingUnit
        {
            PackagingUnitId = Guid.CreateVersion7(),
            Code = code.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            IconKey = iconKey.Trim(),
            RequiresCustomDescription = false,
            VisibleToIndividualShipper = visibleToIndividualShipper,
            SortOrder = sortOrder,
            IsActive = true,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void Update(
        string nameAr,
        string nameEn,
        string iconKey,
        bool visibleToIndividualShipper,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        IconKey = iconKey.Trim();
        VisibleToIndividualShipper = RequiresCustomDescription || visibleToIndividualShipper;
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
