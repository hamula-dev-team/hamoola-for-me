using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class MarketplaceMapFirstAndRevealTests
{
    private static readonly DateTimeOffset FixedNowUtc = new(2026, 12, 30, 10, 0, 0, TimeSpan.Zero);
    private static readonly Guid RegionId = Guid.Parse("10000000-0000-0000-0000-0000000000bb");
    private static readonly Guid CityId = Guid.Parse("20000000-0000-0000-0000-0000000000bb");
    private static readonly Guid HubId = Guid.Parse("30000000-0000-0000-0000-0000000000bb");
    private static readonly Guid CargoId = Guid.Parse("40000000-0000-0000-0000-0000000000bb");
    private static readonly Guid TruckId = Guid.Parse("50000000-0000-0000-0000-0000000000bb");

    private sealed class StubTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private sealed class StubActor(Guid userId, Guid accountId, string role) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => accountId;
        public string? AccountType => role;
        public string? ActorRole => role;
        public IReadOnlyCollection<string> Roles => [role];
        public bool IsInRole(string roleName) => string.Equals(role, roleName, StringComparison.OrdinalIgnoreCase);
        public bool IsInAnyRole(params string[] roleNames) => roleNames.Any(IsInRole);
    }

    private sealed class EmptyNetworkReader : INetworkMembershipReader
    {
        public Task<IReadOnlyList<Guid>> GetMemberNetworkOwnerIdsAsync(Guid providerAccountId, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<Guid>>([]);
        public Task<bool> IsNetworkMemberAsync(Guid providerAccountId, Guid networkOwnerAccountId, CancellationToken ct = default)
            => Task.FromResult(false);
    }

    private sealed class CapturingSearchQuery : IMarketplaceSearchQuery
    {
        public MarketplaceSearchFilters? LastFilters { get; private set; }
        public Task<(IReadOnlyList<MarketplaceLoadSummaryDto> Items, MarketplaceSearchPaginationMeta Meta)> SearchPublishedLoadsAsync(
            MarketplaceSearchFilters filters,
            IReadOnlyList<Guid>? expandedOriginRegionIds,
            IReadOnlyList<Guid>? expandedDestRegionIds,
            MarketplaceSearchVisibilityContext visibility,
            CancellationToken ct)
        {
            LastFilters = filters;
            return Task.FromResult<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>(
                ([], new MarketplaceSearchPaginationMeta(1, 20, 0, false, 0, 0)));
        }

        public Task<MarketplaceLoadSummaryDto?> GetPublishedLoadDetailsAsync(
            Guid publishingCycleId,
            MarketplaceSearchVisibilityContext visibility,
            CancellationToken ct) => Task.FromResult<MarketplaceLoadSummaryDto?>(null);
    }

    private sealed class StubGeoReader : IGeographyReferenceReader
    {
        public Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default)
            => Task.FromResult<GeoCitySummary?>(null);
        public Task<GeoLogisticsHubSummary?> GetVerifiedLogisticsHubAsync(Guid hubId, CancellationToken ct = default) => Task.FromResult<GeoLogisticsHubSummary?>(null);
        public Task<GeoRegionSummary?> GetVerifiedRegionAsync(Guid regionId, CancellationToken ct = default) => Task.FromResult<GeoRegionSummary?>(null);
        public Task<GeoDistrictSummary?> GetVerifiedDistrictAsync(Guid districtId, CancellationToken ct = default) => Task.FromResult<GeoDistrictSummary?>(null);
        public Task<GeoLogisticsHubAccessPointSummary?> GetVerifiedLogisticsHubAccessPointAsync(Guid accessPointId, CancellationToken ct = default) => Task.FromResult<GeoLogisticsHubAccessPointSummary?>(null);
        public Task<IReadOnlyList<Guid>> ExpandRegionHierarchyIdsAsync(Guid regionId, CancellationToken ct = default) => Task.FromResult<IReadOnlyList<Guid>>([regionId]);
        public Task<bool> IsActiveCurrencyAsync(string currencyCode, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<CatalogCargoCategorySummary?> GetActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default) => Task.FromResult<CatalogCargoCategorySummary?>(null);
        public Task<CatalogCargoItemTypeSummary?> GetActiveCargoItemTypeAsync(Guid itemTypeId, CancellationToken ct = default) => Task.FromResult<CatalogCargoItemTypeSummary?>(null);
        public Task<bool> IsActiveCargoItemTypeForCategoryAsync(Guid itemTypeId, Guid categoryId, bool commercialEligible, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsCargoCategoryEligibleAsync(Guid categoryId, bool commercialEligible, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsActiveTruckSpecAsync(Guid truckTypeId, Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> DoesTruckSpecRequireTemperatureAsync(Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default) => Task.FromResult(false);
        public Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetActiveHandlingRequirementsAsync(IReadOnlyCollection<Guid> requirementIds, CancellationToken ct = default) => Task.FromResult<IReadOnlyList<CatalogHandlingRequirementSummary>>([]);
        public Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetMandatoryHandlingRequirementsForSpecAsync(Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default) => Task.FromResult<IReadOnlyList<CatalogHandlingRequirementSummary>>([]);
        public Task<bool> IsActiveVehiclePresetAsync(Guid presetId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsActiveWeightUnitAsync(Guid unitId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<CatalogPackagingUnitSummary?> GetActivePackagingUnitAsync(Guid packagingUnitId, CancellationToken ct = default) => Task.FromResult<CatalogPackagingUnitSummary?>(null);
        public Task<CatalogDocumentTypeSummary?> GetActiveDocumentTypeAsync(Guid documentTypeId, CancellationToken ct = default) => Task.FromResult<CatalogDocumentTypeSummary?>(null);
    }

    private sealed class StubCatalogDisplayReader : ICatalogDisplayReader
    {
        public Task<CatalogDisplayLabelsDto> GetDisplayLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<PublicCatalogLabels> GetPublicLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => Task.FromResult(new PublicCatalogLabels(
                new Dictionary<Guid, CatalogDisplayName> { [RegionId] = new("صنعاء", "Sana'a") },
                new Dictionary<Guid, CatalogDisplayName> { [CityId] = new("مدينة صنعاء", "Sana'a City") },
                new Dictionary<Guid, CatalogDisplayName> { [HubId] = new("ميناء الحديدة", "Al-Hudaydah Port") },
                new Dictionary<Guid, CatalogDisplayName> { [CargoId] = new("مواد غذائية", "Food") },
                new Dictionary<Guid, CatalogDisplayName> { [TruckId] = new("تريلا", "Trailer") }));
    }

    [Fact]
    public async Task SearchAsync_RejectsIncompleteOrNarrowBoundingBox()
    {
        var query = new CapturingSearchQuery();
        var svc = new MarketplaceSearchService(
            new StubActor(Guid.NewGuid(), Guid.NewGuid(), HamoolaActorRoles.PartnerDispatcher),
            new StubGeoReader(),
            query,
            new EmptyNetworkReader(),
            new StubTimeProvider(FixedNowUtc));

        var missingCorner = await svc.SearchAsync(new MarketplaceSearchFilters(MinLat: 12.5m, MaxLat: 15.5m), CancellationToken.None);
        Assert.False(missingCorner.IsSuccess);
        Assert.Equal("Marketplace.Search.InvalidBoundingBox", missingCorner.Error!.Code);

        var tooNarrow = await svc.SearchAsync(new MarketplaceSearchFilters(
            MinLat: 15.30m, MaxLat: 15.32m, MinLng: 44.18m, MaxLng: 44.20m), CancellationToken.None);
        Assert.False(tooNarrow.IsSuccess);
        Assert.Equal("Marketplace.Search.InvalidBoundingBox", tooNarrow.Error!.Code);
    }

    [Fact]
    public async Task SearchAsync_QuantizesValidBoundingBoxOutwardAndNormalizesSortBy()
    {
        var query = new CapturingSearchQuery();
        var svc = new MarketplaceSearchService(
            new StubActor(Guid.NewGuid(), Guid.NewGuid(), HamoolaActorRoles.PartnerDispatcher),
            new StubGeoReader(),
            query,
            new EmptyNetworkReader(),
            new StubTimeProvider(FixedNowUtc));

        var res = await svc.SearchAsync(new MarketplaceSearchFilters(
            MinLat: 12.789m,
            MaxLat: 15.351m,
            MinLng: 42.956m,
            MaxLng: 45.021m,
            HasPhotos: true,
            SortBy: "PRICEPERKM"), CancellationToken.None);

        Assert.True(res.IsSuccess);
        Assert.NotNull(query.LastFilters);
        Assert.Equal(12.78m, query.LastFilters!.MinLat);
        Assert.Equal(15.36m, query.LastFilters.MaxLat);
        Assert.Equal(42.95m, query.LastFilters.MinLng);
        Assert.Equal(45.03m, query.LastFilters.MaxLng);
        Assert.True(query.LastFilters.HasPhotos);
        Assert.Equal("pricePerKm", query.LastFilters.SortBy);
    }

    [Fact]
    public async Task SearchAsync_RejectsInvalidSortBy()
    {
        var query = new CapturingSearchQuery();
        var svc = new MarketplaceSearchService(
            new StubActor(Guid.NewGuid(), Guid.NewGuid(), HamoolaActorRoles.PartnerDispatcher),
            new StubGeoReader(),
            query,
            new EmptyNetworkReader(),
            new StubTimeProvider(FixedNowUtc));

        var res = await svc.SearchAsync(new MarketplaceSearchFilters(SortBy: "exactPinDistance"), CancellationToken.None);
        Assert.False(res.IsSuccess);
        Assert.Equal("Marketplace.Search.InvalidSortBy", res.Error!.Code);
    }

    [Fact]
    public async Task PublicProjection_MasksCoordinatesForPrivateAnchorsAndExposesOnlyVerifiedPublicAnchors()
    {
        var privateSource = new MarketplacePublicSource(
            Guid.NewGuid(), Guid.NewGuid(), "HML-PRIV-001", "OpenBidding", "AllProviders",
            "YER", 250000m, 10000m, null, CargoId, TruckId,
            new PublicStopReference(1, "Pickup", RegionId, CityId, null),
            new PublicStopReference(2, "Dropoff", RegionId, null, HubId),
            2, FixedNowUtc, FixedNowUtc.AddHours(2), FixedNowUtc.AddHours(-1), FixedNowUtc.AddDays(1),
            null, "{}",
            OriginAnchorSource: LoadPublicSearchIndex.AnchorNone,
            DestinationAnchorSource: LoadPublicSearchIndex.AnchorVerifiedLogisticsHub,
            OriginPublicLatitude: 15.123456m,
            OriginPublicLongitude: 44.123456m,
            DestinationPublicLatitude: 14.8123m,
            DestinationPublicLongitude: 42.9412m);

        var projected = await MarketplacePublicProjection.ProjectAsync([privateSource], new StubCatalogDisplayReader(), CancellationToken.None);
        var dto = Assert.Single(projected);

        Assert.True(dto.OriginIsPrivateLocation);
        Assert.Null(dto.OriginPublicAnchor);
        Assert.False(dto.DestinationIsPrivateLocation);
        Assert.NotNull(dto.DestinationPublicAnchor);
        Assert.Equal(14.8123m, dto.DestinationPublicAnchor!.Lat);
        Assert.Equal(42.9412m, dto.DestinationPublicAnchor.Lng);
        Assert.Equal(LoadPublicSearchIndex.AnchorVerifiedLogisticsHub, dto.DestinationPublicAnchor.Source);
    }
}
