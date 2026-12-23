using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Sync;

/// <summary>Public read-only delta synchronization service for ShipperApp &amp; DriverApp cargo catalogs.</summary>
internal sealed class PublicCargoCatalogSyncService(IAdministrationDbContext db)
{
    public async Task<Result<PublicCargoCatalogSyncResponse>> SyncAsync(
        long clientCargoVersion,
        long clientUnitsVersion,
        long clientPackagingVersion,
        long clientDocumentsVersion,
        CancellationToken ct)
    {
        var map = await db.CatalogVersions
            .AsNoTracking()
            .Where(v => v.CatalogKey == CargoCatalogSupport.CargoKey
                     || v.CatalogKey == CargoCatalogSupport.UnitsKey
                     || v.CatalogKey == CargoCatalogSupport.PackagingKey
                     || v.CatalogKey == CargoCatalogSupport.DocumentsKey)
            .ToDictionaryAsync(v => v.CatalogKey, v => v.CurrentVersion, ct);

        var versions = new CargoCatalogVersionsDto(
            CargoCategories: map.GetValueOrDefault(CargoCatalogSupport.CargoKey, 1),
            MeasurementUnits: map.GetValueOrDefault(CargoCatalogSupport.UnitsKey, 1),
            PackagingUnits: map.GetValueOrDefault(CargoCatalogSupport.PackagingKey, 1),
            DocumentTypes: map.GetValueOrDefault(CargoCatalogSupport.DocumentsKey, 1));

        var fullSyncRequired = clientCargoVersion == 0
                            || clientUnitsVersion == 0
                            || clientPackagingVersion == 0
                            || clientDocumentsVersion == 0;

        IReadOnlyList<CargoCategoryDto>? cargo = null;
        if (clientCargoVersion < versions.CargoCategories)
        {
            cargo = await db.CargoCategories
                .AsNoTracking()
                .Where(c => c.IsActive)
                .OrderBy(c => c.SortOrder)
                .Select(c => CargoCategoriesService.ToDto(c))
                .ToListAsync(ct);
        }

        IReadOnlyList<MeasurementUnitDto>? units = null;
        if (clientUnitsVersion < versions.MeasurementUnits)
        {
            units = await db.MeasurementUnits
                .AsNoTracking()
                .Where(u => u.IsActive)
                .OrderBy(u => u.SortOrder)
                .Select(u => MeasurementUnitsService.ToDto(u))
                .ToListAsync(ct);
        }

        IReadOnlyList<PackagingUnitDto>? packaging = null;
        if (clientPackagingVersion < versions.PackagingUnits)
        {
            packaging = await db.PackagingUnits
                .AsNoTracking()
                .Where(p => p.IsActive)
                .OrderBy(p => p.SortOrder)
                .Select(p => PackagingUnitsService.ToDto(p))
                .ToListAsync(ct);
        }

        IReadOnlyList<DocumentTypeDto>? docs = null;
        if (clientDocumentsVersion < versions.DocumentTypes)
        {
            docs = await db.DocumentTypes
                .AsNoTracking()
                .Where(d => d.IsActive)
                .OrderBy(d => d.SortOrder)
                .Select(d => DocumentTypesService.ToDto(d))
                .ToListAsync(ct);
        }

        return Result<PublicCargoCatalogSyncResponse>.Success(
            new PublicCargoCatalogSyncResponse(versions, fullSyncRequired, cargo, units, packaging, docs));
    }
}
