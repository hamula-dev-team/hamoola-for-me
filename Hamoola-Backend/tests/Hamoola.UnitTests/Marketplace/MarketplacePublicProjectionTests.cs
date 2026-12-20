using System.Text.Json;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class MarketplacePublicProjectionTests
{
    private static readonly Guid Region = Guid.Parse("10000000-0000-0000-0000-000000000001");
    private static readonly Guid City = Guid.Parse("20000000-0000-0000-0000-000000000001");
    private static readonly Guid Hub = Guid.Parse("30000000-0000-0000-0000-000000000001");
    private static readonly Guid Cargo = Guid.Parse("40000000-0000-0000-0000-000000000001");
    private static readonly Guid Truck = Guid.Parse("50000000-0000-0000-0000-000000000001");

    private sealed class Catalog(bool includeHub = true) : ICatalogDisplayReader
    {
        public Task<CatalogDisplayLabelsDto> GetDisplayLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<PublicCatalogLabels> GetPublicLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => Task.FromResult(new PublicCatalogLabels(
                new Dictionary<Guid, CatalogDisplayName> { [Region] = new("Region AR", "Region EN") },
                new Dictionary<Guid, CatalogDisplayName> { [City] = new("City AR", "City EN") },
                includeHub ? new Dictionary<Guid, CatalogDisplayName> { [Hub] = new("Hub AR", "Hub EN") } : new(),
                new Dictionary<Guid, CatalogDisplayName> { [Cargo] = new("Cargo AR", "Cargo EN") },
                new Dictionary<Guid, CatalogDisplayName> { [Truck] = new("Truck AR", "Truck EN") }));
    }

    private static MarketplacePublicSource Source(string payload) => new(
        Guid.NewGuid(), Guid.NewGuid(), "HML-1", "OpenBidding", "AllProviders", "YER", 1200m, 5000m, 20m,
        Cargo, Truck, new PublicStopReference(1, "Pickup", Region, City, Hub),
        new PublicStopReference(2, "Dropoff", Region, City, null), 2,
        DateTimeOffset.UnixEpoch,
        DateTimeOffset.UnixEpoch.AddHours(1),
        DateTimeOffset.UnixEpoch,
        DateTimeOffset.UnixEpoch.AddDays(1),
        "Pending",
        payload);

    [Fact]
    public async Task ProjectAsync_UsesCatalogInsteadOfStoredTextAndCoordinates()
    {
        var payload = $$"""
            {"origin":{"latitude":15.123456,"longitude":44.123456,"publicDisplayNameAr":"SECRET ADDRESS"},
             "stops":[{"sequenceOrder":1,"locationType":"Pickup","regionId":"{{Region}}","cityId":"{{City}}",
             "logisticsHubId":"{{Hub}}","customCityName":"SECRET PHONE","addressLine":"SECRET ADDRESS"}],
             "items":[{"itemDescription":"SECRET CONTACT"}],"contactPhone":"SECRET PHONE"}
            """;
        var source = Source(payload);
        var item = Assert.Single(await MarketplacePublicProjection.ProjectAsync([source], new Catalog(), CancellationToken.None));
        var json = JsonSerializer.Serialize(item, new JsonSerializerOptions(JsonSerializerDefaults.Web));
        Assert.Equal("Hub EN", item.OriginDisplayEn);
        Assert.Equal("City EN", item.DestinationDisplayEn);
        Assert.Equal("Cargo EN", item.CargoCategory?.En);
        Assert.Equal("Truck EN", item.TruckType?.En);
        Assert.Equal(20m, item.EstimatedTotalVolumeCbm);
        Assert.Equal(DateTimeOffset.UnixEpoch.AddDays(1), item.BiddingDeadlineUtc);
        Assert.Equal("Pending", item.OwnBidStatus);
        Assert.DoesNotContain("SECRET", json, StringComparison.Ordinal);
        foreach (var key in new[] { "latitude", "longitude", "snapshotPayload", "addressLine", "contactPhone", "itemDescription", "customCityName" })
            Assert.DoesNotContain(key, json, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(payload, source.StoredPayload);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("{broken")]
    [InlineData("{\"stops\":[{\"sequenceOrder\":\"bad\"}]}")]
    public async Task ProjectAsync_MissingOrInvalidRoute_UsesOnlyCatalogFallback(string payload)
    {
        var item = Assert.Single(await MarketplacePublicProjection.ProjectAsync([Source(payload)], new Catalog(false), CancellationToken.None));
        Assert.Equal("City EN", item.OriginDisplayEn);
        Assert.Null(item.OriginLogisticsHubId);
        Assert.Equal(2, item.RouteStops.Count);
        Assert.All(item.RouteStops, stop => Assert.Equal("City EN", stop.DisplayEn));
    }
}
