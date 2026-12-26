using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Vehicles.Contracts;
using Hamoola.Modules.Administration.Application.Features.Vehicles.Shared;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Vehicles.Sync;

/// <summary>Public read-only delta synchronization service for ShipperApp &amp; DriverApp vehicle catalogs.</summary>
internal sealed class PublicVehicleCatalogSyncService(IAdministrationDbContext db)
{
    public async Task<Result<PublicVehicleCatalogSyncResponse>> SyncAsync(
        long clientPresetsVersion,
        long clientTrucksVersion,
        long clientBodiesVersion,
        long clientTrailersVersion,
        long clientHandlingVersion,
        CancellationToken ct)
    {
        var map = await db.CatalogVersions
            .AsNoTracking()
            .Where(v => v.CatalogKey == VehicleCatalogSupport.PresetsKey
                     || v.CatalogKey == VehicleCatalogSupport.TrucksKey
                     || v.CatalogKey == VehicleCatalogSupport.BodiesKey
                     || v.CatalogKey == VehicleCatalogSupport.TrailersKey
                     || v.CatalogKey == VehicleCatalogSupport.HandlingKey)
            .ToDictionaryAsync(v => v.CatalogKey, v => v.CurrentVersion, ct);

        var versions = new VehicleVersionsDto(
            Presets: map.GetValueOrDefault(VehicleCatalogSupport.PresetsKey, 1),
            Trucks: map.GetValueOrDefault(VehicleCatalogSupport.TrucksKey, 1),
            Bodies: map.GetValueOrDefault(VehicleCatalogSupport.BodiesKey, 1),
            Trailers: map.GetValueOrDefault(VehicleCatalogSupport.TrailersKey, 1),
            Handling: map.GetValueOrDefault(VehicleCatalogSupport.HandlingKey, 1));

        var fullSyncRequired = clientPresetsVersion == 0
                            || clientTrucksVersion == 0
                            || clientBodiesVersion == 0
                            || clientTrailersVersion == 0
                            || clientHandlingVersion == 0;

        IReadOnlyList<VehiclePresetDto>? presets = null;
        if (clientPresetsVersion < versions.Presets)
        {
            var presetRows = await db.VehiclePresets
                .AsNoTracking()
                .Where(p => p.IsActive)
                .OrderBy(p => p.SortOrder)
                .ToListAsync(ct);

            var trucksMap = await db.TruckTypes.AsNoTracking().ToDictionaryAsync(x => x.TruckTypeId, ct);
            var bodiesMap = await db.BodyTypes.AsNoTracking().ToDictionaryAsync(x => x.BodyTypeId, ct);
            var trailersMap = await db.TrailerTypes.AsNoTracking().ToDictionaryAsync(x => x.TrailerTypeId, ct);

            presets = presetRows.Select(p => VehiclePresetsService.ToDto(p, trucksMap, bodiesMap, trailersMap)).ToList();
        }

        IReadOnlyList<TruckTypeDto>? trucks = null;
        if (clientTrucksVersion < versions.Trucks)
        {
            trucks = await db.TruckTypes
                .AsNoTracking()
                .Where(t => t.IsActive)
                .OrderBy(t => t.SortOrder)
                .Select(t => TruckTypesService.ToDto(t))
                .ToListAsync(ct);
        }

        IReadOnlyList<BodyTypeDto>? bodies = null;
        if (clientBodiesVersion < versions.Bodies)
        {
            bodies = await db.BodyTypes
                .AsNoTracking()
                .Where(b => b.IsActive)
                .OrderBy(b => b.SortOrder)
                .Select(b => BodyTypesService.ToDto(b))
                .ToListAsync(ct);
        }

        IReadOnlyList<TrailerTypeDto>? trailers = null;
        if (clientTrailersVersion < versions.Trailers)
        {
            trailers = await db.TrailerTypes
                .AsNoTracking()
                .Where(tr => tr.IsActive)
                .OrderBy(tr => tr.SortOrder)
                .Select(tr => TrailerTypesService.ToDto(tr))
                .ToListAsync(ct);
        }

        IReadOnlyList<HandlingRequirementDto>? handling = null;
        if (clientHandlingVersion < versions.Handling)
        {
            var reqRows = await db.HandlingRequirements
                .AsNoTracking()
                .Where(r => r.IsActive)
                .OrderBy(r => r.SortOrder)
                .ToListAsync(ct);
            var links = await db.HandlingRequirementBodyTypes.AsNoTracking().ToListAsync(ct);
            var trailerLinks = await db.HandlingRequirementTrailerTypes.AsNoTracking().ToListAsync(ct);
            var bodyMap = links
                .GroupBy(x => x.RequirementId)
                .ToDictionary(g => g.Key, g => g.ToList());
            var trailerMap = trailerLinks
                .GroupBy(x => x.RequirementId)
                .ToDictionary(g => g.Key, g => g.ToList());

            handling = reqRows
                .Select(r =>
                {
                    var bList = bodyMap.GetValueOrDefault(r.RequirementId, []);
                    var tList = trailerMap.GetValueOrDefault(r.RequirementId, []);
                    return HandlingRequirementsService.ToDto(
                        r,
                        bList.Select(x => x.BodyTypeId).ToList(),
                        tList.Select(x => x.TrailerTypeId).ToList(),
                        bList.Where(x => x.IsMandatoryDefault).Select(x => x.BodyTypeId).ToList(),
                        tList.Where(x => x.IsMandatoryDefault).Select(x => x.TrailerTypeId).ToList());
                })
                .ToList();
        }

        return Result<PublicVehicleCatalogSyncResponse>.Success(
            new PublicVehicleCatalogSyncResponse(versions, fullSyncRequired, presets, trucks, bodies, trailers, handling));
    }
}
