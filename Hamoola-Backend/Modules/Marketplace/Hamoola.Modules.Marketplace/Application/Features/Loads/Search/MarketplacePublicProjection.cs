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
    Guid? OriginAccessPointId = null, Guid? DestinationAccessPointId = null);

internal sealed record PublicStopReference(int SequenceOrder, string LocationType, Guid? RegionId, Guid? CityId, Guid? HubId);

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
        var references = routes.SelectMany(r => r)
            .Concat(sources.SelectMany(s => new[] { s.Origin, s.Destination })).ToList();
        var accessPointIds = sources
            .SelectMany(s => new[] { s.OriginAccessPointId, s.DestinationAccessPointId })
            .Where(id => id.HasValue)
            .Select(id => id!.Value)
            .Distinct()
            .ToArray();
        var labels = await catalog.GetPublicLabelsAsync(new CatalogDisplayLookupRequest(
            references.Where(r => r.RegionId.HasValue).Select(r => r.RegionId!.Value).Distinct().ToArray(),
            references.Where(r => r.CityId.HasValue).Select(r => r.CityId!.Value).Distinct().ToArray(),
            references.Where(r => r.HubId.HasValue).Select(r => r.HubId!.Value).Distinct().ToArray(),
            sources.Select(s => s.CargoCategoryId).Distinct().ToArray(),
            sources.Where(s => s.TruckTypeId.HasValue).Select(s => s.TruckTypeId!.Value).Distinct().ToArray(),
            [], [], [], accessPointIds), ct);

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
            var route = routes[i].OrderBy(r => r.SequenceOrder).Select(r =>
            {
                var name = Resolve(r, labels);
                return new MarketplacePublicStopDto(r.SequenceOrder, r.LocationType, name.Ar, name.En);
            }).ToArray();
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
                DestinationAccessPointKind: destApLabel is not null ? destApKind : null);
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

    private static Guid? ReadId(JsonElement element, string property) =>
        element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String
        && value.TryGetGuid(out var id) ? id : null;
}
