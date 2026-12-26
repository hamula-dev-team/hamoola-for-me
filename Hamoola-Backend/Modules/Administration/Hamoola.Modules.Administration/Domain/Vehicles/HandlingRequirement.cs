namespace Hamoola.Modules.Administration.Domain.Vehicles;

/// <summary>Operational handling/equipment requirement (e.g. Tarping, Liftgate, Crane, HSE PPE) with body-type compatibility.</summary>
public sealed class HandlingRequirement
{
    private HandlingRequirement() { }

    public Guid RequirementId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public bool AppliesToAllVehicles { get; private set; }
    public bool RequiresCustomDescription { get; private set; }
    public bool VisibleToIndividualShipper { get; private set; }
    public string IconKey { get; private set; } = string.Empty;
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    public bool IsProtectedOther => RequiresCustomDescription || Code == "OTHER";

    public static HandlingRequirement Create(
        string code,
        string nameAr,
        string nameEn,
        bool appliesToAllVehicles,
        bool visibleToIndividualShipper,
        string iconKey,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        return new HandlingRequirement
        {
            RequirementId = Guid.CreateVersion7(),
            Code = code.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            AppliesToAllVehicles = appliesToAllVehicles,
            RequiresCustomDescription = false,
            VisibleToIndividualShipper = visibleToIndividualShipper,
            IconKey = iconKey.Trim(),
            SortOrder = sortOrder,
            IsActive = true,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    public void Update(
        string nameAr,
        string nameEn,
        bool appliesToAllVehicles,
        bool visibleToIndividualShipper,
        string iconKey,
        int sortOrder,
        DateTimeOffset nowUtc)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        AppliesToAllVehicles = appliesToAllVehicles;
        VisibleToIndividualShipper = RequiresCustomDescription || visibleToIndividualShipper;
        IconKey = iconKey.Trim();
        SortOrder = RequiresCustomDescription ? 999 : sortOrder;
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

/// <summary>Many-to-many link pairing a HandlingRequirement with compatible BodyTypes.</summary>
public sealed class HandlingRequirementBodyType
{
    private HandlingRequirementBodyType() { }

    public Guid RequirementId { get; private set; }
    public Guid BodyTypeId { get; private set; }
    public bool IsMandatoryDefault { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static HandlingRequirementBodyType Create(
        Guid requirementId,
        Guid bodyTypeId,
        DateTimeOffset nowUtc,
        bool isMandatoryDefault = false)
        => new()
        {
            RequirementId = requirementId,
            BodyTypeId = bodyTypeId,
            IsMandatoryDefault = isMandatoryDefault,
            CreatedAtUtc = nowUtc,
        };

    public void SetMandatoryDefault(bool isMandatoryDefault)
    {
        IsMandatoryDefault = isMandatoryDefault;
    }
}

/// <summary>Many-to-many link pairing a HandlingRequirement directly with detached TrailerTypes.</summary>
public sealed class HandlingRequirementTrailerType
{
    private HandlingRequirementTrailerType() { }

    public Guid RequirementId { get; private set; }
    public Guid TrailerTypeId { get; private set; }
    public bool IsMandatoryDefault { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static HandlingRequirementTrailerType Create(
        Guid requirementId,
        Guid trailerTypeId,
        DateTimeOffset nowUtc,
        bool isMandatoryDefault = false)
        => new()
        {
            RequirementId = requirementId,
            TrailerTypeId = trailerTypeId,
            IsMandatoryDefault = isMandatoryDefault,
            CreatedAtUtc = nowUtc,
        };

    public void SetMandatoryDefault(bool isMandatoryDefault)
    {
        IsMandatoryDefault = isMandatoryDefault;
    }
}
