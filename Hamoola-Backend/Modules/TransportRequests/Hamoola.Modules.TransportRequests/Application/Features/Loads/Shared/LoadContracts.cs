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
    string? RowVersion = null);

/// <summary>Single ordered Pickup or Dropoff stop in a load.</summary>
public sealed record UpsertLoadLocationItem(
    string LocationType,
    int SequenceOrder,
    Guid RegionId,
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
    string? ContactPhone = null);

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
    string Audience = "AllProviders",
    string DistributionScope = "OpenMarketplaceOnly",
    DateTimeOffset? BiddingDeadlineUtc = null,
    string? IdempotencyKey = null,
    string? RowVersion = null);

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
    string? ContactPhone);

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
    bool IsReadyToPublish = false);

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
    string RowVersion);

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
