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
            .Where(c => c.CityId == cityId
                     && c.IsActive
                     && c.VerificationStatus == VerifiedStatus
                     && db.Regions.Any(r => r.RegionId == c.RegionId
                                         && r.IsActive
                                         && r.VerificationStatus == VerifiedStatus
                                         && db.Countries.Any(co => co.CountryId == r.CountryId
                                                                && co.IsActive
                                                                && co.VerificationStatus == VerifiedStatus)))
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
                c.RequiresCustomDescription,
                c.VisibleToIndividualShipper,
                c.VisibleToCommercialShipper,
                c.VisibleToTransportPartner,
                c.IsRestrictedOrHazardous))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<CatalogCargoItemTypeSummary?> GetActiveCargoItemTypeAsync(Guid itemTypeId, CancellationToken ct = default)
    {
        return await db.CargoItemTypes
            .AsNoTracking()
            .Where(i => i.CargoItemTypeId == itemTypeId && i.IsActive)
            .Select(i => new CatalogCargoItemTypeSummary(
                i.CargoItemTypeId,
                i.CargoCategoryId,
                i.Code,
                i.NameAr,
                i.NameEn,
                i.HsCodePrefix,
                i.VisibleToIndividualShipper,
                i.VisibleToCommercialShipper,
                i.IsRestrictedOrHazardous,
                i.RequiresSpecialHandlingNotice))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<bool> IsCargoCategoryEligibleAsync(Guid categoryId, bool commercialEligible, CancellationToken ct = default)
    {
        var query = db.CargoCategories
            .AsNoTracking()
            .Where(c => c.CargoCategoryId == categoryId && c.IsActive);

        query = commercialEligible
            ? query.Where(c => c.VisibleToIndividualShipper || c.VisibleToCommercialShipper)
            : query.Where(c => c.VisibleToIndividualShipper);

        return await query.AnyAsync(ct);
    }

    public async Task<bool> IsActiveCargoItemTypeForCategoryAsync(
        Guid itemTypeId,
        Guid categoryId,
        bool commercialEligible,
        CancellationToken ct = default)
    {
        var query = from i in db.CargoItemTypes.AsNoTracking()
                    join c in db.CargoCategories.AsNoTracking() on i.CargoCategoryId equals c.CargoCategoryId
                    where i.CargoItemTypeId == itemTypeId
                       && i.CargoCategoryId == categoryId
                       && i.IsActive
                       && c.IsActive
                    select new { Item = i, Category = c };

        query = commercialEligible
            ? query.Where(x => (x.Category.VisibleToIndividualShipper || x.Category.VisibleToCommercialShipper)
                            && (x.Item.VisibleToIndividualShipper || x.Item.VisibleToCommercialShipper))
            : query.Where(x => x.Category.VisibleToIndividualShipper && x.Item.VisibleToIndividualShipper);

        return await query.AnyAsync(ct);
    }

    public async Task<bool> IsActiveTruckSpecAsync(
        Guid truckTypeId,
        Guid? bodyTypeId,
        Guid? trailerTypeId,
        CancellationToken ct = default)
    {
        var truck = await db.TruckTypes
            .AsNoTracking()
            .Where(t => t.TruckTypeId == truckTypeId && t.IsActive)
            .Select(t => new { t.TruckTypeId, t.StructuralCategory })
            .FirstOrDefaultAsync(ct);
        if (truck is null) return false;

        if (truck.StructuralCategory == "Rigid")
        {
            if (trailerTypeId.HasValue) return false;
            if (bodyTypeId.HasValue)
            {
                return await db.BodyTypes
                    .AsNoTracking()
                    .AnyAsync(b => b.BodyTypeId == bodyTypeId.Value && b.IsActive, ct);
            }
            return true;
        }

        if (truck.StructuralCategory == "Articulated")
        {
            if (bodyTypeId.HasValue) return false;
            if (trailerTypeId.HasValue)
            {
                return await db.TrailerTypes
                    .AsNoTracking()
                    .AnyAsync(t => t.TrailerTypeId == trailerTypeId.Value && t.IsActive, ct);
            }
            return true;
        }

        // Custom truck type must not attach conflicting rigid/articulated catalog IDs
        return !bodyTypeId.HasValue && !trailerTypeId.HasValue;
    }

    public async Task<bool> DoesTruckSpecRequireTemperatureAsync(
        Guid? bodyTypeId,
        Guid? trailerTypeId,
        CancellationToken ct = default)
    {
        if (bodyTypeId.HasValue && await db.BodyTypes.AsNoTracking()
            .AnyAsync(b => b.BodyTypeId == bodyTypeId.Value && b.IsActive && b.RequiresTemperatureControl, ct))
        {
            return true;
        }

        if (trailerTypeId.HasValue && await db.TrailerTypes.AsNoTracking()
            .AnyAsync(t => t.TrailerTypeId == trailerTypeId.Value && t.IsActive && t.RequiresTemperatureControl, ct))
        {
            return true;
        }

        return false;
    }

    public async Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetActiveHandlingRequirementsAsync(
        IReadOnlyCollection<Guid> requirementIds,
        CancellationToken ct = default)
    {
        if (requirementIds.Count == 0) return [];

        var distinctIds = requirementIds.Distinct().ToArray();
        var reqs = await db.HandlingRequirements
            .AsNoTracking()
            .Where(r => distinctIds.Contains(r.RequirementId) && r.IsActive)
            .OrderBy(r => r.SortOrder)
            .ToListAsync(ct);
        if (reqs.Count == 0) return [];

        var reqIds = reqs.Select(r => r.RequirementId).ToArray();
        var bodyLinks = await db.HandlingRequirementBodyTypes
            .AsNoTracking()
            .Where(x => reqIds.Contains(x.RequirementId))
            .ToListAsync(ct);
        var trailerLinks = await db.HandlingRequirementTrailerTypes
            .AsNoTracking()
            .Where(x => reqIds.Contains(x.RequirementId))
            .ToListAsync(ct);

        var bodyByReq = bodyLinks.GroupBy(x => x.RequirementId).ToDictionary(g => g.Key, g => g.ToList());
        var trailerByReq = trailerLinks.GroupBy(x => x.RequirementId).ToDictionary(g => g.Key, g => g.ToList());

        return reqs.Select(r =>
        {
            var bl = bodyByReq.GetValueOrDefault(r.RequirementId, []);
            var tl = trailerByReq.GetValueOrDefault(r.RequirementId, []);
            return new CatalogHandlingRequirementSummary(
                r.RequirementId,
                r.Code,
                r.NameAr,
                r.NameEn,
                r.AppliesToAllVehicles,
                r.RequiresCustomDescription,
                r.VisibleToIndividualShipper,
                bl.Select(x => x.BodyTypeId).ToList(),
                tl.Select(x => x.TrailerTypeId).ToList(),
                bl.Where(x => x.IsMandatoryDefault).Select(x => x.BodyTypeId).ToList(),
                tl.Where(x => x.IsMandatoryDefault).Select(x => x.TrailerTypeId).ToList());
        }).ToList();
    }

    public async Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetMandatoryHandlingRequirementsForSpecAsync(
        Guid? bodyTypeId,
        Guid? trailerTypeId,
        CancellationToken ct = default)
    {
        if (!bodyTypeId.HasValue && !trailerTypeId.HasValue) return [];

        var reqIds = new HashSet<Guid>();
        if (bodyTypeId.HasValue)
        {
            var ids = await db.HandlingRequirementBodyTypes
                .AsNoTracking()
                .Where(x => x.BodyTypeId == bodyTypeId.Value && x.IsMandatoryDefault)
                .Select(x => x.RequirementId)
                .ToListAsync(ct);
            foreach (var id in ids) reqIds.Add(id);
        }

        if (trailerTypeId.HasValue)
        {
            var ids = await db.HandlingRequirementTrailerTypes
                .AsNoTracking()
                .Where(x => x.TrailerTypeId == trailerTypeId.Value && x.IsMandatoryDefault)
                .Select(x => x.RequirementId)
                .ToListAsync(ct);
            foreach (var id in ids) reqIds.Add(id);
        }

        return reqIds.Count == 0
            ? []
            : await GetActiveHandlingRequirementsAsync(reqIds, ct);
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
                d.VisibleToIndividualShipper,
                d.IsActive))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<CatalogDocumentTypeSummary?> GetDocumentTypeByIdAsync(Guid documentTypeId, CancellationToken ct = default)
    {
        return await db.DocumentTypes
            .AsNoTracking()
            .Where(d => d.DocumentTypeId == documentTypeId)
            .Select(d => new CatalogDocumentTypeSummary(
                d.DocumentTypeId,
                d.Code,
                d.RequiresCustomDescription,
                d.VisibleToIndividualShipper,
                d.IsActive))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<IReadOnlyList<CatalogDocumentRequirementRuleSummary>> GetActiveDocumentRequirementRulesAsync(
        CancellationToken ct = default)
    {
        return await (
            from r in db.DocumentRequirementRules.AsNoTracking()
            join d in db.DocumentTypes.AsNoTracking() on r.DocumentTypeId equals d.DocumentTypeId
            where r.IsActive && !r.IsArchived && d.IsActive
            orderby r.SortOrder
            select new CatalogDocumentRequirementRuleSummary(
                r.RuleId,
                r.DocumentTypeId,
                d.Code,
                r.TriggerKind,
                r.TriggerRefId,
                r.RequirementStage,
                d.VisibleToIndividualShipper,
                d.NameAr,
                d.NameEn,
                r.NotesAr,
                r.NotesEn,
                d.RequiresCustomDescription)
        ).ToListAsync(ct);
    }

    public async Task<CatalogSearchMatchIds> FindCatalogIdsBySearchTermAsync(string searchTerm, CancellationToken ct = default)
    {
        var term = searchTerm?.Trim() ?? string.Empty;
        if (term.Length < 2)
        {
            return CatalogSearchMatchIds.Empty;
        }

        var pattern = $"%{term}%";
        var regions = await db.Regions.AsNoTracking()
            .Where(r => EF.Functions.ILike(r.NameAr, pattern) || EF.Functions.ILike(r.NameEn, pattern))
            .Select(r => r.RegionId).Take(100).ToListAsync(ct);
        var cities = await db.Cities.AsNoTracking()
            .Where(c => EF.Functions.ILike(c.NameAr, pattern) || EF.Functions.ILike(c.NameEn, pattern))
            .Select(c => c.CityId).Take(100).ToListAsync(ct);
        var hubs = await db.LogisticsHubs.AsNoTracking()
            .Where(h => EF.Functions.ILike(h.NameAr, pattern) || EF.Functions.ILike(h.NameEn, pattern))
            .Select(h => h.HubId).Take(100).ToListAsync(ct);
        var categories = await db.CargoCategories.AsNoTracking()
            .Where(c => EF.Functions.ILike(c.NameAr, pattern) || EF.Functions.ILike(c.NameEn, pattern) || EF.Functions.ILike(c.Code, pattern))
            .Select(c => c.CargoCategoryId).Take(100).ToListAsync(ct);
        var itemTypes = await db.CargoItemTypes.AsNoTracking()
            .Where(i => EF.Functions.ILike(i.NameAr, pattern) || EF.Functions.ILike(i.NameEn, pattern) || EF.Functions.ILike(i.Code, pattern))
            .Select(i => i.CargoItemTypeId).Take(100).ToListAsync(ct);

        return new CatalogSearchMatchIds(regions, cities, hubs, categories, itemTypes);
    }
}
