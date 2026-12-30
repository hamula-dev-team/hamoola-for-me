namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;

/// <summary>Catalog synchronization version counters for Cargo, Units, Packaging, and Document catalogs.</summary>
public sealed record CargoCatalogVersionsDto(
    long CargoCategories,
    long MeasurementUnits,
    long PackagingUnits,
    long DocumentTypes,
    long CargoItemTypes = 1);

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
    string RowVersion,
    bool VisibleToCommercialShipper = true,
    bool VisibleToTransportPartner = true);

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
    string? RowVersion,
    bool? VisibleToCommercialShipper = null,
    bool? VisibleToTransportPartner = null);

/// <summary>Sub-level official cargo item type belonging to a top-level CargoCategory.</summary>
public sealed record CargoItemTypeDto(
    Guid CargoItemTypeId,
    Guid CargoCategoryId,
    string Code,
    string NameAr,
    string NameEn,
    string? HsCodePrefix,
    string? AdvisoryNotesAr,
    string? AdvisoryNotesEn,
    bool VisibleToIndividualShipper,
    bool VisibleToCommercialShipper,
    bool IsRestrictedOrHazardous,
    bool RequiresSpecialHandlingNotice,
    int SortOrder,
    bool IsActive,
    string RowVersion);

/// <summary>Request payload for creating or updating a CargoItemType.</summary>
public sealed record CargoItemTypeUpsertRequest(
    Guid CargoCategoryId,
    string Code,
    string NameAr,
    string NameEn,
    string? HsCodePrefix,
    string? AdvisoryNotesAr,
    string? AdvisoryNotesEn,
    bool VisibleToIndividualShipper,
    bool VisibleToCommercialShipper,
    bool IsRestrictedOrHazardous,
    bool RequiresSpecialHandlingNotice,
    int SortOrder,
    string? RowVersion);

/// <summary>Zero-PII shipper suggestion DTO returned to AdminWeb moderation queue.</summary>
public sealed record CargoItemSuggestionDto(
    Guid SuggestionId,
    Guid CargoCategoryId,
    string ProposedName,
    string? ShortDescription,
    string SubmittedAccountType,
    int OccurrenceCount,
    string Status,
    Guid? MatchedItemTypeId,
    string? AdminResolutionNote,
    DateTimeOffset FirstSeenAtUtc,
    DateTimeOffset LastSeenAtUtc,
    string RowVersion);

/// <summary>Shipper request payload to submit a new cargo item suggestion.</summary>
public sealed record SubmitCargoItemSuggestionRequest(
    Guid CargoCategoryId,
    string ProposedName,
    string? ShortDescription);

/// <summary>Result returned to the shipper when checking duplicates or submitting a suggestion.</summary>
public sealed record CargoItemSuggestionCheckResult(
    bool DuplicateFound,
    Guid? SuggestionId,
    string? ProposedName,
    string? Status,
    int? OccurrenceCount);

/// <summary>Admin decision request for moderating a CargoItemSuggestion.</summary>
public sealed record ReviewCargoItemSuggestionRequest(
    string Action,
    string? AdminNote,
    Guid? MatchedItemTypeId,
    CargoItemTypeUpsertRequest? NewItemType,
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

/// <summary>Conditional rule linking a freight DocumentType to a cargo, route, permit, or vehicle trigger.</summary>
public sealed record DocumentRequirementRuleDto(
    Guid RuleId,
    Guid DocumentTypeId,
    string DocumentTypeCode,
    string DocumentTypeNameAr,
    string DocumentTypeNameEn,
    string TriggerKind,
    Guid? TriggerRefId,
    string? TriggerRefNameAr,
    string? TriggerRefNameEn,
    string RequirementStage,
    string? NotesAr,
    string? NotesEn,
    int SortOrder,
    bool IsActive,
    string RowVersion);

/// <summary>Request payload for creating or updating a conditional document requirement rule.</summary>
public sealed record DocumentRequirementRuleUpsertRequest(
    Guid DocumentTypeId,
    string TriggerKind,
    Guid? TriggerRefId,
    string RequirementStage,
    string? NotesAr,
    string? NotesEn,
    int SortOrder,
    string? RowVersion);

/// <summary>Delta synchronization response for offline-first ShipperApp and DriverApp cargo catalogs.</summary>
public sealed record PublicCargoCatalogSyncResponse(
    CargoCatalogVersionsDto Versions,
    bool FullSyncRequired,
    IReadOnlyList<CargoCategoryDto>? CargoCategories,
    IReadOnlyList<MeasurementUnitDto>? MeasurementUnits,
    IReadOnlyList<PackagingUnitDto>? PackagingUnits,
    IReadOnlyList<DocumentTypeDto>? DocumentTypes,
    IReadOnlyList<CargoItemTypeDto>? ItemTypes = null,
    IReadOnlyList<DocumentRequirementRuleDto>? DocumentRequirementRules = null);
