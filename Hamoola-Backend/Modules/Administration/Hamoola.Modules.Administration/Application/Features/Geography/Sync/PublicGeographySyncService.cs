using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Cities;
using Hamoola.Modules.Administration.Application.Features.Geography.Countries;
using Hamoola.Modules.Administration.Application.Features.Geography.Districts;
using Hamoola.Modules.Administration.Application.Features.Geography.Regions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Sync;

/// <summary>
/// Performs version-based delta synchronization of active &amp; Verified Geography catalogs for mobile clients
/// (<c>ShipperLocalDb</c> and <c>DriverLocalDb</c>), strictly excluding heavy <c>boundary_geom</c> payloads.
/// </summary>
internal sealed class PublicGeographySyncService(
    IAdministrationDbContext db,
    ISpatialValidationQuery spatialQuery)
{
    public const string LogisticsHubsCatalogKey = "LOGISTICS_HUBS";
    public const string LogisticsHubAccessPointsCatalogKey = "LOGISTICS_HUB_ACCESS_POINTS";
    private const string VerifiedStatus = "Verified";

    public async Task<Result<PublicSpatialResolveDto>> ResolveAsync(
        decimal latitude,
        decimal longitude,
        CancellationToken ct)
    {
        if (latitude is < -90m or > 90m || longitude is < -180m or > 180m)
        {
            return Result<PublicSpatialResolveDto>.Failure(
                new DomainError("Administration.Geography.Cities.InvalidCoordinates", ErrorKind.Unprocessable));
        }

        var resolved = await spatialQuery.ResolveCoordinatesAsync(latitude, longitude, ct);
        return Result<PublicSpatialResolveDto>.Success(resolved);
    }

    public async Task<Result<GeographySyncResponseDto>> SyncAsync(
        long countriesVersion,
        long regionsVersion,
        long citiesVersion,
        long districtsVersion,
        long logisticsHubsVersion,
        CancellationToken ct,
        long logisticsHubAccessPointsVersion = 0)
    {
        var versionMap = await db.CatalogVersions
            .AsNoTracking()
            .Where(v => v.CatalogKey == CountriesService.CatalogKey
                     || v.CatalogKey == RegionsService.CatalogKey
                     || v.CatalogKey == CitiesService.CatalogKey
                     || v.CatalogKey == DistrictsService.CatalogKey
                     || v.CatalogKey == LogisticsHubsCatalogKey
                     || v.CatalogKey == LogisticsHubAccessPointsCatalogKey)
            .ToDictionaryAsync(v => v.CatalogKey, v => v.CurrentVersion, ct);

        var serverVersions = new GeographyVersionsDto(
            Countries: versionMap.GetValueOrDefault(CountriesService.CatalogKey, 1),
            Regions: versionMap.GetValueOrDefault(RegionsService.CatalogKey, 1),
            Cities: versionMap.GetValueOrDefault(CitiesService.CatalogKey, 1),
            Districts: versionMap.GetValueOrDefault(DistrictsService.CatalogKey, 1),
            LogisticsHubs: versionMap.GetValueOrDefault(LogisticsHubsCatalogKey, 1),
            LogisticsHubAccessPoints: versionMap.GetValueOrDefault(LogisticsHubAccessPointsCatalogKey, 1));

        IReadOnlyList<SyncCountryItemDto>? countries = null;
        if (countriesVersion < serverVersions.Countries)
        {
            countries = await db.Countries
                .AsNoTracking()
                .Where(c => c.IsActive && c.VerificationStatus == VerifiedStatus)
                .OrderBy(c => c.SortOrder)
                .ThenBy(c => c.NameAr)
                .Select(c => new SyncCountryItemDto(
                    c.CountryId,
                    c.IsoAlpha2,
                    c.IsoAlpha3,
                    c.DialCode,
                    c.NameAr,
                    c.NameEn,
                    c.SortOrder,
                    c.PrimaryRegionLabelAr,
                    c.PrimaryRegionLabelEn,
                    c.SecondaryRegionLabelAr,
                    c.SecondaryRegionLabelEn))
                .ToListAsync(ct);
        }

        IReadOnlyList<SyncRegionItemDto>? regions = null;
        if (regionsVersion < serverVersions.Regions)
        {
            regions = await (
                from r in db.Regions.AsNoTracking()
                join co in db.Countries.AsNoTracking() on r.CountryId equals co.CountryId
                where r.IsActive && r.VerificationStatus == VerifiedStatus
                   && co.IsActive && co.VerificationStatus == VerifiedStatus
                   && (r.ParentRegionId == null
                       || db.Regions.Any(pr => pr.RegionId == r.ParentRegionId
                                            && pr.IsActive
                                            && pr.VerificationStatus == VerifiedStatus))
                orderby r.AdminLevel, r.SortOrder, r.NameAr
                select new SyncRegionItemDto(
                    r.RegionId,
                    r.CountryId,
                    r.NameAr,
                    r.NameEn,
                    r.NormalizedSearchText,
                    r.SortOrder,
                    r.ParentRegionId,
                    r.AdminLevel))
                .ToListAsync(ct);
        }

        IReadOnlyList<SyncCityItemDto>? cities = null;
        if (citiesVersion < serverVersions.Cities)
        {
            cities = await (
                from c in db.Cities.AsNoTracking()
                join r in db.Regions.AsNoTracking() on c.RegionId equals r.RegionId
                join co in db.Countries.AsNoTracking() on r.CountryId equals co.CountryId
                where c.IsActive && c.VerificationStatus == VerifiedStatus
                   && r.IsActive && r.VerificationStatus == VerifiedStatus
                   && co.IsActive && co.VerificationStatus == VerifiedStatus
                orderby c.IsOtherOption, c.SortOrder, c.NameAr
                select new SyncCityItemDto(
                    c.CityId,
                    c.RegionId,
                    c.NameAr,
                    c.NameEn,
                    c.NormalizedSearchText,
                    c.CenterLatitude,
                    c.CenterLongitude,
                    c.GeofenceRadiusKm,
                    c.IsOtherOption,
                    c.SortOrder,
                    c.SettlementKind,
                    c.TimeZoneId))
                .ToListAsync(ct);
        }

        IReadOnlyList<SyncDistrictItemDto>? districts = null;
        if (districtsVersion < serverVersions.Districts)
        {
            districts = await (
                from d in db.Districts.AsNoTracking()
                join c in db.Cities.AsNoTracking() on d.CityId equals c.CityId
                join r in db.Regions.AsNoTracking() on c.RegionId equals r.RegionId
                join co in db.Countries.AsNoTracking() on r.CountryId equals co.CountryId
                where d.IsActive && d.VerificationStatus == VerifiedStatus
                   && c.IsActive && c.VerificationStatus == VerifiedStatus
                   && r.IsActive && r.VerificationStatus == VerifiedStatus
                   && co.IsActive && co.VerificationStatus == VerifiedStatus
                orderby d.IsOtherOption, d.SortOrder, d.NameAr
                select new SyncDistrictItemDto(
                    d.DistrictId,
                    d.CityId,
                    d.NameAr,
                    d.NameEn,
                    d.NormalizedSearchText,
                    d.CenterLatitude,
                    d.CenterLongitude,
                    d.GeofenceRadiusKm,
                    d.IsOtherOption,
                    d.SortOrder,
                    d.LocalUnitKind))
                .ToListAsync(ct);
        }

        IReadOnlyList<SyncLogisticsHubItemDto>? hubs = null;
        if (logisticsHubsVersion < serverVersions.LogisticsHubs)
        {
            hubs = await (
                from h in db.LogisticsHubs.AsNoTracking()
                join r in db.Regions.AsNoTracking() on h.RegionId equals r.RegionId
                join co in db.Countries.AsNoTracking() on r.CountryId equals co.CountryId
                where h.IsActive && h.VerificationStatus == VerifiedStatus
                   && r.IsActive && r.VerificationStatus == VerifiedStatus
                   && co.IsActive && co.VerificationStatus == VerifiedStatus
                orderby h.SortOrder, h.NameAr
                select new SyncLogisticsHubItemDto(
                    h.HubId,
                    h.RegionId,
                    h.CityId,
                    h.HubKind,
                    h.NameAr,
                    h.NameEn,
                    h.NormalizedSearchText,
                    h.CenterLatitude,
                    h.CenterLongitude,
                    h.GeofenceRadiusKm,
                    h.SortOrder,
                    h.TimeZoneId))
                .ToListAsync(ct);
        }

        IReadOnlyList<SyncLogisticsHubAccessPointItemDto>? accessPoints = null;
        if (logisticsHubAccessPointsVersion < serverVersions.LogisticsHubAccessPoints)
        {
            accessPoints = await (
                from ap in db.LogisticsHubAccessPoints.AsNoTracking()
                join h in db.LogisticsHubs.AsNoTracking() on ap.HubId equals h.HubId
                join r in db.Regions.AsNoTracking() on h.RegionId equals r.RegionId
                join co in db.Countries.AsNoTracking() on r.CountryId equals co.CountryId
                where ap.IsActive && ap.VerificationStatus == VerifiedStatus
                   && h.IsActive && h.VerificationStatus == VerifiedStatus
                   && r.IsActive && r.VerificationStatus == VerifiedStatus
                   && co.IsActive && co.VerificationStatus == VerifiedStatus
                orderby ap.HubId, ap.IsPrimary descending, ap.SortOrder, ap.NameAr
                select new SyncLogisticsHubAccessPointItemDto(
                    ap.AccessPointId,
                    ap.HubId,
                    ap.AccessPointKind,
                    ap.NameAr,
                    ap.NameEn,
                    ap.Latitude,
                    ap.Longitude,
                    ap.IsPrimary,
                    ap.SortOrder))
                .ToListAsync(ct);
        }

        var upToDate = countries is null && regions is null && cities is null && districts is null && hubs is null && accessPoints is null;

        return Result<GeographySyncResponseDto>.Success(new GeographySyncResponseDto(
            UpToDate: upToDate,
            Versions: serverVersions,
            Countries: countries,
            Regions: regions,
            Cities: cities,
            Districts: districts,
            LogisticsHubs: hubs,
            LogisticsHubAccessPoints: accessPoints));
    }
}
