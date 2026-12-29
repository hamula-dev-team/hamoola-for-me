using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Bidding;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence.Queries;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class WaveBMarketplaceAndBiddingTests
{
    private static readonly DateTimeOffset FixedNowUtc = new(2026, 12, 29, 12, 0, 0, TimeSpan.Zero);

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

    private sealed class NoopSearchQuery : IMarketplaceSearchQuery
    {
        public Task<(IReadOnlyList<MarketplaceLoadSummaryDto> Items, MarketplaceSearchPaginationMeta Meta)> SearchPublishedLoadsAsync(
            MarketplaceSearchFilters filters,
            IReadOnlyList<Guid>? expandedOriginRegionIds,
            IReadOnlyList<Guid>? expandedDestRegionIds,
            MarketplaceSearchVisibilityContext visibility,
            CancellationToken ct)
            => Task.FromResult<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>(
                ([], new MarketplaceSearchPaginationMeta(1, 20, 0, false)));

        public Task<MarketplaceLoadSummaryDto?> GetPublishedLoadDetailsAsync(
            Guid publishingCycleId,
            MarketplaceSearchVisibilityContext visibility,
            CancellationToken ct) => Task.FromResult<MarketplaceLoadSummaryDto?>(null);
    }

    private sealed class NoopGeoReader : IGeographyReferenceReader
    {
        public Task<GeoRegionSummary?> GetVerifiedRegionAsync(Guid regionId, CancellationToken ct = default) => Task.FromResult<GeoRegionSummary?>(null);
        public Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default) => Task.FromResult<GeoCitySummary?>(null);
        public Task<GeoDistrictSummary?> GetVerifiedDistrictAsync(Guid districtId, CancellationToken ct = default) => Task.FromResult<GeoDistrictSummary?>(null);
        public Task<GeoLogisticsHubSummary?> GetVerifiedLogisticsHubAsync(Guid hubId, CancellationToken ct = default) => Task.FromResult<GeoLogisticsHubSummary?>(null);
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

    private static string? ResolveConnectionString()
    {
        var env = Environment.GetEnvironmentVariable("HAMOOLA_TEST_DB_CONNECTION");
        if (!string.IsNullOrWhiteSpace(env)) return env;

        var config = new ConfigurationBuilder()
            .AddUserSecrets("6c2d97f1-99f5-4f72-90bf-3ad42c1a8ad9")
            .Build();
        return config.GetConnectionString("HamoolaDb")
            ?? config["Database:ConnectionString"];
    }

    [Fact]
    public async Task SearchAsync_RejectsRawClientCoordinates_WhenNotPrivateOnly()
    {
        var svc = new MarketplaceSearchService(
            new StubActor(Guid.NewGuid(), Guid.NewGuid(), HamoolaActorRoles.PartnerDispatcher),
            new NoopGeoReader(),
            new NoopSearchQuery(),
            new EmptyNetworkReader(),
            new StubTimeProvider(FixedNowUtc),
            Options.Create(new MarketplaceSearchOptions()));

        var res = await svc.SearchAsync(
            new MarketplaceSearchFilters(NearLatitude: 15.3694m, NearLongitude: 44.1910m, RadiusKm: 50m),
            CancellationToken.None);

        Assert.False(res.IsSuccess);
        Assert.Equal("Marketplace.Search.RawCoordinatesDisabled", res.Error!.Code);
        Assert.Equal(ErrorKind.Validation, res.Error.Kind);
    }

    [Fact]
    public void Bid_RejectByOwner_EnforcesVersionAndPendingState()
    {
        var ownerUserId = Guid.NewGuid();
        var bidRes = Bid.Submit(
            publishingCycleId: Guid.NewGuid(),
            loadId: Guid.NewGuid(),
            bidderAccountId: Guid.NewGuid(),
            submittedByActorUserId: Guid.NewGuid(),
            bidderType: "TransportPartner",
            submittedInPhase: "OpenMarketplace",
            isNetworkMemberAtSubmission: false,
            offeredAmount: 250000m,
            loadCurrency: "YER",
            proposedVehicleId: null,
            proposedTruckTypeId: null,
            proposedBodyTypeId: null,
            proposedTrailerTypeId: null,
            proposedVehicleSummary: "سكس مسطح",
            driverNotes: null,
            idempotencyKey: "waveb-bid-1",
            nowUtc: FixedNowUtc);
        Assert.True(bidRes.IsSuccess);
        var bid = bidRes.Value!;

        var stale = bid.RejectByOwner(expectedBidVersion: 99, ownerUserId, "Too high", FixedNowUtc);
        Assert.False(stale.IsSuccess);
        Assert.Equal("Common.Concurrency.Conflict", stale.Error!.Code);

        var ok = bid.RejectByOwner(expectedBidVersion: 1, ownerUserId, "السعر أعلى من الميزانية", FixedNowUtc);
        Assert.True(ok.IsSuccess);
        Assert.Equal("Rejected", bid.BidStatus);
        Assert.Equal(2, bid.BidVersion);
        Assert.Equal("السعر أعلى من الميزانية", bid.ModerationReason);

        var doubleReject = bid.RejectByOwner(expectedBidVersion: 2, ownerUserId, "Again", FixedNowUtc);
        Assert.False(doubleReject.IsSuccess);
        Assert.Equal("Marketplace.Bids.NotPending", doubleReject.Error!.Code);
    }

    [Fact]
    public async Task PostgreSql_DemoData_ListMyBidsEnrichment_AndWaveBSearchFilters_WorkSafely()
    {
        var connStr = ResolveConnectionString();
        if (string.IsNullOrWhiteSpace(connStr)) return;

        var adminOpts = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(connStr)
            .UseSnakeCaseNamingConvention()
            .Options;
        var mktOpts = new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(connStr, o => o.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var adminDb = new AdministrationDbContext(adminOpts);
        await using var mktDb = new MarketplaceDbContext(mktOpts);

        var hasDemo = await mktDb.LoadPublishingSnapshots
            .AsNoTracking()
            .AnyAsync(s => s.PublicLoadNumber == "HML-DEMO-001");
        if (!hasDemo) return;

        var partnerId = Guid.Parse("20000000-0000-0000-0000-000000000102");
        var catalog = new CatalogDisplayReader(adminDb);
        var biddingSvc = new BiddingService(
            mktDb,
            new StubActor(partnerId, partnerId, HamoolaActorRoles.PartnerDispatcher),
            null!,
            null!,
            new NoopGeoReader(),
            new StubTimeProvider(DateTimeOffset.UtcNow),
            null!,
            catalogDisplay: catalog);

        var myBidsRes = await biddingSvc.ListMyBidsAsync(status: null);
        Assert.True(myBidsRes.IsSuccess);
        var demoBid = Assert.Single(myBidsRes.Value!, b => b.PublicLoadNumber == "HML-DEMO-001");
        Assert.False(string.IsNullOrWhiteSpace(demoBid.OriginDisplayAr));
        Assert.False(string.IsNullOrWhiteSpace(demoBid.DestinationDisplayAr));
        Assert.False(string.IsNullOrWhiteSpace(demoBid.CycleStatus));
        Assert.NotNull(demoBid.PricingMode);

        // Verify publicLoadNumber, cargoCategoryId, and eitherEndCityId SQL translation on real PostgreSQL
        var searchQuery = new PostGisMarketplaceSearchQuery(
            mktDb,
            catalog,
            Options.Create(new MarketplaceSearchOptions { DefaultPickupTimeZoneId = "Asia/Aden" }));
        var vis = new MarketplaceSearchVisibilityContext(
            ["AllProviders", "TransportPartnersOnly"],
            IncludeAllDistributionPhases: false,
            NowUtc: DateTimeOffset.UtcNow,
            OwnBidderAccountId: partnerId);

        var (byNum, _) = await searchQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(PublicLoadNumber: "hml-demo-002", PageSize: 20),
            null, null, vis, CancellationToken.None);
        Assert.Contains(byNum, x => x.PublicLoadNumber == "HML-DEMO-002");

        var foodCategoryId = Guid.Parse("50000000-0000-0000-0000-000000000001");
        var (byCat, _) = await searchQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(CargoCategoryId: foodCategoryId, PageSize: 50),
            null, null, vis, CancellationToken.None);
        Assert.NotEmpty(byCat);

        var sanaaCityId = Guid.Parse("30000000-0000-0000-0000-000000000001");
        var (byEitherEnd, _) = await searchQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(EitherEndCityId: sanaaCityId, PageSize: 50),
            null, null, vis, CancellationToken.None);
        Assert.NotEmpty(byEitherEnd);
    }
}
