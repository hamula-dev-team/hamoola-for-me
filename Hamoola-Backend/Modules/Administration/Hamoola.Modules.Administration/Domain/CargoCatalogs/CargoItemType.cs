using System.Text.RegularExpressions;

namespace Hamoola.Modules.Administration.Domain.CargoCatalogs;

/// <summary>Sub-level official cargo item type belonging to a top-level <see cref="CargoCategory"/>.</summary>
public sealed partial class CargoItemType
{
    private CargoItemType() { }

    [GeneratedRegex("^[A-Z0-9_]+$")]
    public static partial Regex CodePattern();

    [GeneratedRegex("^[0-9]{2,6}$")]
    public static partial Regex HsCodePattern();

    public Guid CargoItemTypeId { get; private set; }
    public Guid CargoCategoryId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string? HsCodePrefix { get; private set; }
    public string? AdvisoryNotesAr { get; private set; }
    public string? AdvisoryNotesEn { get; private set; }
    public bool VisibleToIndividualShipper { get; private set; }
    public bool VisibleToCommercialShipper { get; private set; }
    public bool IsRestrictedOrHazardous { get; private set; }
    public bool RequiresSpecialHandlingNotice { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static CargoItemType Create(
        Guid cargoCategoryId,
        string code,
        string nameAr,
        string nameEn,
        string? hsCodePrefix,
        string? advisoryNotesAr,
        string? advisoryNotesEn,
        bool visibleToIndividualShipper,
        bool visibleToCommercialShipper,
        bool isRestrictedOrHazardous,
        bool requiresSpecialHandlingNotice,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        return new CargoItemType
        {
            CargoItemTypeId = Guid.CreateVersion7(),
            CargoCategoryId = cargoCategoryId,
            Code = code.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            HsCodePrefix = TrimOrNull(hsCodePrefix),
            AdvisoryNotesAr = TrimOrNull(advisoryNotesAr),
            AdvisoryNotesEn = TrimOrNull(advisoryNotesEn),
            VisibleToIndividualShipper = visibleToIndividualShipper,
            VisibleToCommercialShipper = visibleToCommercialShipper,
            IsRestrictedOrHazardous = isRestrictedOrHazardous,
            RequiresSpecialHandlingNotice = requiresSpecialHandlingNotice,
            SortOrder = sortOrder,
            IsActive = true,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void Update(
        Guid cargoCategoryId,
        string nameAr,
        string nameEn,
        string? hsCodePrefix,
        string? advisoryNotesAr,
        string? advisoryNotesEn,
        bool visibleToIndividualShipper,
        bool visibleToCommercialShipper,
        bool isRestrictedOrHazardous,
        bool requiresSpecialHandlingNotice,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        CargoCategoryId = cargoCategoryId;
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        HsCodePrefix = TrimOrNull(hsCodePrefix);
        AdvisoryNotesAr = TrimOrNull(advisoryNotesAr);
        AdvisoryNotesEn = TrimOrNull(advisoryNotesEn);
        VisibleToIndividualShipper = visibleToIndividualShipper;
        VisibleToCommercialShipper = visibleToCommercialShipper;
        IsRestrictedOrHazardous = isRestrictedOrHazardous;
        RequiresSpecialHandlingNotice = requiresSpecialHandlingNotice;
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

    private static string? TrimOrNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
