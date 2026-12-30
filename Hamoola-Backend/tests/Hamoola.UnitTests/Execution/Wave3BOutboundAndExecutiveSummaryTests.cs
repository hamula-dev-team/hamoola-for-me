using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.Modules.Execution.Application.Features.Execution;
using Hamoola.Modules.Execution.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence.Queries;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Execution;

public sealed class Wave3BOutboundAndExecutiveSummaryTests
{
    private static string ResolveConn()
        => Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
           ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private sealed class StubActorContext(
        bool isAuth,
        Guid? userId,
        Guid? accountId,
        string? role) : ICurrentActorContext
    {
        public bool IsAuthenticated => isAuth;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => accountId;
        public string? ActorRole => role;
        public string? AccountType => null;
        public string? VerificationStatus => null;
        public string? TokenPurpose => null;
        public bool IsInRole(params string[] roles)
            => role is not null && roles.Any(r => string.Equals(r, role, StringComparison.OrdinalIgnoreCase));
    }

    private sealed class StubGeoReader : IGeographyReferenceReader
    {
        public Task<GeoRegionSummary?> GetVerifiedRegionAsync(Guid regionId, CancellationToken ct = default)
            => Task.FromResult<GeoRegionSummary?>(new GeoRegionSummary(regionId, Guid.CreateVersion7(), "YE", "اليمن", "Yemen", null, 1, "عدن", "Aden", null, null));

        public Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default)
            => Task.FromResult<GeoCitySummary?>(new GeoCitySummary(cityId, Guid.CreateVersion7(), "City", "عدن", "Aden", 12.7855m, 45.0187m, false));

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

    private sealed class StubGovernanceReader : IGovernancePolicyReader
    {
        public Task<GovernancePublishingContextDto> GetPublishingContextAsync(CancellationToken ct = default)
            => Task.FromResult(new GovernancePublishingContextDto(
                new GovernanceSystemSettingsDto(
                    SettingsVersion: 1,
                    MinPickupLeadMinutes: 30,
                    DefaultIndividualPickupWindowMinutes: 120,
                    MaxPickupAdvanceDays: 30,
                    PrePickupCutoffMinutes: 60,
                    MaxActiveDraftsPerOwner: 30,
                    MaxActivePublishedLoadsPerOwner: 30,
                    MaxStopsPerLoad: 10,
                    AllowMultistopForIndividual: false,
                    MaxItemsPerLoad: 25,
                    MaxCargoPhotosPerLoad: 6,
                    MaxSupportingDocsPerLoad: 5,
                    MaxCargoPhotoSizeMb: 10,
                    MaxSupportingDocSizeMb: 10,
                    MinNetworkPhaseMinutes: 15,
                    MaxNetworkPhaseMinutes: 1440,
                    DefaultNetworkPhaseMinutes: 60,
                    MinBiddingWindowMinutes: 30,
                    MaxBiddingWindowMinutes: 10080,
                    MaxPublishingCyclesPerLoad: 5,
                    RequirePreHoldOnInstantBookPublish: false,
                    AllowOpenBiddingWithZeroBalance: true),
                [],
                [],
                [],
                []));
    }

    private sealed class StubAttachmentStorage : ILoadAttachmentStorage
    {
        public Task<StoredAttachmentObject> SaveAsync(Guid loadId, Guid attachmentId, string fileExtension, byte[] content, CancellationToken ct = default)
            => throw new NotSupportedException();
        public Task<Stream?> OpenReadAsync(string bucket, string objectKey, CancellationToken ct = default) => Task.FromResult<Stream?>(null);
        public Task DeleteIfExistsAsync(string bucket, string objectKey, CancellationToken ct = default) => Task.CompletedTask;
    }

    private sealed class StubCatalogDisplayReader : ICatalogDisplayReader
    {
        private static readonly IReadOnlyDictionary<Guid, string> EmptyAr = new Dictionary<Guid, string>();
        private static readonly IReadOnlyDictionary<Guid, CatalogDisplayName> EmptyPub = new Dictionary<Guid, CatalogDisplayName>();

        public Task<CatalogDisplayLabelsDto> GetDisplayLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => Task.FromResult(new CatalogDisplayLabelsDto(EmptyAr, EmptyAr, EmptyAr, EmptyAr, EmptyAr, EmptyAr, EmptyAr, EmptyAr));

        public Task<PublicCatalogLabels> GetPublicLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => Task.FromResult(new PublicCatalogLabels(EmptyPub, EmptyPub, EmptyPub, EmptyPub, EmptyPub));
    }

    [Fact]
    public async Task Postgres_OutboundLoads_RoleIsolation_ClientSearch_And_OwnLoadSearchExclusion_Work()
    {
        var partnerAccountId = Guid.Parse("20000000-0000-0000-0000-000000000102");
        var shipperAccountId = Guid.Parse("20000000-0000-0000-0000-000000000101");
        var otherCarrierId = Guid.Parse("20000000-0000-0000-0000-000000000109");

        var trOpts = new DbContextOptionsBuilder<TransportRequestsDbContext>()
            .UseNpgsql(ResolveConn(), npgsql => npgsql.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var trDb = new TransportRequestsDbContext(trOpts);
        var geo = new StubGeoReader();
        var gov = new StubGovernanceReader();
        var storage = new StubAttachmentStorage();

        var partnerSvc = new LoadDraftsService(
            trDb,
            new StubActorContext(true, partnerAccountId, partnerAccountId, HamoolaActorRoles.PartnerDispatcher),
            geo,
            gov,
            new LoadLocationResolver(geo),
            new LoadItemsProcessor(geo),
            storage,
            TimeProvider.System);

        var shipperSvc = new LoadDraftsService(
            trDb,
            new StubActorContext(true, shipperAccountId, shipperAccountId, HamoolaActorRoles.ShipperOwner),
            geo,
            gov,
            new LoadLocationResolver(geo),
            new LoadItemsProcessor(geo),
            storage,
            TimeProvider.System);

        // 1. Partner lists Outbound loads -> sees seeded HML-OUT-001..003 with ExternalClientName populated
        var partnerOutbound = await partnerSvc.ListAsync(null, null, null, 1, 20, CancellationToken.None, null, "Outbound");
        Assert.True(partnerOutbound.IsSuccess);
        Assert.Contains(partnerOutbound.Value!.Items, x => x.PublicLoadNumber == "HML-OUT-001" && x.ExternalClientName == "مؤسسة هائل سعيد أنعم التجارية");
        Assert.Contains(partnerOutbound.Value!.Items, x => x.PublicLoadNumber == "HML-OUT-002" && x.ExternalClientReference == "ARC-882");

        // 2. Partner searches Outbound loads by private client reference "ARC-882"
        var searchByClientRef = await partnerSvc.ListAsync(null, "ARC-882", null, 1, 20, CancellationToken.None, null, "Outbound");
        Assert.True(searchByClientRef.IsSuccess);
        Assert.Single(searchByClientRef.Value!.Items, x => x.PublicLoadNumber == "HML-OUT-002");

        // 3. Role isolation: Shipper cannot list Outbound; Partner cannot list ShipperLoad
        var shipperTriesOutbound = await shipperSvc.ListAsync(null, null, null, 1, 20, CancellationToken.None, null, "Outbound");
        Assert.False(shipperTriesOutbound.IsSuccess);
        Assert.Equal("Common.Auth.Forbidden", shipperTriesOutbound.Error!.Code);

        var partnerTriesShipper = await partnerSvc.ListAsync(null, null, null, 1, 20, CancellationToken.None, null, "ShipperLoad");
        Assert.False(partnerTriesShipper.IsSuccess);
        Assert.Equal("Common.Auth.Forbidden", partnerTriesShipper.Error!.Code);

        // 4. Own-load exclusion in Marketplace Search: partner does NOT see HML-OUT-002, other carrier DOES see HML-OUT-002
        var mpOpts = new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(ResolveConn(), npgsql => npgsql.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        await using var mpDb = new MarketplaceDbContext(mpOpts);
        var searchQuery = new PostGisMarketplaceSearchQuery(mpDb, new StubCatalogDisplayReader());

        var ownSearch = await searchQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(PublicLoadNumber: "HML-OUT-002"),
            null,
            null,
            new MarketplaceSearchVisibilityContext(
                AllowedAudiences: ["AllProviders"],
                IncludeAllDistributionPhases: false,
                MemberNetworkOwnerAccountIds: [],
                NowUtc: DateTimeOffset.UtcNow,
                OwnBidderAccountId: partnerAccountId),
            CancellationToken.None);
        Assert.Empty(ownSearch.Items);

        var otherCarrierSearch = await searchQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(PublicLoadNumber: "HML-OUT-002"),
            null,
            null,
            new MarketplaceSearchVisibilityContext(
                AllowedAudiences: ["AllProviders"],
                IncludeAllDistributionPhases: false,
                MemberNetworkOwnerAccountIds: [],
                NowUtc: DateTimeOffset.UtcNow,
                OwnBidderAccountId: otherCarrierId),
            CancellationToken.None);
        Assert.Single(otherCarrierSearch.Items, x => x.PublicLoadNumber == "HML-OUT-002");
    }

    [Fact]
    public async Task Postgres_AdminExecutiveSummary_AggregatesLiveMetrics_And_BlocksNonAdmin()
    {
        var opts = new DbContextOptionsBuilder<ExecutionDbContext>()
            .UseNpgsql(ResolveConn())
            .UseSnakeCaseNamingConvention()
            .Options;
        await using var db = new ExecutionDbContext(opts);

        TripExecutionService BuildService(string role) => new(
            db,
            new StubActorContext(true, Guid.CreateVersion7(), Guid.CreateVersion7(), role),
            null!,
            null!,
            null!,
            null!,
            null!,
            null!,
            null!,
            null!,
            TimeProvider.System);

        // Non-admin blocked with 403
        var forbidden = await BuildService(HamoolaActorRoles.PartnerDispatcher).GetAdminExecutiveSummaryAsync();
        Assert.False(forbidden.IsSuccess);
        Assert.Equal("Execution.Access.AdminRequired", forbidden.Error!.Code);

        // Admin receives live multi-currency summary matching seeded scenarios
        var summaryRes = await BuildService(HamoolaActorRoles.SuperAdmin).GetAdminExecutiveSummaryAsync();
        Assert.True(summaryRes.IsSuccess);
        var s = summaryRes.Value!;
        Assert.True(s.ActiveTripsCount >= 1);
        Assert.True(s.CompletedTripsCount >= 5);
        Assert.True(s.CleanEpodTripsCount >= 1);
        Assert.True(s.HeldRatingsCount >= 1);
        Assert.NotNull(s.CleanEpodRatePercent);
        Assert.Contains(s.SettledByCurrency, c => c.CurrencyCode == "YER" && c.TotalNetPayoutAmount > 0m);
    }
}
