using System.Text.RegularExpressions;

namespace Hamoola.Modules.Administration.Domain.CargoCatalogs;

/// <summary>Platform cargo category controlling freight classification, photo requirement, and safety flagging.</summary>
public sealed partial class CargoCategory
{
    private CargoCategory() { }

    [GeneratedRegex("^[A-Z0-9_]+$")]
    public static partial Regex CodePattern();

    public Guid CargoCategoryId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public bool VisibleToIndividualShipper { get; private set; }
    public bool VisibleToCommercialShipper { get; private set; } = true;
    public bool VisibleToTransportPartner { get; private set; } = true;
    public bool RequiresCustomDescription { get; private set; }
    public bool IsRestrictedOrHazardous { get; private set; }
    public bool IsPhotoRequired { get; private set; }
    public string IconKey { get; private set; } = string.Empty;
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static CargoCategory Create(
        string code,
        string nameAr,
        string nameEn,
        string iconKey,
        bool visibleToIndividualShipper,
        bool isRestrictedOrHazardous,
        bool isPhotoRequired,
        int sortOrder,
        DateTimeOffset nowUtc,
        bool visibleToCommercialShipper = true,
        bool visibleToTransportPartner = true)
    {
        return new CargoCategory
        {
            CargoCategoryId = Guid.CreateVersion7(),
            Code = code.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            IconKey = iconKey.Trim(),
            VisibleToIndividualShipper = visibleToIndividualShipper,
            VisibleToCommercialShipper = visibleToCommercialShipper,
            VisibleToTransportPartner = visibleToTransportPartner,
            RequiresCustomDescription = false,
            IsRestrictedOrHazardous = isRestrictedOrHazardous,
            IsPhotoRequired = isPhotoRequired,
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
        bool isRestrictedOrHazardous,
        bool isPhotoRequired,
        int sortOrder,
        DateTimeOffset nowUtc,
        bool? visibleToCommercialShipper = null,
        bool? visibleToTransportPartner = null)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        IconKey = iconKey.Trim();
        VisibleToIndividualShipper = RequiresCustomDescription || visibleToIndividualShipper;
        if (visibleToCommercialShipper.HasValue)
        {
            VisibleToCommercialShipper = RequiresCustomDescription || visibleToCommercialShipper.Value;
        }
        if (visibleToTransportPartner.HasValue)
        {
            VisibleToTransportPartner = !RequiresCustomDescription && visibleToTransportPartner.Value;
        }
        IsRestrictedOrHazardous = isRestrictedOrHazardous;
        IsPhotoRequired = isPhotoRequired;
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
