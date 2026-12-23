namespace Hamoola.Modules.Administration.Domain.CargoCatalogs;

/// <summary>Weight or Volume measurement unit normalized against KG (Weight base) or CBM (Volume base).</summary>
public sealed class MeasurementUnit
{
    private MeasurementUnit() { }

    public Guid UnitId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string SymbolAr { get; private set; } = string.Empty;
    public string SymbolEn { get; private set; } = string.Empty;
    public string UnitCategory { get; private set; } = string.Empty;
    public decimal ConversionFactorToBase { get; private set; }
    public bool VisibleToIndividualShipper { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public bool IsProtectedBaseUnit => Code is "KG" or "CBM";

    public static MeasurementUnit Create(
        string code,
        string nameAr,
        string nameEn,
        string symbolAr,
        string symbolEn,
        string unitCategory,
        decimal conversionFactorToBase,
        bool visibleToIndividualShipper,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        return new MeasurementUnit
        {
            UnitId = Guid.CreateVersion7(),
            Code = code.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            SymbolAr = symbolAr.Trim(),
            SymbolEn = symbolEn.Trim(),
            UnitCategory = unitCategory.Trim(),
            ConversionFactorToBase = decimal.Round(conversionFactorToBase, 6, MidpointRounding.AwayFromZero),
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
        string symbolAr,
        string symbolEn,
        string unitCategory,
        decimal conversionFactorToBase,
        bool visibleToIndividualShipper,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        SymbolAr = symbolAr.Trim();
        SymbolEn = symbolEn.Trim();

        if (!IsProtectedBaseUnit)
        {
            UnitCategory = unitCategory.Trim();
            ConversionFactorToBase = decimal.Round(conversionFactorToBase, 6, MidpointRounding.AwayFromZero);
        }

        VisibleToIndividualShipper = visibleToIndividualShipper;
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
