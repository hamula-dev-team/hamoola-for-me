namespace Hamoola.Modules.Administration.Application.Features.Vehicles.Contracts;

/// <summary>Catalog synchronization version counters for Vehicles &amp; Handling catalogs.</summary>
public sealed record VehicleVersionsDto(
    long Presets,
    long Trucks,
    long Bodies,
    long Trailers,
    long Handling);

/// <summary>Truck chassis/configuration type returned to AdminWeb and mobile sync consumers.</summary>
public sealed record TruckTypeDto(
    Guid TruckTypeId,
    string Code,
    string NameAr,
    string NameEn,
    string StructuralCategory,
    bool RequiresCustomDescription,
    decimal DefaultMinPayloadTons,
    decimal DefaultMaxPayloadTons,
    int? AxleCount,
    string IconKey,
    string? ImageUrl,
    int SortOrder,
    bool IsActive,
    string RowVersion);

/// <summary>Upsert payload for TruckType entries.</summary>
public sealed record TruckTypeUpsertRequest(
    string Code,
    string NameAr,
    string NameEn,
    string StructuralCategory,
    decimal DefaultMinPayloadTons,
    decimal DefaultMaxPayloadTons,
    int? AxleCount,
    string IconKey,
    string? ImageUrl,
    int SortOrder,
    string? RowVersion);

/// <summary>Cargo enclosure / body type attached to rigid trucks.</summary>
public sealed record BodyTypeDto(
    Guid BodyTypeId,
    string Code,
    string NameAr,
    string NameEn,
    bool RequiresTemperatureControl,
    string IconKey,
    string? ImageUrl,
    int SortOrder,
    bool IsActive,
    string RowVersion);

/// <summary>Upsert payload for BodyType entries.</summary>
public sealed record BodyTypeUpsertRequest(
    string Code,
    string NameAr,
    string NameEn,
    bool RequiresTemperatureControl,
    string IconKey,
    string? ImageUrl,
    int SortOrder,
    string? RowVersion);

/// <summary>Semi-trailer or heavy trailer attachment paired with articulated tractor heads.</summary>
public sealed record TrailerTypeDto(
    Guid TrailerTypeId,
    string Code,
    string NameAr,
    string NameEn,
    Guid? EquivalentBodyTypeId,
    decimal? StandardLengthFeet,
    decimal MaxPayloadTons,
    string IconKey,
    string? ImageUrl,
    int SortOrder,
    bool IsActive,
    string RowVersion,
    bool RequiresTemperatureControl = false);

/// <summary>Upsert payload for TrailerType entries.</summary>
public sealed record TrailerTypeUpsertRequest(
    string Code,
    string NameAr,
    string NameEn,
    Guid? EquivalentBodyTypeId,
    decimal? StandardLengthFeet,
    decimal MaxPayloadTons,
    string IconKey,
    string? ImageUrl,
    int SortOrder,
    string? RowVersion,
    bool RequiresTemperatureControl = false);

/// <summary>Operational handling requirement with body-type and detached trailer-type compatibility lists.</summary>
public sealed record HandlingRequirementDto(
    Guid RequirementId,
    string Code,
    string NameAr,
    string NameEn,
    bool AppliesToAllVehicles,
    bool RequiresCustomDescription,
    bool VisibleToIndividualShipper,
    IReadOnlyList<Guid> CompatibleBodyTypeIds,
    string IconKey,
    int SortOrder,
    bool IsActive,
    string RowVersion,
    IReadOnlyList<Guid>? CompatibleTrailerTypeIds = null,
    IReadOnlyList<Guid>? MandatoryBodyTypeIds = null,
    IReadOnlyList<Guid>? MandatoryTrailerTypeIds = null);

/// <summary>Upsert payload for HandlingRequirement entries.</summary>
public sealed record HandlingRequirementUpsertRequest(
    string Code,
    string NameAr,
    string NameEn,
    bool AppliesToAllVehicles,
    bool VisibleToIndividualShipper,
    IReadOnlyList<Guid> CompatibleBodyTypeIds,
    string IconKey,
    int SortOrder,
    string? RowVersion,
    IReadOnlyList<Guid>? CompatibleTrailerTypeIds = null,
    IReadOnlyList<Guid>? MandatoryBodyTypeIds = null,
    IReadOnlyList<Guid>? MandatoryTrailerTypeIds = null);

/// <summary>Pre-configured truck preset pairing TruckType with BodyType or TrailerType and derived preview asset.</summary>
public sealed record VehiclePresetDto(
    Guid PresetId,
    string DisplayNameAr,
    string DisplayNameEn,
    Guid TruckTypeId,
    Guid? BodyTypeId,
    Guid? TrailerTypeId,
    bool VisibleToIndividualShipper,
    string? IconKey,
    string? ImageUrl,
    int SortOrder,
    bool IsActive,
    string RowVersion);

/// <summary>Upsert payload for VehiclePreset entries.</summary>
public sealed record VehiclePresetUpsertRequest(
    string DisplayNameAr,
    string DisplayNameEn,
    Guid TruckTypeId,
    Guid? BodyTypeId,
    Guid? TrailerTypeId,
    bool VisibleToIndividualShipper,
    int SortOrder,
    string? RowVersion);

/// <summary>Public delta synchronization response for offline ShipperApp &amp; DriverApp vehicle catalogs.</summary>
public sealed record PublicVehicleCatalogSyncResponse(
    VehicleVersionsDto Versions,
    bool FullSyncRequired,
    IReadOnlyList<VehiclePresetDto>? Presets,
    IReadOnlyList<TruckTypeDto>? Trucks,
    IReadOnlyList<BodyTypeDto>? Bodies,
    IReadOnlyList<TrailerTypeDto>? Trailers,
    IReadOnlyList<HandlingRequirementDto>? Handling);
