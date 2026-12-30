using System.Text.Json;
using Hamoola.BuildingBlocks.Geography;

namespace Hamoola.Modules.Marketplace.Application.Features.Loads.Search;

/// <summary>Internal read model. The stored payload must never be returned to a marketplace caller.</summary>
internal sealed record MarketplacePublicSource(
    Guid PublishingCycleId, Guid LoadId, string PublicLoadNumber, string PricingMode, string Audience,
    string LoadCurrency, decimal? FreightPriceAmount, decimal EstimatedTotalWeightKg, decimal? EstimatedTotalVolumeCbm,
    Guid CargoCategoryId, Guid? TruckTypeId, PublicStopReference Origin, PublicStopReference Destination,
    int StopCount, DateTimeOffset PickupWindowStartUtc, DateTimeOffset PickupWindowEndUtc,
    DateTimeOffset PublishedAtUtc, DateTimeOffset? BiddingDeadlineUtc, string? OwnBidStatus, string StoredPayload,
    Guid? OriginAccessPointId = null, Guid? DestinationAccessPointId = null,
    Guid? BodyTypeId = null, Guid? TrailerTypeId = null,
    decimal? RequiredTempMinC = null, decimal? RequiredTempMaxC = null,
    string? TempControlMode = null, bool RequiresSpecialPermit = false,
    int CycleVersion = 1, decimal? EstimatedDistanceKm = null, int? EstimatedDurationMinutes = null,
    string OriginAnchorSource = "None", string DestinationAnchorSource = "None",
    decimal? OriginPublicLatitude = null, decimal? OriginPublicLongitude = null,
    decimal? DestinationPublicLatitude = null, decimal? DestinationPublicLongitude = null);

internal sealed record PublicStopReference(int SequenceOrder, string LocationType, Guid? RegionId, Guid? CityId, Guid? HubId);
internal sealed record PublicHandlingReference(Guid RequirementId, bool IsMandatory);
internal sealed record PublicCargoItemReference(Guid CargoItemTypeId, string? HsCodePrefix, bool RequiresSpecialHandlingNotice);
internal sealed record PublicItemLineReference(
    int ItemOrder, Guid? CargoItemTypeId, string? HsCodePrefix, string? PackagingUnitCode,
    decimal? Quantity, decimal? TotalItemWeightKg, bool IsStackable, bool RequiresSpecialHandlingNotice);

/// <summary>Builds the pre-funding response from catalog references and explicit scalar fields only.</summary>
internal static class MarketplacePublicProjection
{
    private static readonly CatalogDisplayName ExactPinFallback =
        new("نقطة محددة على الخريطة", "Exact Map Pin");

    public static async Task<IReadOnlyList<MarketplaceLoadSummaryDto>> ProjectAsync(
        IReadOnlyList<MarketplacePublicSource> sources, ICatalogDisplayReader catalog, CancellationToken ct)
    {
        var routes = sources.Select(s => ReadRoute(s.StoredPayload) is { Count: > 0 } stops
            ? stops
            : new[] { s.Origin, s.Destination }).ToList();
        var handlingLists = sources.Select(s => ReadHandlingRefs(s.StoredPayload)).ToList();
        var itemTypeLists = sources.Select(s => ReadCargoItemRefs(s.StoredPayload)).ToList();
        var references = routes.SelectMany(r => r)
            .Concat(sources.SelectMany(s => new[] { s.Origin, s.Destination })).ToList();
        var accessPointIds = sources
            .SelectMany(s => new[] { s.OriginAccessPointId, s.DestinationAccessPointId })
            .Where(id => id.HasValue)
            .Select(id => id!.Value)
            .Distinct()
            .ToArray();
        var bodyIds = sources.Where(s => s.BodyTypeId.HasValue).Select(s => s.BodyTypeId!.Value).Distinct().ToArray();
        var trailerIds = sources.Where(s => s.TrailerTypeId.HasValue).Select(s => s.TrailerTypeId!.Value).Distinct().ToArray();
        var handlingIds = handlingLists.SelectMany(h => h).Select(h => h.RequirementId).Distinct().ToArray();
        var cargoItemTypeIds = itemTypeLists.SelectMany(it => it).Select(it => it.CargoItemTypeId).Distinct().ToArray();
        var labels = await catalog.GetPublicLabelsAsync(new CatalogDisplayLookupRequest(
            references.Where(r => r.RegionId.HasValue).Select(r => r.RegionId!.Value).Distinct().ToArray(),
            references.Where(r => r.CityId.HasValue).Select(r => r.CityId!.Value).Distinct().ToArray(),
            references.Where(r => r.HubId.HasValue).Select(r => r.HubId!.Value).Distinct().ToArray(),
            sources.Select(s => s.CargoCategoryId).Distinct().ToArray(),
            sources.Where(s => s.TruckTypeId.HasValue).Select(s => s.TruckTypeId!.Value).Distinct().ToArray(),
            bodyIds, trailerIds, [], accessPointIds, handlingIds, cargoItemTypeIds), ct);

        return sources.Select((s, i) =>
        {
            var originExactPinOnly = !s.Origin.HubId.HasValue && !s.Origin.CityId.HasValue && !s.Origin.RegionId.HasValue;
            var destExactPinOnly = !s.Destination.HubId.HasValue && !s.Destination.CityId.HasValue && !s.Destination.RegionId.HasValue;
            var origin = Resolve(s.Origin, labels);
            var destination = Resolve(s.Destination, labels);
            var originApKind = ReadAccessPointKind(s.StoredPayload, "origin");
            var destApKind = ReadAccessPointKind(s.StoredPayload, "destination");
            var originApLabel = labels.LogisticsHubAccessPoints is not null ? Find(labels.LogisticsHubAccessPoints, s.OriginAccessPointId) : null;
            var destApLabel = labels.LogisticsHubAccessPoints is not null ? Find(labels.LogisticsHubAccessPoints, s.DestinationAccessPointId) : null;
            var bodyLabel = labels.BodyTypes is not null ? Find(labels.BodyTypes, s.BodyTypeId) : null;
            var trailerLabel = labels.TrailerTypes is not null ? Find(labels.TrailerTypes, s.TrailerTypeId) : null;
            var handlingDtos = handlingLists[i]
                .Select(hr =>
                {
                    var name = labels.HandlingRequirements is not null ? Find(labels.HandlingRequirements, hr.RequirementId) : null;
                    return name is null ? null : new MarketplacePublicHandlingRequirementDto(hr.RequirementId, name.Ar, name.En, hr.IsMandatory);
                })
                .Where(x => x is not null)
                .Select(x => x!)
                .ToArray();
            var restrictedCatIds = labels.RestrictedOrHazardousCargoCategoryIds;
            var restrictedItemIds = labels.RestrictedOrHazardousCargoItemTypeIds;
            var isCategoryRestricted = restrictedCatIds is not null && restrictedCatIds.Contains(s.CargoCategoryId);
            var itemLines = ReadItemLineRefs(s.StoredPayload);
            var itemTypeIds = itemTypeLists[i].Select(x => x.CargoItemTypeId).Distinct().ToArray();
            var matchedRestrictedItemIds = restrictedItemIds is null
                ? []
                : itemTypeIds.Where(id => restrictedItemIds.Contains(id)).ToArray();
            var cargoPhotoCount = DisclosurePolicyEvaluator.CountCargoPhotos(s.StoredPayload);
            var disclosure = DisclosurePolicyEvaluator.Evaluate(
                s.LoadId,
                s.PublishingCycleId,
                s.CargoCategoryId,
                isCategoryRestricted,
                itemTypeIds,
                matchedRestrictedItemIds,
                s.RequiresSpecialPermit,
                handlingLists[i].Select(h => h.RequirementId).ToArray(),
                s.RequiredTempMinC,
                s.RequiredTempMaxC,
                cargoPhotoCount,
                s.PricingMode,
                hasAnyItemizedDeclaration: itemLines.Count > 0);
            var cargoItemDtos = itemTypeLists[i]
                .DistinctBy(x => x.CargoItemTypeId)
                .Select(it =>
                {
                    var name = labels.CargoItemTypes is not null ? Find(labels.CargoItemTypes, it.CargoItemTypeId) : null;
                    return name is null
                        ? null
                        : new MarketplacePublicCargoItemTypeDto(
                            it.CargoItemTypeId, name.Ar, name.En, it.HsCodePrefix, it.RequiresSpecialHandlingNotice,
                            IsRestrictedOrHazardous: restrictedItemIds is not null && restrictedItemIds.Contains(it.CargoItemTypeId));
                })
                .Where(x => x is not null)
                .Select(x => x!)
                .ToArray();
            var itemSummaries = itemLines
                .OrderBy(line => line.ItemOrder)
                .Select(line =>
                {
                    var name = labels.CargoItemTypes is not null ? Find(labels.CargoItemTypes, line.CargoItemTypeId) : null;
                    return new MarketplacePublicItemSummaryDto(
                        line.ItemOrder,
                        name?.Ar,
                        name?.En,
                        line.HsCodePrefix,
                        line.PackagingUnitCode,
                        line.Quantity,
                        line.TotalItemWeightKg,
                        line.IsStackable,
                        line.RequiresSpecialHandlingNotice,
                        IsRestrictedOrHazardous: line.CargoItemTypeId.HasValue
                            && restrictedItemIds is not null
                            && restrictedItemIds.Contains(line.CargoItemTypeId.Value));
                })
                .ToArray();
            var route = routes[i].OrderBy(r => r.SequenceOrder).Select(r =>
            {
                var name = Resolve(r, labels);
                return new MarketplacePublicStopDto(r.SequenceOrder, r.LocationType, name.Ar, name.En);
            }).ToArray();
            var originIsPrivateLocation = s.OriginAnchorSource is not ("VerifiedLogisticsHub" or "VerifiedCity");
            var destIsPrivateLocation = s.DestinationAnchorSource is not ("VerifiedLogisticsHub" or "VerifiedCity");
            var safePublicDistanceKm = !originIsPrivateLocation && !destIsPrivateLocation
                ? s.EstimatedDistanceKm
                : null;
            var safePublicDurationMinutes = !originIsPrivateLocation && !destIsPrivateLocation
                ? s.EstimatedDurationMinutes
                : null;
            return new MarketplaceLoadSummaryDto(
                s.PublishingCycleId, s.LoadId, s.PublicLoadNumber, s.PricingMode, s.Audience,
                s.LoadCurrency, s.FreightPriceAmount, s.EstimatedTotalWeightKg, s.EstimatedTotalVolumeCbm,
                Find(labels.CargoCategories, s.CargoCategoryId), Find(labels.TruckTypes, s.TruckTypeId),
                Known(labels.Regions, s.Origin.RegionId), Known(labels.Cities, s.Origin.CityId), Known(labels.LogisticsHubs, s.Origin.HubId),
                origin.Ar, origin.En,
                Known(labels.Regions, s.Destination.RegionId), Known(labels.Cities, s.Destination.CityId), Known(labels.LogisticsHubs, s.Destination.HubId),
                destination.Ar, destination.En, s.StopCount, s.PickupWindowStartUtc, s.PickupWindowEndUtc,
                s.PublishedAtUtc, s.BiddingDeadlineUtc, s.OwnBidStatus, route,
                OriginIsExactPinOnly: originExactPinOnly,
                DestinationIsExactPinOnly: destExactPinOnly,
                OriginAccessPointNameAr: originApLabel?.Ar,
                OriginAccessPointNameEn: originApLabel?.En,
                OriginAccessPointKind: originApLabel is not null ? originApKind : null,
                DestinationAccessPointNameAr: destApLabel?.Ar,
                DestinationAccessPointNameEn: destApLabel?.En,
                DestinationAccessPointKind: destApLabel is not null ? destApKind : null,
                BodyType: bodyLabel,
                TrailerType: trailerLabel,
                RequiredTempMinC: s.RequiredTempMinC,
                RequiredTempMaxC: s.RequiredTempMaxC,
                TempControlMode: s.TempControlMode,
                RequiresSpecialPermit: s.RequiresSpecialPermit,
                HandlingRequirements: handlingDtos,
                CargoItemTypes: cargoItemDtos,
                CycleVersion: s.CycleVersion,
                EstimatedDistanceKm: safePublicDistanceKm,
                EstimatedDurationMinutes: safePublicDurationMinutes,
                CargoPhotoCount: cargoPhotoCount,
                IsRestrictedOrHazardous: disclosure.IsRestrictedOrHazardous,
                RequiresDisclosureAcknowledgement: disclosure.RequiresDisclosureAcknowledgement,
                DisclosureSnapshotHash: disclosure.DisclosureSnapshotHash,
                InstantBookBlockedForReview: disclosure.InstantBookBlockedForReview,
                InstantBookBlockReasonCode: disclosure.InstantBookBlockReasonCode,
                ItemSummaries: itemSummaries,
                OriginIsPrivateLocation: originIsPrivateLocation,
                DestinationIsPrivateLocation: destIsPrivateLocation,
                OriginAnchorSource: originIsPrivateLocation ? "None" : s.OriginAnchorSource,
                DestinationAnchorSource: destIsPrivateLocation ? "None" : s.DestinationAnchorSource,
                OriginPublicAnchor: !originIsPrivateLocation && s.OriginPublicLatitude.HasValue && s.OriginPublicLongitude.HasValue
                    ? new MarketplacePublicAnchorDto(s.OriginPublicLatitude.Value, s.OriginPublicLongitude.Value, s.OriginAnchorSource)
                    : null,
                DestinationPublicAnchor: !destIsPrivateLocation && s.DestinationPublicLatitude.HasValue && s.DestinationPublicLongitude.HasValue
                    ? new MarketplacePublicAnchorDto(s.DestinationPublicLatitude.Value, s.DestinationPublicLongitude.Value, s.DestinationAnchorSource)
                    : null);
        }).ToArray();
    }

    private static CatalogDisplayName Resolve(PublicStopReference stop, PublicCatalogLabels labels) =>
        Find(labels.LogisticsHubs, stop.HubId) ?? Find(labels.Cities, stop.CityId)
        ?? Find(labels.Regions, stop.RegionId) ?? ExactPinFallback;

    private static string? ReadAccessPointKind(string payload, string side)
    {
        try
        {
            using var document = JsonDocument.Parse(payload);
            if (document.RootElement.ValueKind == JsonValueKind.Object
                && document.RootElement.TryGetProperty(side, out var stop)
                && stop.ValueKind == JsonValueKind.Object
                && stop.TryGetProperty("accessPointKind", out var kind)
                && kind.ValueKind == JsonValueKind.String)
            {
                return kind.GetString();
            }
            return null;
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static CatalogDisplayName? Find(IReadOnlyDictionary<Guid, CatalogDisplayName> labels, Guid? id) =>
        id.HasValue && labels.TryGetValue(id.Value, out var name) ? name : null;

    private static Guid? Known(IReadOnlyDictionary<Guid, CatalogDisplayName> labels, Guid? id) =>
        id.HasValue && labels.ContainsKey(id.Value) ? id : null;

    // Only identifiers and a fixed stop type are read. Names and all other payload fields are ignored.
    private static IReadOnlyList<PublicStopReference>? ReadRoute(string payload)
    {
        try
        {
            using var document = JsonDocument.Parse(payload);
            if (document.RootElement.ValueKind != JsonValueKind.Object
                || !document.RootElement.TryGetProperty("stops", out var stops) || stops.ValueKind != JsonValueKind.Array)
                return null;
            var result = new List<PublicStopReference>();
            foreach (var stop in stops.EnumerateArray())
            {
                if (stop.ValueKind != JsonValueKind.Object
                    || !stop.TryGetProperty("sequenceOrder", out var order) || order.ValueKind != JsonValueKind.Number || !order.TryGetInt32(out var sequence)
                    || !stop.TryGetProperty("locationType", out var type) || type.ValueKind != JsonValueKind.String
                    || type.GetString() is not ("Pickup" or "Dropoff"))
                    return null;
                result.Add(new PublicStopReference(sequence, type.GetString()!, ReadId(stop, "regionId"),
                    ReadId(stop, "cityId"), ReadId(stop, "logisticsHubId")));
            }
            return result;
        }
        catch (JsonException)
        {
            return null;
        }
    }

    // Only requirementId and isMandatory are read from payload; names always come from authoritative catalog.
    private static IReadOnlyList<PublicHandlingReference> ReadHandlingRefs(string payload)
    {
        try
        {
            using var document = JsonDocument.Parse(payload);
            if (document.RootElement.ValueKind != JsonValueKind.Object
                || !document.RootElement.TryGetProperty("handlingRequirements", out var arr)
                || arr.ValueKind != JsonValueKind.Array)
            {
                return [];
            }

            var result = new List<PublicHandlingReference>();
            foreach (var item in arr.EnumerateArray())
            {
                if (item.ValueKind != JsonValueKind.Object) continue;
                var reqId = ReadId(item, "requirementId");
                if (!reqId.HasValue) continue;
                var isMandatory = item.TryGetProperty("isMandatory", out var m) && m.ValueKind == JsonValueKind.True;
                result.Add(new PublicHandlingReference(reqId.Value, isMandatory));
            }
            return result;
        }
        catch (JsonException)
        {
            return [];
        }
    }

    // Only cargoItemTypeId, hsCodePrefix, and notice flag are read; labels always resolve from authoritative catalog.
    private static IReadOnlyList<PublicCargoItemReference> ReadCargoItemRefs(string payload)
    {
        try
        {
            using var document = JsonDocument.Parse(payload);
            if (document.RootElement.ValueKind != JsonValueKind.Object
                || !document.RootElement.TryGetProperty("items", out var arr)
                || arr.ValueKind != JsonValueKind.Array)
            {
                return [];
            }

            var result = new List<PublicCargoItemReference>();
            foreach (var item in arr.EnumerateArray())
            {
                if (item.ValueKind != JsonValueKind.Object) continue;
                var itemTypeId = ReadId(item, "cargoItemTypeId");
                if (!itemTypeId.HasValue) continue;
                string? hsCode = null;
                if (item.TryGetProperty("hsCodePrefix", out var hs) && hs.ValueKind == JsonValueKind.String)
                {
                    hsCode = hs.GetString();
                }
                var notice = item.TryGetProperty("requiresSpecialHandlingNotice", out var n) && n.ValueKind == JsonValueKind.True;
                result.Add(new PublicCargoItemReference(itemTypeId.Value, hsCode, notice));
            }
            return result;
        }
        catch (JsonException)
        {
            return [];
        }
    }

    // Safe non-PII item summaries: free-text ItemDescription is deliberately withheld prior to award.
    private static IReadOnlyList<PublicItemLineReference> ReadItemLineRefs(string payload)
    {
        try
        {
            using var document = JsonDocument.Parse(payload);
            if (document.RootElement.ValueKind != JsonValueKind.Object
                || !document.RootElement.TryGetProperty("items", out var arr)
                || arr.ValueKind != JsonValueKind.Array)
            {
                return [];
            }

            var result = new List<PublicItemLineReference>();
            foreach (var item in arr.EnumerateArray())
            {
                if (item.ValueKind != JsonValueKind.Object) continue;
                var order = item.TryGetProperty("itemOrder", out var ord) && ord.ValueKind == JsonValueKind.Number && ord.TryGetInt32(out var ordVal)
                    ? ordVal
                    : result.Count + 1;
                var itemTypeId = ReadId(item, "cargoItemTypeId");
                string? hsCode = item.TryGetProperty("hsCodePrefix", out var hs) && hs.ValueKind == JsonValueKind.String ? hs.GetString() : null;
                string? pkgCode = item.TryGetProperty("packagingUnitCode", out var pkg) && pkg.ValueKind == JsonValueKind.String ? pkg.GetString() : null;
                decimal? qty = item.TryGetProperty("quantity", out var q) && q.ValueKind == JsonValueKind.Number && q.TryGetDecimal(out var qv) ? qv : null;
                decimal? totalWeight = item.TryGetProperty("totalItemWeightKg", out var tw) && tw.ValueKind == JsonValueKind.Number && tw.TryGetDecimal(out var twv) ? twv : null;
                var stackable = !item.TryGetProperty("isStackable", out var st) || st.ValueKind != JsonValueKind.False;
                var notice = item.TryGetProperty("requiresSpecialHandlingNotice", out var n) && n.ValueKind == JsonValueKind.True;
                result.Add(new PublicItemLineReference(order, itemTypeId, hsCode, pkgCode, qty, totalWeight, stackable, notice));
            }
            return result;
        }
        catch (JsonException)
        {
            return [];
        }
    }

    private static Guid? ReadId(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String
        && value.TryGetGuid(out var id) ? id : null;
}
