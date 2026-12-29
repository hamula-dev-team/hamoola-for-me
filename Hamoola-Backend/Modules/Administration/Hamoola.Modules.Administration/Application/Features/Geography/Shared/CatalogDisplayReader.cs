using Hamoola.BuildingBlocks.Geography;
using Hamoola.Modules.Administration.Application.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Shared;

/// <summary>Implements <see cref="ICatalogDisplayReader"/> for Admin operations label resolution.</summary>
internal sealed class CatalogDisplayReader(IAdministrationDbContext db) : ICatalogDisplayReader
{
    public async Task<PublicCatalogLabels> GetPublicLabelsAsync(
        CatalogDisplayLookupRequest request,
        CancellationToken ct = default)
    {
        var regions = await db.Regions.AsNoTracking()
            .Where(r => request.RegionIds.Contains(r.RegionId) && r.IsActive && r.VerificationStatus == "Verified")
            .Select(r => new { r.RegionId, r.NameAr, r.NameEn })
            .ToDictionaryAsync(r => r.RegionId, r => new CatalogDisplayName(r.NameAr, r.NameEn), ct);
        var cities = await db.Cities.AsNoTracking()
            .Where(c => request.CityIds.Contains(c.CityId) && c.IsActive && !c.IsOtherOption && c.VerificationStatus == "Verified")
            .Select(c => new { c.CityId, c.NameAr, c.NameEn })
            .ToDictionaryAsync(c => c.CityId, c => new CatalogDisplayName(c.NameAr, c.NameEn), ct);
        var hubs = await db.LogisticsHubs.AsNoTracking()
            .Where(h => request.LogisticsHubIds.Contains(h.HubId) && h.IsActive && h.VerificationStatus == "Verified")
            .Select(h => new { h.HubId, h.NameAr, h.NameEn })
            .ToDictionaryAsync(h => h.HubId, h => new CatalogDisplayName(h.NameAr, h.NameEn), ct);
        var accessPointIds = request.LogisticsHubAccessPointIds ?? [];
        var accessPoints = accessPointIds.Count == 0
            ? new Dictionary<Guid, CatalogDisplayName>()
            : await db.LogisticsHubAccessPoints.AsNoTracking()
                .Where(ap => accessPointIds.Contains(ap.AccessPointId) && ap.IsActive && ap.VerificationStatus == "Verified")
                .Select(ap => new { ap.AccessPointId, ap.NameAr, ap.NameEn })
                .ToDictionaryAsync(ap => ap.AccessPointId, ap => new CatalogDisplayName(ap.NameAr, ap.NameEn), ct);
        var cargoRows = await db.CargoCategories.AsNoTracking()
            .Where(c => request.CargoCategoryIds.Contains(c.CargoCategoryId) && c.IsActive)
            .Select(c => new { c.CargoCategoryId, c.NameAr, c.NameEn, c.IsRestrictedOrHazardous })
            .ToListAsync(ct);
        var cargo = cargoRows.ToDictionary(c => c.CargoCategoryId, c => new CatalogDisplayName(c.NameAr, c.NameEn));
        var restrictedCargoIds = cargoRows
            .Where(c => c.IsRestrictedOrHazardous)
            .Select(c => c.CargoCategoryId)
            .ToHashSet();
        var trucks = await db.TruckTypes.AsNoTracking()
            .Where(t => request.TruckTypeIds.Contains(t.TruckTypeId) && t.IsActive)
            .Select(t => new { t.TruckTypeId, t.NameAr, t.NameEn })
            .ToDictionaryAsync(t => t.TruckTypeId, t => new CatalogDisplayName(t.NameAr, t.NameEn), ct);
        var bodies = request.BodyTypeIds.Count == 0
            ? new Dictionary<Guid, CatalogDisplayName>()
            : await db.BodyTypes.AsNoTracking()
                .Where(b => request.BodyTypeIds.Contains(b.BodyTypeId) && b.IsActive)
                .Select(b => new { b.BodyTypeId, b.NameAr, b.NameEn })
                .ToDictionaryAsync(b => b.BodyTypeId, b => new CatalogDisplayName(b.NameAr, b.NameEn), ct);
        var trailers = request.TrailerTypeIds.Count == 0
            ? new Dictionary<Guid, CatalogDisplayName>()
            : await db.TrailerTypes.AsNoTracking()
                .Where(tr => request.TrailerTypeIds.Contains(tr.TrailerTypeId) && tr.IsActive)
                .Select(tr => new { tr.TrailerTypeId, tr.NameAr, tr.NameEn })
                .ToDictionaryAsync(tr => tr.TrailerTypeId, tr => new CatalogDisplayName(tr.NameAr, tr.NameEn), ct);
        var handlingIds = request.HandlingRequirementIds ?? [];
        var handling = handlingIds.Count == 0
            ? new Dictionary<Guid, CatalogDisplayName>()
            : await db.HandlingRequirements.AsNoTracking()
                .Where(h => handlingIds.Contains(h.RequirementId) && h.IsActive)
                .Select(h => new { h.RequirementId, h.NameAr, h.NameEn })
                .ToDictionaryAsync(h => h.RequirementId, h => new CatalogDisplayName(h.NameAr, h.NameEn), ct);
        var cargoItemTypeIds = request.CargoItemTypeIds ?? [];
        var cargoItemRows = cargoItemTypeIds.Count == 0
            ? []
            : await db.CargoItemTypes.AsNoTracking()
                .Where(i => cargoItemTypeIds.Contains(i.CargoItemTypeId) && i.IsActive)
                .Select(i => new { i.CargoItemTypeId, i.NameAr, i.NameEn, i.IsRestrictedOrHazardous })
                .ToListAsync(ct);
        var cargoItemTypes = cargoItemRows.ToDictionary(i => i.CargoItemTypeId, i => new CatalogDisplayName(i.NameAr, i.NameEn));
        var restrictedCargoItemIds = cargoItemRows
            .Where(i => i.IsRestrictedOrHazardous)
            .Select(i => i.CargoItemTypeId)
            .ToHashSet();
        return new PublicCatalogLabels(
            regions, cities, hubs, cargo, trucks, accessPoints, bodies, trailers, handling, cargoItemTypes,
            restrictedCargoIds, restrictedCargoItemIds);
    }

    public async Task<CatalogDisplayLabelsDto> GetDisplayLabelsAsync(
        CatalogDisplayLookupRequest request,
        CancellationToken ct = default)
    {
        var regionsAr = request.RegionIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.Regions.AsNoTracking()
                .Where(r => request.RegionIds.Contains(r.RegionId))
                .ToDictionaryAsync(r => r.RegionId, r => r.NameAr, ct);

        var citiesAr = request.CityIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.Cities.AsNoTracking()
                .Where(c => request.CityIds.Contains(c.CityId))
                .ToDictionaryAsync(c => c.CityId, c => c.NameAr, ct);

        var hubsAr = request.LogisticsHubIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.LogisticsHubs.AsNoTracking()
                .Where(h => request.LogisticsHubIds.Contains(h.HubId))
                .ToDictionaryAsync(h => h.HubId, h => h.NameAr, ct);

        var cargoCategoriesAr = request.CargoCategoryIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.CargoCategories.AsNoTracking()
                .Where(c => request.CargoCategoryIds.Contains(c.CargoCategoryId))
                .ToDictionaryAsync(c => c.CargoCategoryId, c => c.NameAr, ct);

        var truckTypesAr = request.TruckTypeIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.TruckTypes.AsNoTracking()
                .Where(t => request.TruckTypeIds.Contains(t.TruckTypeId))
                .ToDictionaryAsync(t => t.TruckTypeId, t => t.NameAr, ct);

        var bodyTypesAr = request.BodyTypeIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.BodyTypes.AsNoTracking()
                .Where(b => request.BodyTypeIds.Contains(b.BodyTypeId))
                .ToDictionaryAsync(b => b.BodyTypeId, b => b.NameAr, ct);

        var trailerTypesAr = request.TrailerTypeIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.TrailerTypes.AsNoTracking()
                .Where(t => request.TrailerTypeIds.Contains(t.TrailerTypeId))
                .ToDictionaryAsync(t => t.TrailerTypeId, t => t.NameAr, ct);

        var documentTypesAr = request.DocumentTypeIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.DocumentTypes.AsNoTracking()
                .Where(d => request.DocumentTypeIds.Contains(d.DocumentTypeId))
                .ToDictionaryAsync(d => d.DocumentTypeId, d => d.NameAr, ct);

        var handlingIds = request.HandlingRequirementIds ?? [];
        var handlingRequirementsAr = handlingIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.HandlingRequirements.AsNoTracking()
                .Where(h => handlingIds.Contains(h.RequirementId))
                .ToDictionaryAsync(h => h.RequirementId, h => h.NameAr, ct);

        var cargoItemTypeIds = request.CargoItemTypeIds ?? [];
        var cargoItemTypesAr = cargoItemTypeIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.CargoItemTypes.AsNoTracking()
                .Where(i => cargoItemTypeIds.Contains(i.CargoItemTypeId))
                .ToDictionaryAsync(i => i.CargoItemTypeId, i => i.NameAr, ct);

        var packagingUnitIds = request.PackagingUnitIds ?? [];
        var packagingUnitsAr = packagingUnitIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.PackagingUnits.AsNoTracking()
                .Where(p => packagingUnitIds.Contains(p.PackagingUnitId))
                .ToDictionaryAsync(p => p.PackagingUnitId, p => p.NameAr, ct);

        var districtIds = request.DistrictIds ?? [];
        var districtsAr = districtIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.Districts.AsNoTracking()
                .Where(d => districtIds.Contains(d.DistrictId))
                .ToDictionaryAsync(d => d.DistrictId, d => d.NameAr, ct);

        return new CatalogDisplayLabelsDto(
            regionsAr,
            citiesAr,
            hubsAr,
            cargoCategoriesAr,
            truckTypesAr,
            bodyTypesAr,
            trailerTypesAr,
            documentTypesAr,
            handlingRequirementsAr,
            cargoItemTypesAr,
            packagingUnitsAr,
            districtsAr);
    }
}
