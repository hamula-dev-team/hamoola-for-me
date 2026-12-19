namespace Hamoola.BuildingBlocks.Geography;

/// <summary>
/// Narrow read-only Geography &amp; Catalog reference contract in <c>BuildingBlocks</c> consumed by
/// <c>TransportRequests</c> and <c>Marketplace</c> without cross-schema table coupling.
/// </summary>
public interface IGeographyReferenceReader
{
    Task<GeoRegionSummary?> GetVerifiedRegionAsync(Guid regionId, CancellationToken ct = default);
    Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default);
    Task<GeoDistrictSummary?> GetVerifiedDistrictAsync(Guid districtId, CancellationToken ct = default);
    Task<GeoLogisticsHubSummary?> GetVerifiedLogisticsHubAsync(Guid hubId, CancellationToken ct = default);
    Task<IReadOnlyList<Guid>> ExpandRegionHierarchyIdsAsync(Guid regionId, CancellationToken ct = default);
    Task<bool> IsActiveCurrencyAsync(string currencyCode, CancellationToken ct = default);
    Task<bool> IsActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default);
    Task<bool> IsActiveTruckSpecAsync(Guid truckTypeId, Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default);
    Task<bool> IsActiveVehiclePresetAsync(Guid presetId, CancellationToken ct = default);
    Task<bool> IsActiveWeightUnitAsync(Guid unitId, CancellationToken ct = default);
}

public sealed record GeoRegionSummary(
    Guid RegionId,
    Guid CountryId,
    string CountryIsoAlpha2,
    string CountryNameAr,
    string CountryNameEn,
    Guid? ParentRegionId,
    short AdminLevel,
    string NameAr,
    string NameEn,
    string? ParentNameAr,
    string? ParentNameEn);

public sealed record GeoCitySummary(
    Guid CityId,
    Guid RegionId,
    string SettlementKind,
    string NameAr,
    string NameEn,
    decimal CenterLatitude,
    decimal CenterLongitude,
    bool IsOtherOption);

public sealed record GeoDistrictSummary(
    Guid DistrictId,
    Guid CityId,
    string LocalUnitKind,
    string NameAr,
    string NameEn,
    decimal? CenterLatitude,
    decimal? CenterLongitude,
    bool IsOtherOption);

public sealed record GeoLogisticsHubSummary(
    Guid HubId,
    Guid RegionId,
    Guid? CityId,
    string HubKind,
    string NameAr,
    string NameEn,
    decimal CenterLatitude,
    decimal CenterLongitude);
