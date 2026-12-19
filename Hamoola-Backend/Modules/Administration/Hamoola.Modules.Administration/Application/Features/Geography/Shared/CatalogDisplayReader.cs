using Hamoola.BuildingBlocks.Geography;
using Hamoola.Modules.Administration.Application.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Shared;

/// <summary>Implements <see cref="ICatalogDisplayReader"/> for Admin operations label resolution.</summary>
internal sealed class CatalogDisplayReader(IAdministrationDbContext db) : ICatalogDisplayReader
{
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

        return new CatalogDisplayLabelsDto(
            regionsAr,
            citiesAr,
            hubsAr,
            cargoCategoriesAr,
            truckTypesAr,
            bodyTypesAr,
            trailerTypesAr,
            documentTypesAr);
    }
}
