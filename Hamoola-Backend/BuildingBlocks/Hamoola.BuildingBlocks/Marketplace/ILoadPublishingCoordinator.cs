using Hamoola.BuildingBlocks.Results;

namespace Hamoola.BuildingBlocks.Marketplace;

/// <summary>
/// Cross-module contract invoked when publishing a verified load from <c>TransportRequests</c>
/// into an immutable <c>Marketplace</c> publishing cycle and geographic snapshot.
/// </summary>
public interface ILoadPublishingCoordinator
{
    Task<Result<PublishLoadCycleResult>> PublishCycleAsync(
        PublishLoadCycleCommand command,
        CancellationToken ct = default);
}

public sealed record PublishLoadCycleCommand(
    Guid LoadId,
    Guid OwnerAccountId,
    Guid PublishedByActorUserId,
    string PublicLoadNumber,
    string LoadSource,
    string BookingModel,
    Guid PrimaryCargoCategoryId,
    string? CustomCargoCategoryName,
    decimal EstimatedTotalWeightKg,
    decimal? EstimatedTotalVolumeCbm,
    string TruckTypeSelectionMode,
    Guid? TruckTypeId,
    string? CustomTruckSpecification,
    Guid? BodyTypeId,
    Guid? TrailerTypeId,
    decimal? RequiredTempMinC,
    decimal? RequiredTempMaxC,
    string? TempControlMode,
    bool RequiresSpecialPermit,
    string PricingMode,
    decimal? FreightPriceAmount,
    string LoadCurrency,
    string Audience,
    string DistributionScope,
    DateTimeOffset? BiddingDeadlineUtc,
    DateTimeOffset PickupWindowStartUtc,
    DateTimeOffset PickupWindowEndUtc,
    DateTimeOffset? DeliveryDeadlineUtc,
    decimal? EstimatedDistanceKm,
    int? EstimatedDurationMinutes,
    int StopCount,
    PublishedStopSnapshot Origin,
    PublishedStopSnapshot Destination,
    IReadOnlyList<PublishedStopSnapshot> Stops,
    string? IdempotencyKey,
    int SettingsVersionSnapshot = 1,
    decimal OwnerCommissionRateSnapshot = 0m,
    decimal ProviderCommissionRateSnapshot = 0m,
    int DefaultNetworkPhaseMinutes = 60,
    bool RequirePreHoldOnInstantBookPublish = false,
    IReadOnlyList<PublishedItemSnapshot>? Items = null,
    IReadOnlyList<PublishedPhotoSnapshot>? CargoPhotos = null,
    IReadOnlyList<PublishedHandlingRequirementSnapshot>? HandlingRequirements = null);

public sealed record PublishedHandlingRequirementSnapshot(
    Guid RequirementId,
    string Code,
    string NameAr,
    string NameEn,
    bool IsMandatory,
    string? CustomDescription = null);

public sealed record PublishedPhotoSnapshot(
    Guid AttachmentId,
    int DisplayOrder,
    string MimeType);

public sealed record PublishedItemSnapshot(
    int ItemOrder,
    string? ItemDescription,
    decimal? Quantity,
    string? PackagingUnitCode,
    string? CustomPackagingUnitName,
    decimal? UnitWeightKg,
    decimal? TotalItemWeightKg,
    decimal? UnitVolumeCbm,
    bool IsStackable,
    Guid? CargoItemTypeId = null,
    string? CargoItemTypeCode = null,
    string? CargoItemTypeNameAr = null,
    string? CargoItemTypeNameEn = null,
    string? HsCodePrefix = null,
    bool RequiresSpecialHandlingNotice = false);

public sealed record PublishedStopSnapshot(
    string LocationType,
    int SequenceOrder,
    Guid? CountryId,
    string? CountryNameAr,
    string? CountryNameEn,
    Guid? RegionId,
    string? RegionNameAr,
    string? RegionNameEn,
    Guid? ParentRegionId,
    string? ParentRegionNameAr,
    string? ParentRegionNameEn,
    Guid? CityId,
    string? CityNameAr,
    string? CityNameEn,
    Guid? LogisticsHubId,
    string? HubKind,
    string? HubNameAr,
    string? HubNameEn,
    Guid? DistrictId,
    string? DistrictNameAr,
    string? DistrictNameEn,
    string? CustomCityName,
    string? CustomDistrictName,
    decimal Latitude,
    decimal Longitude,
    string? FacilityName,
    string? AddressLine,
    Guid? LogisticsHubAccessPointId = null,
    string? AccessPointKind = null,
    string? AccessPointNameAr = null,
    string? AccessPointNameEn = null,
    string? CoordinatePrecision = null);

public sealed record PublishLoadCycleResult(
    Guid PublishingCycleId,
    int CycleNumber,
    DateTimeOffset PublishedAtUtc);
