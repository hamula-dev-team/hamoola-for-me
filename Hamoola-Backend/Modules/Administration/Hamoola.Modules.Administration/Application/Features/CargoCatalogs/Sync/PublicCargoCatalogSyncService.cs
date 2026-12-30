using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Sync;

/// <summary>Public read-only delta synchronization service for Cargo Categories, Sub-Item Types, Units, Packaging &amp; Documents.</summary>
internal sealed class PublicCargoCatalogSyncService(
    IAdministrationDbContext db,
    CargoCatalogEligibilityService eligibility)
{
    public async Task<Result<PublicCargoCatalogSyncResponse>> SyncAsync(
        long clientCargoVersion,
        long clientUnitsVersion,
        long clientPackagingVersion,
        long clientDocumentsVersion,
        CancellationToken ct,
        long clientItemTypesVersion = 0)
    {
        var audience = await eligibility.ResolveAsync(ct);

        var map = await db.CatalogVersions
            .AsNoTracking()
            .Where(v => v.CatalogKey == CargoCatalogSupport.CargoKey
                     || v.CatalogKey == CargoCatalogSupport.ItemTypesKey
                     || v.CatalogKey == CargoCatalogSupport.UnitsKey
                     || v.CatalogKey == CargoCatalogSupport.PackagingKey
                     || v.CatalogKey == CargoCatalogSupport.DocumentsKey)
            .ToDictionaryAsync(v => v.CatalogKey, v => v.CurrentVersion, ct);

        var versions = new CargoCatalogVersionsDto(
            CargoCategories: map.GetValueOrDefault(CargoCatalogSupport.CargoKey, 1),
            MeasurementUnits: map.GetValueOrDefault(CargoCatalogSupport.UnitsKey, 1),
            PackagingUnits: map.GetValueOrDefault(CargoCatalogSupport.PackagingKey, 1),
            DocumentTypes: map.GetValueOrDefault(CargoCatalogSupport.DocumentsKey, 1),
            CargoItemTypes: map.GetValueOrDefault(CargoCatalogSupport.ItemTypesKey, 1));

        var fullSyncRequired = clientCargoVersion == 0
                            || clientUnitsVersion == 0
                            || clientPackagingVersion == 0
                            || clientDocumentsVersion == 0
                            || clientItemTypesVersion == 0;

        IReadOnlyList<CargoCategoryDto>? cargo = null;
        if (clientCargoVersion < versions.CargoCategories)
        {
            var cargoQuery = db.CargoCategories
                .AsNoTracking()
                .Where(c => c.IsActive);

            // Enforce authoritative audience visibility when a non-staff portal caller requests the catalog
            if (audience.IsAuthenticated && !audience.IsStaff)
            {
                if (audience.IsTransportPartner)
                {
                    cargoQuery = cargoQuery.Where(c => c.VisibleToTransportPartner);
                }
                else if (audience.CommercialShipperEligible)
                {
                    cargoQuery = cargoQuery.Where(c => c.VisibleToIndividualShipper || c.VisibleToCommercialShipper);
                }
                else
                {
                    cargoQuery = cargoQuery.Where(c => c.VisibleToIndividualShipper);
                }
            }

            cargo = await cargoQuery
                .OrderBy(c => c.SortOrder)
                .Select(c => CargoCategoriesService.ToDto(c))
                .ToListAsync(ct);
        }

        IReadOnlyList<CargoItemTypeDto>? itemTypes = null;
        if (clientItemTypesVersion < versions.CargoItemTypes)
        {
            // Parent category AND item type must BOTH be active & eligible for the caller
            var itemQuery = from i in db.CargoItemTypes.AsNoTracking()
                            join c in db.CargoCategories.AsNoTracking() on i.CargoCategoryId equals c.CargoCategoryId
                            where i.IsActive && c.IsActive
                            select new { Item = i, Category = c };

            if (audience.IsAuthenticated && !audience.IsStaff && !audience.IsTransportPartner)
            {
                if (audience.CommercialShipperEligible)
                {
                    itemQuery = itemQuery.Where(x =>
                        (x.Category.VisibleToIndividualShipper || x.Category.VisibleToCommercialShipper)
                        && (x.Item.VisibleToIndividualShipper || x.Item.VisibleToCommercialShipper));
                }
                else
                {
                    itemQuery = itemQuery.Where(x =>
                        x.Category.VisibleToIndividualShipper
                        && x.Item.VisibleToIndividualShipper);
                }
            }
            else if (audience.IsAuthenticated && audience.IsTransportPartner)
            {
                itemQuery = itemQuery.Where(x => x.Category.VisibleToTransportPartner);
            }

            var rawItems = await itemQuery
                .OrderBy(x => x.Category.SortOrder)
                .ThenBy(x => x.Item.SortOrder)
                .ThenBy(x => x.Item.NameAr)
                .Select(x => x.Item)
                .ToListAsync(ct);

            var itemIds = rawItems.Select(i => i.CargoItemTypeId).ToList();
            var aliasesByItem = itemIds.Count == 0
                ? new Dictionary<Guid, List<string>>()
                : await db.CargoItemAliases
                    .AsNoTracking()
                    .Where(a => a.RevertedAtUtc == null && itemIds.Contains(a.CargoItemTypeId))
                    .GroupBy(a => a.CargoItemTypeId)
                    .ToDictionaryAsync(
                        g => g.Key,
                        g => g.Select(a => a.AliasAr).ToList(),
                        ct);

            itemTypes = rawItems.Select(i =>
            {
                var dto = CargoItemTypesService.ToDto(i);
                return aliasesByItem.TryGetValue(i.CargoItemTypeId, out var aliases) && aliases.Count > 0
                    ? dto with { Aliases = aliases }
                    : dto;
            }).ToList();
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
        IReadOnlyList<DocumentRequirementRuleDto>? docRules = null;
        if (clientDocumentsVersion < versions.DocumentTypes)
        {
            var docRows = await db.DocumentTypes
                .AsNoTracking()
                .Where(d => d.IsActive)
                .OrderBy(d => d.SortOrder)
                .ToListAsync(ct);

            docs = docRows.Select(DocumentTypesService.ToDto).ToList();
            var docLookup = docRows.ToDictionary(d => d.DocumentTypeId);

            var ruleRows = await db.DocumentRequirementRules
                .AsNoTracking()
                .Where(r => r.IsActive)
                .OrderBy(r => r.SortOrder)
                .ToListAsync(ct);

            docRules = ruleRows
                .Where(r => docLookup.ContainsKey(r.DocumentTypeId))
                .Select(r => DocumentRequirementRulesService.ToDto(r, docLookup[r.DocumentTypeId], null, null))
                .ToList();
        }

        return Result<PublicCargoCatalogSyncResponse>.Success(
            new PublicCargoCatalogSyncResponse(versions, fullSyncRequired, cargo, units, packaging, docs, itemTypes, docRules));
    }
}
