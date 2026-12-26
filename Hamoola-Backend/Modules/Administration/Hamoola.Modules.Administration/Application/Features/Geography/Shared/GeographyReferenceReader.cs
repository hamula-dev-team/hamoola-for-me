using Hamoola.BuildingBlocks.Geography;
using Hamoola.Modules.Administration.Application.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Shared;

/// <summary>
/// Read-only in-process reference adapter serving verified Administration geography and catalog items
/// to TransportRequests and Marketplace without cross-schema table joins.
/// </summary>
internal sealed class GeographyReferenceReader(IAdministrationDbContext db) : IGeographyReferenceReader
{
    private const string VerifiedStatus = "Verified";

    public async Task<GeoRegionSummary?> GetVerifiedRegionAsync(Guid regionId, CancellationToken ct = default)
    {
        return await (
            from r in db.Regions.AsNoTracking()
            join c in db.Countries.AsNoTracking() on r.CountryId equals c.CountryId
            join p in db.Regions.AsNoTracking() on r.ParentRegionId equals p.RegionId into parentGroup
            from parent in parentGroup.DefaultIfEmpty()
            where r.RegionId == regionId
               && r.IsActive
               && r.VerificationStatus == VerifiedStatus
               && c.IsActive
               && c.VerificationStatus == VerifiedStatus
            select new GeoRegionSummary(
                r.RegionId,
                c.CountryId,
                c.IsoAlpha2,
                c.NameAr,
                c.NameEn,
                r.ParentRegionId,
                r.AdminLevel,
                r.NameAr,
                r.NameEn,
                parent != null ? parent.NameAr : null,
                parent != null ? parent.NameEn : null))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default)
    {
        return await db.Cities
            .AsNoTracking()
            .Where(c => c.CityId == cityId && c.IsActive && c.VerificationStatus == VerifiedStatus)
            .Select(c => new GeoCitySummary(
                c.CityId,
                c.RegionId,
                c.SettlementKind,
                c.NameAr,
                c.NameEn,
                c.CenterLatitude,
                c.CenterLongitude,
                c.IsOtherOption))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<GeoDistrictSummary?> GetVerifiedDistrictAsync(Guid districtId, CancellationToken ct = default)
    {
        return await db.Districts
            .AsNoTracking()
            .Where(d => d.DistrictId == districtId && d.IsActive && d.VerificationStatus == VerifiedStatus)
            .Select(d => new GeoDistrictSummary(
                d.DistrictId,
                d.CityId,
                d.LocalUnitKind,
                d.NameAr,
                d.NameEn,
                d.CenterLatitude,
                d.CenterLongitude,
                d.IsOtherOption))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<GeoLogisticsHubSummary?> GetVerifiedLogisticsHubAsync(Guid hubId, CancellationToken ct = default)
    {
        return await db.LogisticsHubs
            .AsNoTracking()
            .Where(h => h.HubId == hubId
                     && h.IsActive
                     && h.VerificationStatus == VerifiedStatus
                     && db.Regions.Any(r => r.RegionId == h.RegionId
                                         && r.IsActive
                                         && r.VerificationStatus == VerifiedStatus
                                         && db.Countries.Any(c => c.CountryId == r.CountryId
                                                               && c.IsActive
                                                               && c.VerificationStatus == VerifiedStatus)))
            .Select(h => new GeoLogisticsHubSummary(
                h.HubId,
                h.RegionId,
                h.CityId,
                h.HubKind,
                h.NameAr,
                h.NameEn,
                h.CenterLatitude,
                h.CenterLongitude))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<GeoLogisticsHubAccessPointSummary?> GetVerifiedLogisticsHubAccessPointAsync(Guid accessPointId, CancellationToken ct = default)
    {
        return await (
            from ap in db.LogisticsHubAccessPoints.AsNoTracking()
            join h in db.LogisticsHubs.AsNoTracking() on ap.HubId equals h.HubId
            join r in db.Regions.AsNoTracking() on h.RegionId equals r.RegionId
            join c in db.Countries.AsNoTracking() on r.CountryId equals c.CountryId
            where ap.AccessPointId == accessPointId
               && ap.IsActive
               && ap.VerificationStatus == VerifiedStatus
               && h.IsActive
               && h.VerificationStatus == VerifiedStatus
               && r.IsActive
               && r.VerificationStatus == VerifiedStatus
               && c.IsActive
               && c.VerificationStatus == VerifiedStatus
            select new GeoLogisticsHubAccessPointSummary(
                ap.AccessPointId,
                ap.HubId,
                ap.AccessPointKind,
                ap.NameAr,
                ap.NameEn,
                ap.Latitude,
                ap.Longitude,
                ap.IsPrimary))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<IReadOnlyList<Guid>> ExpandRegionHierarchyIdsAsync(Guid regionId, CancellationToken ct = default)
    {
        var ids = await db.Regions
            .AsNoTracking()
            .Where(r => r.IsActive
                     && r.VerificationStatus == VerifiedStatus
                     && (r.RegionId == regionId || r.ParentRegionId == regionId))
            .Select(r => r.RegionId)
            .ToListAsync(ct);

        return ids.Count > 0 ? ids : [regionId];
    }

    public async Task<bool> IsActiveCurrencyAsync(string currencyCode, CancellationToken ct = default)
    {
        var normalized = currencyCode.Trim().ToUpperInvariant();
        return await db.Currencies
            .AsNoTracking()
            .AnyAsync(c => c.CurrencyCode == normalized && c.IsActive, ct);
    }

    public async Task<bool> IsActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default)
    {
        return await db.CargoCategories
            .AsNoTracking()
            .AnyAsync(c => c.CargoCategoryId == categoryId && c.IsActive, ct);
    }

    public async Task<CatalogCargoCategorySummary?> GetActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default)
    {
        return await db.CargoCategories
            .AsNoTracking()
            .Where(c => c.CargoCategoryId == categoryId && c.IsActive)
            .Select(c => new CatalogCargoCategorySummary(
                c.CargoCategoryId,
                c.Code,
                c.IsPhotoRequired,
                c.RequiresCustomDescription))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<bool> IsActiveTruckSpecAsync(
        Guid truckTypeId,
        Guid? bodyTypeId,
        Guid? trailerTypeId,
        CancellationToken ct = default)
    {
        var truckOk = await db.TruckTypes
            .AsNoTracking()
            .AnyAsync(t => t.TruckTypeId == truckTypeId && t.IsActive, ct);
        if (!truckOk) return false;

        if (bodyTypeId.HasValue)
        {
            var bodyOk = await db.BodyTypes
                .AsNoTracking()
                .AnyAsync(b => b.BodyTypeId == bodyTypeId.Value && b.IsActive, ct);
            if (!bodyOk) return false;
        }

        if (trailerTypeId.HasValue)
        {
            var trailerOk = await db.TrailerTypes
                .AsNoTracking()
                .AnyAsync(t => t.TrailerTypeId == trailerTypeId.Value && t.IsActive, ct);
            if (!trailerOk) return false;
        }

        return true;
    }

    public async Task<bool> IsActiveVehiclePresetAsync(Guid presetId, CancellationToken ct = default)
    {
        return await db.VehiclePresets
            .AsNoTracking()
            .AnyAsync(p => p.PresetId == presetId && p.IsActive, ct);
    }

    public async Task<bool> IsActiveWeightUnitAsync(Guid unitId, CancellationToken ct = default)
    {
        return await db.MeasurementUnits
            .AsNoTracking()
            .AnyAsync(u => u.UnitId == unitId && u.IsActive, ct);
    }

    public async Task<CatalogPackagingUnitSummary?> GetActivePackagingUnitAsync(Guid packagingUnitId, CancellationToken ct = default)
    {
        return await db.PackagingUnits
            .AsNoTracking()
            .Where(p => p.PackagingUnitId == packagingUnitId && p.IsActive)
            .Select(p => new CatalogPackagingUnitSummary(
                p.PackagingUnitId,
                p.Code,
                p.RequiresCustomDescription,
                p.VisibleToIndividualShipper))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<CatalogDocumentTypeSummary?> GetActiveDocumentTypeAsync(Guid documentTypeId, CancellationToken ct = default)
    {
        return await db.DocumentTypes
            .AsNoTracking()
            .Where(d => d.DocumentTypeId == documentTypeId && d.IsActive)
            .Select(d => new CatalogDocumentTypeSummary(
                d.DocumentTypeId,
                d.Code,
                d.RequiresCustomDescription,
                d.VisibleToIndividualShipper))
            .FirstOrDefaultAsync(ct);
    }
}
