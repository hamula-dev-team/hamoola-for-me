using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.TransportRequests.Domain.Loads;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;

/// <summary>
/// Validates, normalizes, and aggregates <see cref="LoadItem"/> cargo lines against
/// <c>administration.packaging_units</c>, <see cref="LoadLocation"/> ownership, and governance limits.
/// </summary>
internal sealed class LoadItemsProcessor(IGeographyReferenceReader geoReader)
{
    public async Task<Result<List<LoadItem>>> BuildValidatedItemsAsync(
        Guid loadId,
        IReadOnlyList<UpsertLoadItemRequest> requests,
        IReadOnlyList<LoadLocation> currentStops,
        int maxItemsPerLoad,
        CancellationToken ct,
        Guid? primaryCargoCategoryId = null,
        bool commercialEligible = false)
    {
        if (requests.Count > maxItemsPerLoad)
        {
            return Result<List<LoadItem>>.Failure(
                new DomainError("TransportRequests.Loads.MaxItemsExceeded", ErrorKind.Unprocessable));
        }

        var stopTypesById = currentStops.ToDictionary(s => s.LoadLocationId, s => s.LocationType);
        var seenOrders = new HashSet<int>();
        var pkgCache = new Dictionary<Guid, CatalogPackagingUnitSummary?>();
        var entities = new List<LoadItem>(requests.Count);

        foreach (var req in requests.OrderBy(r => r.ItemOrder))
        {
            if (req.ItemOrder < 1 || !seenOrders.Add(req.ItemOrder))
            {
                return Result<List<LoadItem>>.Failure(
                    new DomainError("TransportRequests.Loads.InvalidItemOrder", ErrorKind.Validation));
            }

            if (req.Quantity is <= 0 || req.UnitWeightKg is <= 0 || req.UnitVolumeCbm is <= 0)
            {
                return Result<List<LoadItem>>.Failure(
                    new DomainError("TransportRequests.Loads.InvalidItemValues", ErrorKind.Validation));
            }

            var dimsProvided = new[] { req.LengthCm, req.WidthCm, req.HeightCm }.Count(v => v.HasValue);
            if (dimsProvided is > 0 and < 3
                || (dimsProvided == 3 && (req.LengthCm <= 0 || req.WidthCm <= 0 || req.HeightCm <= 0)))
            {
                return Result<List<LoadItem>>.Failure(
                    new DomainError("TransportRequests.Loads.InvalidItemDimensions", ErrorKind.Validation));
            }

            if (req.PickupLocationId.HasValue && req.DropoffLocationId.HasValue
                && req.PickupLocationId.Value == req.DropoffLocationId.Value)
            {
                return Result<List<LoadItem>>.Failure(
                    new DomainError("TransportRequests.Loads.InvalidItemLocations", ErrorKind.Validation));
            }

            if (req.PickupLocationId.HasValue
                && (!stopTypesById.TryGetValue(req.PickupLocationId.Value, out var pType) || pType != "Pickup"))
            {
                return Result<List<LoadItem>>.Failure(
                    new DomainError("TransportRequests.Loads.InvalidItemLocations", ErrorKind.Validation));
            }

            if (req.DropoffLocationId.HasValue
                && (!stopTypesById.TryGetValue(req.DropoffLocationId.Value, out var dType) || dType != "Dropoff"))
            {
                return Result<List<LoadItem>>.Failure(
                    new DomainError("TransportRequests.Loads.InvalidItemLocations", ErrorKind.Validation));
            }

            string? customPkgName = null;
            if (req.PackagingUnitId.HasValue)
            {
                if (!pkgCache.TryGetValue(req.PackagingUnitId.Value, out var pkg))
                {
                    pkg = await geoReader.GetActivePackagingUnitAsync(req.PackagingUnitId.Value, ct);
                    pkgCache[req.PackagingUnitId.Value] = pkg;
                }

                if (pkg is null)
                {
                    return Result<List<LoadItem>>.Failure(
                        new DomainError("TransportRequests.Loads.PackagingUnitNotActive", ErrorKind.Unprocessable));
                }

                if (pkg.RequiresCustomDescription)
                {
                    if (string.IsNullOrWhiteSpace(req.CustomPackagingUnitName))
                    {
                        return Result<List<LoadItem>>.Failure(
                            new DomainError("TransportRequests.Loads.CustomPackagingNameRequired", ErrorKind.Validation));
                    }
                    customPkgName = req.CustomPackagingUnitName.Trim();
                }
            }

            if (req.CargoItemTypeId.HasValue)
            {
                if (!primaryCargoCategoryId.HasValue)
                {
                    return Result<List<LoadItem>>.Failure(
                        new DomainError("TransportRequests.Loads.CargoCategoryRequiredForItemType", ErrorKind.Validation));
                }

                var eligibleItem = await geoReader.IsActiveCargoItemTypeForCategoryAsync(
                    req.CargoItemTypeId.Value,
                    primaryCargoCategoryId.Value,
                    commercialEligible,
                    ct);
                if (!eligibleItem)
                {
                    return Result<List<LoadItem>>.Failure(
                        new DomainError("TransportRequests.Loads.CargoItemTypeInvalidOrIneligible", ErrorKind.Unprocessable));
                }
            }

            entities.Add(LoadItem.Create(
                loadId: loadId,
                itemOrder: req.ItemOrder,
                pickupLocationId: req.PickupLocationId,
                dropoffLocationId: req.DropoffLocationId,
                itemDescription: req.ItemDescription,
                quantity: req.Quantity,
                packagingUnitId: req.PackagingUnitId,
                customPackagingUnitName: customPkgName,
                unitWeightKg: req.UnitWeightKg,
                lengthCm: req.LengthCm,
                widthCm: req.WidthCm,
                heightCm: req.HeightCm,
                unitVolumeCbm: req.UnitVolumeCbm,
                isStackable: req.IsStackable,
                notes: req.Notes,
                cargoItemTypeId: req.CargoItemTypeId));
        }

        return Result<List<LoadItem>>.Success(entities);
    }

    public static (decimal? TotalWeightKg, decimal? TotalVolumeCbm) ComputeAggregates(IReadOnlyList<LoadItem> items)
    {
        decimal? totalWeight = items.Any(i => i.TotalItemWeightKg is > 0)
            ? decimal.Round(items.Sum(i => i.TotalItemWeightKg ?? 0m), 2, MidpointRounding.AwayFromZero)
            : null;

        var volSum = items
            .Where(i => i.UnitVolumeCbm is > 0)
            .Sum(i => i.UnitVolumeCbm!.Value * (i.Quantity ?? 1m));
        decimal? totalVolume = volSum > 0
            ? decimal.Round(volSum, 3, MidpointRounding.AwayFromZero)
            : null;

        return (totalWeight, totalVolume);
    }

    public static bool AreItemsReadyForPublish(string? weightInputMode, IReadOnlyList<LoadItem> items)
    {
        if (items.Count == 0)
        {
            return false;
        }

        var requiresItemWeights = string.Equals(weightInputMode, "ItemizedWeightRequired", StringComparison.Ordinal);
        return items.All(i =>
            !string.IsNullOrWhiteSpace(i.ItemDescription)
            && i.Quantity is > 0
            && i.PackagingUnitId.HasValue
            && (!requiresItemWeights || (i.UnitWeightKg is > 0 && i.TotalItemWeightKg is > 0)));
    }

    public async Task<Result<IReadOnlyList<PublishedItemSnapshot>>> ValidateAndSnapshotForPublishAsync(
        Load load,
        IReadOnlyList<LoadItem> items,
        CancellationToken ct)
    {
        if (items.Count == 0)
        {
            return Result<IReadOnlyList<PublishedItemSnapshot>>.Failure(
                new DomainError("TransportRequests.Loads.ItemsRequiredForPublish", ErrorKind.Unprocessable));
        }

        var requiresItemWeights = string.Equals(load.WeightInputMode, "ItemizedWeightRequired", StringComparison.Ordinal);
        var pkgCache = new Dictionary<Guid, CatalogPackagingUnitSummary?>();
        var snapshots = new List<PublishedItemSnapshot>(items.Count);

        foreach (var item in items.OrderBy(i => i.ItemOrder))
        {
            if (string.IsNullOrWhiteSpace(item.ItemDescription)
                || item.Quantity is null or <= 0
                || !item.PackagingUnitId.HasValue)
            {
                return Result<IReadOnlyList<PublishedItemSnapshot>>.Failure(
                    new DomainError("TransportRequests.Loads.ItemsIncompleteForPublish", ErrorKind.Unprocessable));
            }

            if (requiresItemWeights && (item.UnitWeightKg is null or <= 0 || item.TotalItemWeightKg is null or <= 0))
            {
                return Result<IReadOnlyList<PublishedItemSnapshot>>.Failure(
                    new DomainError("TransportRequests.Loads.ItemWeightsRequiredForPublish", ErrorKind.Unprocessable));
            }

            if (!pkgCache.TryGetValue(item.PackagingUnitId.Value, out var pkg))
            {
                pkg = await geoReader.GetActivePackagingUnitAsync(item.PackagingUnitId.Value, ct);
                pkgCache[item.PackagingUnitId.Value] = pkg;
            }

            if (pkg is null)
            {
                return Result<IReadOnlyList<PublishedItemSnapshot>>.Failure(
                    new DomainError("TransportRequests.Loads.PackagingUnitNotActive", ErrorKind.Unprocessable));
            }

            if (pkg.RequiresCustomDescription && string.IsNullOrWhiteSpace(item.CustomPackagingUnitName))
            {
                return Result<IReadOnlyList<PublishedItemSnapshot>>.Failure(
                    new DomainError("TransportRequests.Loads.CustomPackagingNameRequired", ErrorKind.Unprocessable));
            }

            CatalogCargoItemTypeSummary? itemType = null;
            if (item.CargoItemTypeId.HasValue)
            {
                itemType = await geoReader.GetActiveCargoItemTypeAsync(item.CargoItemTypeId.Value, ct);
                if (itemType is null || (load.PrimaryCargoCategoryId.HasValue && itemType.CargoCategoryId != load.PrimaryCargoCategoryId.Value))
                {
                    return Result<IReadOnlyList<PublishedItemSnapshot>>.Failure(
                        new DomainError("TransportRequests.Loads.CargoItemTypeInvalidOrIneligible", ErrorKind.Unprocessable));
                }
            }

            snapshots.Add(new PublishedItemSnapshot(
                item.ItemOrder,
                item.ItemDescription,
                item.Quantity,
                pkg.Code,
                item.CustomPackagingUnitName,
                item.UnitWeightKg,
                item.TotalItemWeightKg,
                item.UnitVolumeCbm,
                item.IsStackable,
                CargoItemTypeId: itemType?.CargoItemTypeId,
                CargoItemTypeCode: itemType?.Code,
                CargoItemTypeNameAr: itemType?.NameAr,
                CargoItemTypeNameEn: itemType?.NameEn,
                HsCodePrefix: itemType?.HsCodePrefix,
                RequiresSpecialHandlingNotice: itemType?.RequiresSpecialHandlingNotice ?? false));
        }

        return Result<IReadOnlyList<PublishedItemSnapshot>>.Success(snapshots);
    }

    public static LoadItemDto ToDto(LoadItem item) => new(
        item.LoadItemId,
        item.ItemOrder,
        item.PickupLocationId,
        item.DropoffLocationId,
        item.ItemDescription,
        item.Quantity,
        item.PackagingUnitId,
        item.CustomPackagingUnitName,
        item.UnitWeightKg,
        item.TotalItemWeightKg,
        item.LengthCm,
        item.WidthCm,
        item.HeightCm,
        item.UnitVolumeCbm,
        item.IsStackable,
        item.Notes,
        item.CargoItemTypeId);
}
