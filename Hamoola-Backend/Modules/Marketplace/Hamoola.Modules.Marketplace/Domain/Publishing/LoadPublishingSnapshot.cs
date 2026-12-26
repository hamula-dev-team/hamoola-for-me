using NetTopologySuite.Geometries;

namespace Hamoola.Modules.Marketplace.Domain.Publishing;

/// <summary>
/// Immutable 1:1 read model frozen upon Load publishing (<c>marketplace.load_publishing_snapshots</c>).
/// Preserves historical bilingual region, city, district, and logistics hub context independently of future catalog edits.
/// </summary>
public sealed class LoadPublishingSnapshot
{
    private LoadPublishingSnapshot() { }

    public Guid PublishingCycleId { get; private set; }
    public Guid LoadId { get; private set; }
    public string PublicLoadNumber { get; private set; } = string.Empty;
    public string LoadSource { get; private set; } = "ShipperLoad";
    public string BookingModel { get; private set; } = "Spot";

    public Guid PrimaryCargoCategoryId { get; private set; }
    public string? CustomCargoCategoryName { get; private set; }
    public decimal EstimatedTotalWeightKg { get; private set; }
    public decimal? EstimatedTotalVolumeCbm { get; private set; }

    public string TruckTypeSelectionMode { get; private set; } = "Standard";
    public Guid? TruckTypeId { get; private set; }
    public string? CustomTruckSpecification { get; private set; }
    public Guid? BodyTypeId { get; private set; }
    public Guid? TrailerTypeId { get; private set; }
    public decimal? RequiredTempMinC { get; private set; }
    public decimal? RequiredTempMaxC { get; private set; }
    public string? TempControlMode { get; private set; }
    public bool RequiresSpecialPermit { get; private set; }

    public decimal? FreightPriceAmount { get; private set; }
    public string LoadCurrency { get; private set; } = "YER";

    public Guid? OriginRegionId { get; private set; }
    public Guid? OriginCityId { get; private set; }
    public Guid? OriginLogisticsHubId { get; private set; }
    public Guid? OriginLogisticsHubAccessPointId { get; private set; }
    public Guid? OriginDistrictId { get; private set; }
    public Point OriginSearchPoint { get; private set; } = null!;

    public Guid? DestinationRegionId { get; private set; }
    public Guid? DestinationCityId { get; private set; }
    public Guid? DestinationLogisticsHubId { get; private set; }
    public Guid? DestinationLogisticsHubAccessPointId { get; private set; }
    public Guid? DestinationDistrictId { get; private set; }

    public int StopCount { get; private set; }
    public DateTimeOffset PickupWindowStartUtc { get; private set; }
    public DateTimeOffset PickupWindowEndUtc { get; private set; }
    public DateTimeOffset? DeliveryDeadlineUtc { get; private set; }
    public decimal? EstimatedDistanceKm { get; private set; }
    public int? EstimatedDurationMinutes { get; private set; }

    public string SnapshotPayload { get; private set; } = "{}";
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static LoadPublishingSnapshot Create(
        Guid publishingCycleId,
        Guid loadId,
        string publicLoadNumber,
        string loadSource,
        string bookingModel,
        Guid primaryCargoCategoryId,
        string? customCargoCategoryName,
        decimal estimatedTotalWeightKg,
        decimal? estimatedTotalVolumeCbm,
        string truckTypeSelectionMode,
        Guid? truckTypeId,
        string? customTruckSpecification,
        Guid? bodyTypeId,
        Guid? trailerTypeId,
        decimal? requiredTempMinC,
        decimal? requiredTempMaxC,
        string? tempControlMode,
        bool requiresSpecialPermit,
        decimal? freightPriceAmount,
        string loadCurrency,
        Guid? originRegionId,
        Guid? originCityId,
        Guid? originLogisticsHubId,
        Guid? originDistrictId,
        decimal originLatitude,
        decimal originLongitude,
        Guid? destinationRegionId,
        Guid? destinationCityId,
        Guid? destinationLogisticsHubId,
        Guid? destinationDistrictId,
        int stopCount,
        DateTimeOffset pickupWindowStartUtc,
        DateTimeOffset pickupWindowEndUtc,
        DateTimeOffset? deliveryDeadlineUtc,
        decimal? estimatedDistanceKm,
        int? estimatedDurationMinutes,
        string snapshotPayloadJson,
        DateTimeOffset nowUtc,
        Guid? originLogisticsHubAccessPointId = null,
        Guid? destinationLogisticsHubAccessPointId = null)
    {
        return new LoadPublishingSnapshot
        {
            PublishingCycleId = publishingCycleId,
            LoadId = loadId,
            PublicLoadNumber = publicLoadNumber,
            LoadSource = loadSource,
            BookingModel = bookingModel,
            PrimaryCargoCategoryId = primaryCargoCategoryId,
            CustomCargoCategoryName = customCargoCategoryName,
            EstimatedTotalWeightKg = estimatedTotalWeightKg,
            EstimatedTotalVolumeCbm = estimatedTotalVolumeCbm,
            TruckTypeSelectionMode = truckTypeSelectionMode,
            TruckTypeId = truckTypeId,
            CustomTruckSpecification = customTruckSpecification,
            BodyTypeId = bodyTypeId,
            TrailerTypeId = trailerTypeId,
            RequiredTempMinC = requiredTempMinC,
            RequiredTempMaxC = requiredTempMaxC,
            TempControlMode = tempControlMode,
            RequiresSpecialPermit = requiresSpecialPermit,
            FreightPriceAmount = freightPriceAmount,
            LoadCurrency = loadCurrency,
            OriginRegionId = originRegionId,
            OriginCityId = originCityId,
            OriginLogisticsHubId = originLogisticsHubId,
            OriginLogisticsHubAccessPointId = originLogisticsHubAccessPointId,
            OriginDistrictId = originDistrictId,
            OriginSearchPoint = new Point((double)originLongitude, (double)originLatitude) { SRID = 4326 },
            DestinationRegionId = destinationRegionId,
            DestinationCityId = destinationCityId,
            DestinationLogisticsHubId = destinationLogisticsHubId,
            DestinationLogisticsHubAccessPointId = destinationLogisticsHubAccessPointId,
            DestinationDistrictId = destinationDistrictId,
            StopCount = stopCount,
            PickupWindowStartUtc = pickupWindowStartUtc,
            PickupWindowEndUtc = pickupWindowEndUtc,
            DeliveryDeadlineUtc = deliveryDeadlineUtc,
            EstimatedDistanceKm = estimatedDistanceKm,
            EstimatedDurationMinutes = estimatedDurationMinutes,
            SnapshotPayload = snapshotPayloadJson,
            CreatedAtUtc = nowUtc,
        };
    }
}
