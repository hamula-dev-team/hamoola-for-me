namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;

/// <summary>Catalog synchronization version counters for Cargo, Units, Packaging, and Document catalogs.</summary>
public sealed record CargoCatalogVersionsDto(
    long CargoCategories,
    long MeasurementUnits,
    long PackagingUnits,
    long DocumentTypes);

/// <summary>Cargo category representation returned to AdminWeb and mobile sync consumers.</summary>
public sealed record CargoCategoryDto(
    Guid CargoCategoryId,
    string Code,
    string NameAr,
    string NameEn,
    bool VisibleToIndividualShipper,
    bool RequiresCustomDescription,
    bool IsRestrictedOrHazardous,
    bool IsPhotoRequired,
    string IconKey,
    int SortOrder,
    bool IsActive,
    string RowVersion);

/// <summary>Request payload for creating or updating a CargoCategory.</summary>
public sealed record CargoCategoryUpsertRequest(
    string Code,
    string NameAr,
    string NameEn,
    string IconKey,
    bool VisibleToIndividualShipper,
    bool IsRestrictedOrHazardous,
    bool IsPhotoRequired,
    int SortOrder,
    string? RowVersion);

/// <summary>Measurement unit representation including conversion factor relative to KG or CBM.</summary>
public sealed record MeasurementUnitDto(
    Guid UnitId,
    string Code,
    string NameAr,
    string NameEn,
    string SymbolAr,
    string SymbolEn,
    string UnitCategory,
    decimal ConversionFactorToBase,
    bool VisibleToIndividualShipper,
    int SortOrder,
    bool IsActive,
    string RowVersion);

/// <summary>Request payload for creating or updating a MeasurementUnit.</summary>
public sealed record MeasurementUnitUpsertRequest(
    string Code,
    string NameAr,
    string NameEn,
    string SymbolAr,
    string SymbolEn,
    string UnitCategory,
    decimal ConversionFactorToBase,
    bool VisibleToIndividualShipper,
    int SortOrder,
    string? RowVersion);

/// <summary>Packaging unit representation returned to AdminWeb and mobile sync consumers.</summary>
public sealed record PackagingUnitDto(
    Guid PackagingUnitId,
    string Code,
    string NameAr,
    string NameEn,
    bool RequiresCustomDescription,
    bool VisibleToIndividualShipper,
    string IconKey,
    int SortOrder,
    bool IsActive,
    string RowVersion);

/// <summary>Request payload for creating or updating a PackagingUnit.</summary>
public sealed record PackagingUnitUpsertRequest(
    string Code,
    string NameAr,
    string NameEn,
    string IconKey,
    bool VisibleToIndividualShipper,
    int SortOrder,
    string? RowVersion);

/// <summary>Operational/customs freight document type representation.</summary>
public sealed record DocumentTypeDto(
    Guid DocumentTypeId,
    string Code,
    string NameAr,
    string NameEn,
    bool RequiresCustomDescription,
    bool VisibleToIndividualShipper,
    int SortOrder,
    bool IsActive,
    string RowVersion);

/// <summary>Request payload for creating or updating a DocumentType.</summary>
public sealed record DocumentTypeUpsertRequest(
    string Code,
    string NameAr,
    string NameEn,
    bool VisibleToIndividualShipper,
    int SortOrder,
    string? RowVersion);

/// <summary>Activation toggle request carrying an optional optimistic concurrency rowVersion token.</summary>
public sealed record CatalogToggleActiveRequest(
    bool IsActive,
    string? RowVersion);

/// <summary>Ordered ID sequence used to persist drag-and-drop sort order atomically.</summary>
public sealed record CatalogReorderRequest(
    IReadOnlyList<Guid> OrderedIds);

/// <summary>Delta synchronization response for offline-first ShipperApp and DriverApp cargo catalogs.</summary>
public sealed record PublicCargoCatalogSyncResponse(
    CargoCatalogVersionsDto Versions,
    bool FullSyncRequired,
    IReadOnlyList<CargoCategoryDto>? CargoCategories,
    IReadOnlyList<MeasurementUnitDto>? MeasurementUnits,
    IReadOnlyList<PackagingUnitDto>? PackagingUnits,
    IReadOnlyList<DocumentTypeDto>? DocumentTypes);
