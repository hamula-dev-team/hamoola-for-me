using Hamoola.BuildingBlocks.Contracts;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;

/// <summary>Request payload to create or update a Load draft and its location stops.</summary>
public sealed record UpsertLoadDraftRequest(
    string LoadSource = "ShipperLoad",
    string BookingModel = "Spot",
    string? IdempotencyKey = null,
    string? ShipperReferenceNumber = null,
    string? ExternalClientName = null,
    string? ExternalClientReference = null,
    Guid? PrimaryCargoCategoryId = null,
    string? CustomCargoCategoryName = null,
    string? WeightInputMode = "EstimatedTotalWeightAllowed",
    decimal? EnteredWeightValue = null,
    Guid? PreferredWeightUnitId = null,
    decimal? EstimatedTotalWeightKg = null,
    decimal? EstimatedTotalVolumeCbm = null,
    DateTimeOffset? PickupWindowStartUtc = null,
    DateTimeOffset? PickupWindowEndUtc = null,
    DateTimeOffset? DeliveryDeadlineUtc = null,
    string TruckTypeSelectionMode = "Standard",
    Guid? SelectedPresetId = null,
    Guid? TruckTypeId = null,
    string? CustomTruckSpecification = null,
    Guid? BodyTypeId = null,
    Guid? TrailerTypeId = null,
    decimal? RequiredTempMinC = null,
    decimal? RequiredTempMaxC = null,
    string? TempControlMode = null,
    bool RequiresSpecialPermit = false,
    string? HandlingInstructions = null,
    decimal? DeclaredCargoValue = null,
    string? DeclaredCargoCurrencyCode = null,
    bool IsNegotiable = true,
    decimal? FreightPriceAmount = null,
    string? LoadCurrency = "YER",
    IReadOnlyList<UpsertLoadLocationItem>? Locations = null,
    IReadOnlyList<UpsertLoadItemRequest>? Items = null,
    IReadOnlyList<UpsertLoadHandlingRequirementItem>? HandlingRequirements = null,
    string? RowVersion = null,
    string? DraftAudience = null);

/// <summary>Structured handling requirement linked to a Load draft.</summary>
public sealed record UpsertLoadHandlingRequirementItem(
    Guid RequirementId,
    bool IsMandatory = true,
    string? CustomDescription = null);

public sealed record LoadHandlingRequirementDto(
    Guid RequirementId,
    bool IsMandatory,
    string? CustomDescription = null);

/// <summary>Single cargo item line attached to a Load draft.</summary>
public sealed record UpsertLoadItemRequest(
    int ItemOrder,
    Guid? PickupLocationId = null,
    Guid? DropoffLocationId = null,
    string? ItemDescription = null,
    decimal? Quantity = null,
    Guid? PackagingUnitId = null,
    string? CustomPackagingUnitName = null,
    decimal? UnitWeightKg = null,
    decimal? LengthCm = null,
    decimal? WidthCm = null,
    decimal? HeightCm = null,
    decimal? UnitVolumeCbm = null,
    bool IsStackable = true,
    string? Notes = null,
    Guid? CargoItemTypeId = null);

/// <summary>Request payload replacing itemized cargo lines on an existing Draft load.</summary>
public sealed record ReplaceLoadItemsRequest(
    IReadOnlyList<UpsertLoadItemRequest> Items,
    string? RowVersion = null);

/// <summary>Single ordered Pickup or Dropoff stop in a load.</summary>
public sealed record UpsertLoadLocationItem(
    string LocationType,
    int SequenceOrder,
    Guid? RegionId,
    Guid? CityId = null,
    Guid? LogisticsHubId = null,
    Guid? DistrictId = null,
    string? CustomCityName = null,
    string? CustomDistrictName = null,
    decimal? Latitude = null,
    decimal? Longitude = null,
    string? CoordinatePrecision = null,
    string? FacilityName = null,
    string? AddressLine = null,
    string? LocationLandmarkNotes = null,
    DateTimeOffset? WindowStartUtc = null,
    DateTimeOffset? WindowEndUtc = null,
    string? ContactName = null,
    string? ContactPhone = null,
    Guid? LogisticsHubAccessPointId = null,
    bool SuggestPublicLocation = false,
    string? PublicSuggestionLandmark = null,
    decimal? PublicSuggestionLatitude = null,
    decimal? PublicSuggestionLongitude = null,
    string? CitySuggestionLandmark = null,
    decimal? CitySuggestionLatitude = null,
    decimal? CitySuggestionLongitude = null,
    Guid? CitySuggestionRequestId = null,
    bool CitySuggestionSent = false,
    string? DistrictSuggestionLandmark = null,
    decimal? DistrictSuggestionLatitude = null,
    decimal? DistrictSuggestionLongitude = null,
    Guid? DistrictSuggestionRequestId = null,
    bool DistrictSuggestionSent = false);

/// <summary>Request payload replacing locations for an existing Draft load.</summary>
public sealed record ReplaceLoadLocationsRequest(
    IReadOnlyList<UpsertLoadLocationItem> Locations,
    string? RowVersion = null);

/// <summary>Request payload to soft-delete a Draft load before publishing.</summary>
public sealed record DeleteLoadDraftRequest(
    string? RowVersion = null,
    string? Reason = null);

/// <summary>Request payload to publish a verified load into the Marketplace.</summary>
public sealed record PublishLoadRequest(
    string PricingMode = "OpenBidding",
    string? Audience = null,
    string DistributionScope = "OpenMarketplaceOnly",
    DateTimeOffset? BiddingDeadlineUtc = null,
    string? IdempotencyKey = null,
    string? RowVersion = null);

/// <summary>Request payload to manually close OpenBidding on the active publishing cycle.</summary>
public sealed record CloseLoadBiddingRequest(
    int CycleVersion,
    string? ReasonNotes = null);

public sealed record LoadLocationDto(
    Guid LoadLocationId,
    string LocationType,
    int SequenceOrder,
    Guid? RegionId,
    Guid? CityId,
    Guid? LogisticsHubId,
    Guid? DistrictId,
    string? CustomCityName,
    string? CustomDistrictName,
    decimal? Latitude,
    decimal? Longitude,
    string? CoordinatePrecision,
    string? FacilityName,
    string? AddressLine,
    string? LocationLandmarkNotes,
    DateTimeOffset? WindowStartUtc,
    DateTimeOffset? WindowEndUtc,
    string? ContactName,
    string? ContactPhone,
    Guid? LogisticsHubAccessPointId = null,
    bool SuggestPublicLocation = false,
    string? PublicSuggestionLandmark = null,
    decimal? PublicSuggestionLatitude = null,
    decimal? PublicSuggestionLongitude = null,
    string? CitySuggestionLandmark = null,
    decimal? CitySuggestionLatitude = null,
    decimal? CitySuggestionLongitude = null,
    Guid? CitySuggestionRequestId = null,
    bool CitySuggestionSent = false,
    string? DistrictSuggestionLandmark = null,
    decimal? DistrictSuggestionLatitude = null,
    decimal? DistrictSuggestionLongitude = null,
    Guid? DistrictSuggestionRequestId = null,
    bool DistrictSuggestionSent = false);

public sealed record LoadDetailDto(
    Guid LoadId,
    string PublicLoadNumber,
    Guid OwnerAccountId,
    string LoadSource,
    string BookingModel,
    string LoadStatus,
    int DraftVersion,
    decimal? EstimatedDistanceKm,
    DateTimeOffset? FirstPublishedAtUtc,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    string RowVersion,
    IReadOnlyList<LoadLocationDto> Locations,
    string? ShipperReferenceNumber = null,
    string? ExternalClientName = null,
    string? ExternalClientReference = null,
    Guid? PrimaryCargoCategoryId = null,
    string? CustomCargoCategoryName = null,
    string? WeightInputMode = null,
    decimal? EnteredWeightValue = null,
    Guid? PreferredWeightUnitId = null,
    decimal? EstimatedTotalWeightKg = null,
    decimal? EstimatedTotalVolumeCbm = null,
    DateTimeOffset? PickupWindowStartUtc = null,
    DateTimeOffset? PickupWindowEndUtc = null,
    DateTimeOffset? DeliveryDeadlineUtc = null,
    string TruckTypeSelectionMode = "Standard",
    Guid? SelectedPresetId = null,
    Guid? TruckTypeId = null,
    string? CustomTruckSpecification = null,
    Guid? BodyTypeId = null,
    Guid? TrailerTypeId = null,
    decimal? RequiredTempMinC = null,
    decimal? RequiredTempMaxC = null,
    string? TempControlMode = null,
    bool RequiresSpecialPermit = false,
    string? HandlingInstructions = null,
    decimal? DeclaredCargoValue = null,
    string? DeclaredCargoCurrencyCode = null,
    bool IsNegotiable = true,
    decimal? FreightPriceAmount = null,
    string? LoadCurrency = null,
    bool IsReadyToPublish = false,
    IReadOnlyList<LoadItemDto>? Items = null,
    IReadOnlyList<LoadAttachmentDto>? Attachments = null,
    IReadOnlyList<LoadHandlingRequirementDto>? HandlingRequirements = null,
    IReadOnlyList<string>? ReadinessIssues = null,
    string? DraftAudience = null);

public sealed record LoadAttachmentDto(
    Guid AttachmentId,
    string AttachmentCategory,
    Guid? DocumentTypeId,
    string? CustomDocumentTypeName,
    int DisplayOrder,
    string OriginalFileName,
    string MimeType,
    string FileExtension,
    long FileSizeBytes,
    string UploadStatus,
    string ScanStatus,
    DateTimeOffset CreatedAtUtc,
    string ContentUrl,
    string? LoadRowVersion = null,
    int? LoadDraftVersion = null,
    bool LegalHoldActive = false,
    string? LegalHoldReason = null);

public sealed record AttachmentDeletionResultDto(
    bool Deleted,
    string LoadRowVersion,
    int LoadDraftVersion);

public sealed record UpdateLoadAttachmentRequest(
    string? CustomDocumentTypeName = null,
    int? DisplayOrder = null);

public sealed record LoadDispatchDocumentItemDto(
    Guid DocumentTypeId,
    string DocumentTypeCode,
    string DocumentTypeNameAr,
    string DocumentTypeNameEn,
    string RequirementStage,
    string TriggerKind,
    string? NotesAr,
    string? NotesEn,
    string Status,
    string ResponsibleParty,
    bool VisibleToIndividualShipper,
    Guid? AttachmentId,
    string? OriginalFileName,
    string? CustomDocumentTypeName,
    string? ScanStatus,
    bool LegalHoldActive,
    string? QuarantinedReason,
    bool CanUpload,
    bool CanReplace,
    bool RequiresCustomDescription = false);

public sealed record LoadDispatchDocumentsDto(
    Guid LoadId,
    string LoadStatus,
    string LoadRowVersion,
    bool IsReadyForDispatch,
    string EvaluationSource,
    int? SnapshotCycleNumber,
    bool CanUploadOrReplace,
    IReadOnlyList<LoadDispatchDocumentItemDto> Items);

public sealed record LoadItemDto(
    Guid LoadItemId,
    int ItemOrder,
    Guid? PickupLocationId,
    Guid? DropoffLocationId,
    string? ItemDescription,
    decimal? Quantity,
    Guid? PackagingUnitId,
    string? CustomPackagingUnitName,
    decimal? UnitWeightKg,
    decimal? TotalItemWeightKg,
    decimal? LengthCm,
    decimal? WidthCm,
    decimal? HeightCm,
    decimal? UnitVolumeCbm,
    bool IsStackable,
    string? Notes,
    Guid? CargoItemTypeId = null);

public sealed record LoadListItemDto(
    Guid LoadId,
    string PublicLoadNumber,
    Guid OwnerAccountId,
    string LoadSource,
    string BookingModel,
    string LoadStatus,
    int DraftVersion,
    string? ShipperReferenceNumber,
    Guid? PrimaryCargoCategoryId,
    string? CustomCargoCategoryName,
    decimal? EstimatedTotalWeightKg,
    DateTimeOffset? PickupWindowStartUtc,
    DateTimeOffset? PickupWindowEndUtc,
    bool IsNegotiable,
    decimal? FreightPriceAmount,
    string? LoadCurrency,
    decimal? EstimatedDistanceKm,
    int StopCount,
    Guid? OriginRegionId,
    Guid? OriginCityId,
    Guid? OriginHubId,
    string? OriginCustomCityName,
    Guid? DestinationRegionId,
    Guid? DestinationCityId,
    Guid? DestinationHubId,
    string? DestinationCustomCityName,
    bool IsReadyToPublish,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    string RowVersion,
    int ItemsCount = 0,
    IReadOnlyList<string>? ReadinessIssues = null,
    Guid? CreationBatchId = null,
    int? BatchSequenceNumber = null,
    string? ExternalClientName = null,
    string? ExternalClientReference = null,
    string? DraftAudience = null);

public sealed record PagedLoadsDto(
    IReadOnlyList<LoadListItemDto> Items,
    PaginationMeta Meta);

public sealed record PublishLoadResponseDto(
    Guid LoadId,
    string PublicLoadNumber,
    Guid PublishingCycleId,
    int CycleNumber,
    int OutboxSuggestionsQueued,
    DateTimeOffset PublishedAtUtc);

public sealed record BulkLoadTripSpecDto(
    decimal? EstimatedTotalWeightKg,
    decimal? EnteredWeightValue = null,
    decimal? EstimatedTotalVolumeCbm = null,
    DateTimeOffset? PickupWindowStartUtc = null,
    DateTimeOffset? PickupWindowEndUtc = null,
    DateTimeOffset? DeliveryDeadlineUtc = null,
    decimal? FreightPriceAmount = null,
    string? ShipperReferenceNumber = null,
    string? HandlingInstructions = null,
    decimal? DeclaredCargoValue = null,
    IReadOnlyList<UpsertLoadItemRequest>? Items = null);

public sealed record BulkCreateDraftsRequest(
    IReadOnlyList<BulkLoadTripSpecDto> Trips,
    string? IdempotencyKey = null,
    string? BatchLabel = null,
    string? LoadSource = "ShipperLoad",
    string? BookingModel = "Spot",
    string? ShipperReferenceNumber = null,
    string? ExternalClientName = null,
    string? ExternalClientReference = null,
    Guid? PrimaryCargoCategoryId = null,
    string? CustomCargoCategoryName = null,
    string? WeightInputMode = "EstimatedTotalWeightAllowed",
    Guid? PreferredWeightUnitId = null,
    decimal? EstimatedTotalVolumeCbm = null,
    DateTimeOffset? PickupWindowStartUtc = null,
    DateTimeOffset? PickupWindowEndUtc = null,
    DateTimeOffset? DeliveryDeadlineUtc = null,
    string? TruckTypeSelectionMode = "Standard",
    Guid? SelectedPresetId = null,
    Guid? TruckTypeId = null,
    string? CustomTruckSpecification = null,
    Guid? BodyTypeId = null,
    Guid? TrailerTypeId = null,
    decimal? RequiredTempMinC = null,
    decimal? RequiredTempMaxC = null,
    string? TempControlMode = null,
    bool RequiresSpecialPermit = false,
    string? HandlingInstructions = null,
    decimal? DeclaredCargoValue = null,
    string? DeclaredCargoCurrencyCode = null,
    bool IsNegotiable = true,
    decimal? FreightPriceAmount = null,
    string? LoadCurrency = "YER",
    Guid? SourceLoadIdForAttachments = null,
    IReadOnlyList<UpsertLoadLocationItem>? Locations = null,
    IReadOnlyList<UpsertLoadItemRequest>? Items = null,
    IReadOnlyList<UpsertLoadHandlingRequirementItem>? HandlingRequirements = null,
    decimal? TotalPlannedWeightKg = null,
    string? DraftAudience = null);

public sealed record BulkCreatedLoadItemDto(
    Guid LoadId,
    string PublicLoadNumber,
    int BatchSequenceNumber,
    string LoadStatus,
    decimal? EstimatedTotalWeightKg,
    decimal? FreightPriceAmount,
    string? LoadCurrency,
    DateTimeOffset? PickupWindowStartUtc,
    string RowVersion);

public sealed record BulkCreateDraftsResultDto(
    Guid CreationBatchId,
    string? BatchLabel,
    int RequestedCount,
    int CreatedCount,
    decimal? TotalPlannedWeightKg,
    DateTimeOffset CreatedAtUtc,
    IReadOnlyList<BulkCreatedLoadItemDto> CreatedLoads);

public sealed record BulkBatchSummaryDto(
    Guid CreationBatchId,
    string? BatchLabel,
    int RequestedCount,
    int ActiveLoadsCount,
    int DraftCount,
    int PublishedCount,
    int InProgressCount,
    int CompletedCount,
    decimal? TotalPlannedWeightKg,
    DateTimeOffset CreatedAtUtc);

public sealed record ShipperDashboardRecentLoadDto(
    Guid LoadId,
    string PublicLoadNumber,
    string LoadStatus,
    bool IsNegotiable,
    decimal? FreightPriceAmount,
    string? LoadCurrency,
    decimal? EstimatedTotalWeightKg,
    DateTimeOffset? PickupWindowStartUtc,
    Guid? CreationBatchId,
    int? BatchSequenceNumber,
    DateTimeOffset UpdatedAtUtc);

public sealed record ShipperDashboardSummaryDto(
    int TotalLoads,
    int DraftCount,
    int PublishedCount,
    int EscrowFundedCount,
    int InTransitCount,
    int DisputedCount,
    int CompletedCount,
    int CreationBatchesCount,
    IReadOnlyList<ShipperDashboardRecentLoadDto> RecentLoads);
