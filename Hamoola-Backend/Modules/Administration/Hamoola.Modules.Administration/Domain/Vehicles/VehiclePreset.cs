namespace Hamoola.Modules.Administration.Domain.Vehicles;

/// <summary>Pre-configured truck preset pairing a TruckType with either a BodyType (Rigid) or TrailerType (Articulated).</summary>
public sealed class VehiclePreset
{
    private VehiclePreset() { }

    public Guid PresetId { get; private set; }
    public string DisplayNameAr { get; private set; } = string.Empty;
    public string DisplayNameEn { get; private set; } = string.Empty;
    public Guid TruckTypeId { get; private set; }
    public Guid? BodyTypeId { get; private set; }
    public Guid? TrailerTypeId { get; private set; }
    public bool VisibleToIndividualShipper { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public static VehiclePreset Create(
        string displayNameAr,
        string displayNameEn,
        Guid truckTypeId,
        Guid? bodyTypeId,
        Guid? trailerTypeId,
        bool visibleToIndividualShipper,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        return new VehiclePreset
        {
            PresetId = Guid.CreateVersion7(),
            DisplayNameAr = displayNameAr.Trim(),
            DisplayNameEn = displayNameEn.Trim(),
            TruckTypeId = truckTypeId,
            BodyTypeId = bodyTypeId,
            TrailerTypeId = trailerTypeId,
            VisibleToIndividualShipper = visibleToIndividualShipper,
            SortOrder = sortOrder,
            IsActive = true,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void Update(
        string displayNameAr,
        string displayNameEn,
        Guid truckTypeId,
        Guid? bodyTypeId,
        Guid? trailerTypeId,
        bool visibleToIndividualShipper,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        DisplayNameAr = displayNameAr.Trim();
        DisplayNameEn = displayNameEn.Trim();
        TruckTypeId = truckTypeId;
        BodyTypeId = bodyTypeId;
        TrailerTypeId = trailerTypeId;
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
