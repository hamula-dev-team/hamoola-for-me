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
    string RowVersion,
    IReadOnlyList<string>? Aliases = null);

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
    string RowVersion,
    DateTimeOffset? LastRejectedAtUtc = null,
    int AppealCount = 0,
    string? AppealJustification = null,
    Guid? SafetyReviewId = null,
    string? LastClarificationReply = null,
    DateTimeOffset? LastClarifiedAtUtc = null,
    string? InternalAdminNote = null,
    string? ClarificationRequestNote = null);

/// <summary>Shipper-facing "My Suggestions" item returned strictly to owner/follower accounts.</summary>
public sealed record MyCargoItemSuggestionDto(
    Guid SuggestionId,
    Guid CargoCategoryId,
    string ProposedName,
    string? ShortDescription,
    string Status,
    Guid? MatchedItemTypeId,
    string? MatchedItemNameAr,
    string? MatchedItemNameEn,
    string? AdminResolutionNote,
    bool IsFollower,
    int AppealCount,
    DateTimeOffset FirstSeenAtUtc,
    DateTimeOffset LastSeenAtUtc,
    DateTimeOffset? LastRejectedAtUtc,
    string? LastClarificationReply = null,
    DateTimeOffset? LastClarifiedAtUtc = null,
    bool CanWithdraw = false,
    bool CanHide = false,
    string? ClarificationRequestNote = null);

/// <summary>Shipper request payload replying to an admin NeedsClarification request.</summary>
public sealed record ClarifyCargoItemSuggestionRequest(
    string Reply,
    Guid? CargoCategoryId = null,
    string? ShortDescription = null);

/// <summary>Shipper request payload to submit a new cargo item suggestion or appeal a rejected one.</summary>
public sealed record SubmitCargoItemSuggestionRequest(
    Guid CargoCategoryId,
    string ProposedName,
    string? ShortDescription,
    bool IsAppeal = false,
    string? AppealJustification = null);

/// <summary>Result returned to the shipper when checking duplicates or submitting a suggestion.</summary>
public sealed record CargoItemSuggestionCheckResult(
    bool DuplicateFound,
    Guid? SuggestionId,
    string? ProposedName,
    string? Status,
    int? OccurrenceCount,
    string? MatchKind = null,
    Guid? MatchedItemTypeId = null,
    string? MatchedItemNameAr = null,
    string? MatchedItemNameEn = null,
    string? AdminResolutionNote = null,
    DateTimeOffset? LastRejectedAtUtc = null,
    bool CooldownActive = false,
    int CooldownDaysRemaining = 0,
    bool FollowedByCaller = false);

/// <summary>Admin decision request for moderating a CargoItemSuggestion.</summary>
public sealed record ReviewCargoItemSuggestionRequest(
    string Action,
    string? AdminNote,
    Guid? MatchedItemTypeId,
    CargoItemTypeUpsertRequest? NewItemType,
    string? RowVersion,
    Guid? NewCargoCategoryId = null,
    string? InternalNote = null);

/// <summary>Safety &amp; Dangerous Goods (DG) review queue item DTO.</summary>
public sealed record SafetyReviewItemDto(
    Guid ReviewId,
    string TargetType,
    Guid TargetId,
    Guid? CargoCategoryId,
    string TitleAr,
    string Status,
    string Priority,
    DateTimeOffset? SlaDueAtUtc,
    bool IsOverdue,
    string? UnNumber,
    string? HazardClass,
    string? PackingGroup,
    string? SdsDocumentRef,
    string? DecisionNote,
    Guid? AssignedStaffId,
    Guid? ResolvedByStaffId,
    DateTimeOffset? ResolvedAtUtc,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    string RowVersion,
    string? InternalNote = null);

/// <summary>Append-only audit event attached to a Safety &amp; DG review item.</summary>
public sealed record SafetyReviewEventDto(
    Guid EventId,
    string EventType,
    Guid? ActorStaffId,
    string? Note,
    DateTimeOffset CreatedAtUtc);

/// <summary>Detail payload for a single Safety &amp; DG review item including its timeline.</summary>
public sealed record SafetyReviewDetailDto(
    SafetyReviewItemDto Item,
    IReadOnlyList<SafetyReviewEventDto> Events);

/// <summary>Admin request to resolve or update a Safety &amp; DG review ticket.</summary>
public sealed record ResolveSafetyReviewRequest(
    string Decision,
    string? DecisionNote,
    string? UnNumber,
    string? HazardClass,
    string? PackingGroup,
    string? SdsDocumentRef,
    string? RowVersion,
    string? InternalNote = null);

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
    string RowVersion,
    int ActiveRulesCount = 0);

public sealed record DocumentTypeRuleImpactItemDto(
    Guid RuleId,
    string TriggerKind,
    Guid? TriggerRefId,
    string RequirementStage);

public sealed record DocumentTypeRuleImpactDto(
    Guid DocumentTypeId,
    int ActiveRulesCount,
    IReadOnlyList<DocumentTypeRuleImpactItemDto> Rules);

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
    string RowVersion,
    bool IsArchived = false,
    DateTimeOffset? ArchivedAtUtc = null,
    string? ArchiveReason = null);

public sealed record ArchiveDocumentRequirementRuleRequest(
    string? Reason = null,
    string? RowVersion = null);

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
