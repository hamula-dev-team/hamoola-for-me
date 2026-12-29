using System.Text.Json;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Identity;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence.Queries;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class MarketplacePrivacyAndSearchP01ATests
{
    private static readonly DateTimeOffset FixedNowUtc = new(2026, 12, 28, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid RegionId = Guid.Parse("10000000-0000-0000-0000-0000000000aa");
    private static readonly Guid CityId = Guid.Parse("20000000-0000-0000-0000-0000000000aa");
    private static readonly Guid HubId = Guid.Parse("30000000-0000-0000-0000-0000000000aa");
    private static readonly Guid CargoId = Guid.Parse("40000000-0000-0000-0000-0000000000aa");
    private static readonly Guid TruckId = Guid.Parse("50000000-0000-0000-0000-0000000000aa");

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

    private sealed class StubCatalogDisplayReader : ICatalogDisplayReader
    {
        public Task<CatalogDisplayLabelsDto> GetDisplayLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<PublicCatalogLabels> GetPublicLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => Task.FromResult(new PublicCatalogLabels(
                new Dictionary<Guid, CatalogDisplayName> { [RegionId] = new("منطقة أ", "Region A") },
                new Dictionary<Guid, CatalogDisplayName> { [CityId] = new("مدينة أ", "City A") },
                new Dictionary<Guid, CatalogDisplayName> { [HubId] = new("مرفق أ", "Hub A") },
                new Dictionary<Guid, CatalogDisplayName> { [CargoId] = new("بضاعة", "Cargo") },
                new Dictionary<Guid, CatalogDisplayName> { [TruckId] = new("شاحنة", "Truck") }));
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
                ([], new MarketplaceSearchPaginationMeta(1, 20, 0, false, 0, 2)));
        }
        public Task<MarketplaceLoadSummaryDto?> GetPublishedLoadDetailsAsync(
            Guid publishingCycleId,
            MarketplaceSearchVisibilityContext visibility,
            CancellationToken ct) => Task.FromResult<MarketplaceLoadSummaryDto?>(null);
    }

    private sealed class StubGeoReader(bool otherOption = false) : IGeographyReferenceReader
    {
        public Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default)
            => Task.FromResult<GeoCitySummary?>(new GeoCitySummary(cityId, RegionId, "City", "مدينة", "City", 15.3694m, 44.1910m, otherOption));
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

    [Fact]
    public void LoadPublicSearchIndex_EnforcesAnchorInvariantsAndNeverProducesDuration()
    {
        var unlinked = LoadPublicSearchIndex.Create(Guid.NewGuid(), "None", 15.1m, 44.1m, "VerifiedCity", 12.8m, 45.0m, FixedNowUtc);
        Assert.Equal(LoadPublicSearchIndex.AnchorNone, unlinked.PublicOriginAnchorSource);
        Assert.Null(unlinked.PublicOriginSearchPoint);
        Assert.Null(unlinked.PublicEstimatedDistanceKm);
        Assert.Null(unlinked.PublicEstimatedDurationMinutes);

        var mixed = LoadPublicSearchIndex.Create(Guid.NewGuid(), "VerifiedCity", 15.3694m, 44.1910m, "None", 12.8m, 45.0m, FixedNowUtc);
        Assert.Equal(LoadPublicSearchIndex.AnchorVerifiedCity, mixed.PublicOriginAnchorSource);
        Assert.NotNull(mixed.PublicOriginSearchPoint);
        Assert.Null(mixed.PublicEstimatedDistanceKm);
        Assert.Null(mixed.PublicEstimatedDurationMinutes);

        var bothPublic = LoadPublicSearchIndex.Create(Guid.NewGuid(), "VerifiedCity", 15.3694m, 44.1910m, "VerifiedLogisticsHub", 12.7855m, 45.0187m, FixedNowUtc);
        Assert.NotNull(bothPublic.PublicEstimatedDistanceKm);
        Assert.True(bothPublic.PublicEstimatedDistanceKm > 290m && bothPublic.PublicEstimatedDistanceKm < 310m);
        Assert.Null(bothPublic.PublicEstimatedDurationMinutes);
    }

    [Fact]
    public async Task MarketplacePublicProjection_StripsDistanceAndDurationWhenEitherEndpointIsPrivate()
    {
        var payload = """{"origin":{"latitude":15.1,"longitude":44.1,"facilityName":"SECRET WAREHOUSE","addressLine":"STREET 9","coordinatePrecision":"ExactPin","customCityName":"SecretTown","customDistrictName":"SecretDistrict"},"destination":{"latitude":12.7,"longitude":45.0}}""";
        var privateOrigin = new MarketplacePublicSource(
            Guid.NewGuid(), Guid.NewGuid(), "HML-PRIV-1", "OpenBidding", "AllProviders", "YER", 1000m, 1000m, null,
            CargoId, TruckId,
            new PublicStopReference(1, "Pickup", RegionId, null, null),
            new PublicStopReference(2, "Dropoff", RegionId, CityId, null),
            2, FixedNowUtc, FixedNowUtc.AddHours(2), FixedNowUtc, FixedNowUtc.AddDays(1), null, payload,
            EstimatedDistanceKm: 365.84m, EstimatedDurationMinutes: 240,
            OriginAnchorSource: "None", DestinationAnchorSource: "VerifiedCity");

        var projected = Assert.Single(await MarketplacePublicProjection.ProjectAsync([privateOrigin], new StubCatalogDisplayReader(), CancellationToken.None));
        Assert.True(projected.OriginIsPrivateLocation);
        Assert.False(projected.DestinationIsPrivateLocation);
        Assert.Null(projected.EstimatedDistanceKm);
        Assert.Null(projected.EstimatedDurationMinutes);
        var json = JsonSerializer.Serialize(projected, new JsonSerializerOptions(JsonSerializerDefaults.Web));
        using var doc = JsonDocument.Parse(json);
        var root = doc.RootElement;
        Assert.Equal(JsonValueKind.Null, root.GetProperty("estimatedDistanceKm").ValueKind);
        Assert.Equal(JsonValueKind.Null, root.GetProperty("estimatedDurationMinutes").ValueKind);
        Assert.DoesNotContain("365.84", json, StringComparison.Ordinal);
        Assert.DoesNotContain("15.1", json, StringComparison.Ordinal);
        Assert.DoesNotContain("44.1", json, StringComparison.Ordinal);
        Assert.DoesNotContain("SECRET WAREHOUSE", json, StringComparison.Ordinal);
        Assert.DoesNotContain("STREET 9", json, StringComparison.Ordinal);
        Assert.DoesNotContain("SecretTown", json, StringComparison.Ordinal);
        Assert.DoesNotContain("SecretDistrict", json, StringComparison.Ordinal);

        var privateDest = privateOrigin with { OriginAnchorSource = "VerifiedCity", DestinationAnchorSource = "None" };
        var projectedDest = Assert.Single(await MarketplacePublicProjection.ProjectAsync([privateDest], new StubCatalogDisplayReader(), CancellationToken.None));
        Assert.False(projectedDest.OriginIsPrivateLocation);
        Assert.True(projectedDest.DestinationIsPrivateLocation);
        Assert.Null(projectedDest.EstimatedDistanceKm);
        Assert.Null(projectedDest.EstimatedDurationMinutes);
    }

    [Fact]
    public async Task MarketplaceSearchService_PrivateOnlyIgnoresSpatialFilters_AndKillSwitchBlocksRadiusOnly()
    {
        var query = new CapturingSearchQuery();
        var disabledOptions = Options.Create(new MarketplaceSearchOptions { DefaultPickupTimeZoneId = "Asia/Aden", EnableRadiusSearch = false });
        var svc = new MarketplaceSearchService(
            new StubActor(Guid.NewGuid(), Guid.NewGuid(), HamoolaActorRoles.PartnerDispatcher),
            new StubGeoReader(),
            query,
            new EmptyNetworkReader(),
            new StubTimeProvider(FixedNowUtc),
            disabledOptions);

        // Radius search blocked when kill-switch is false
        var radiusRes = await svc.SearchAsync(new MarketplaceSearchFilters(RadiusCityId: CityId, RadiusKm: 50m), CancellationToken.None);
        Assert.False(radiusRes.IsSuccess);
        Assert.Equal("Marketplace.Search.RadiusSearchDisabled", radiusRes.Error!.Code);

        // PrivateOnly ignores spatial inputs completely and succeeds even when radius kill-switch is disabled
        var privateRes = await svc.SearchAsync(new MarketplaceSearchFilters(
            LocationVisibility: "PrivateOnly",
            NearLatitude: 999m, // intentionally invalid — must be ignored!
            NearLongitude: -999m,
            RadiusKm: 999m,
            RadiusCityId: Guid.NewGuid()), CancellationToken.None);
        Assert.True(privateRes.IsSuccess);
        Assert.Equal("PrivateOnly", query.LastFilters!.LocationVisibility);
        Assert.Null(query.LastFilters.NearLatitude);
        Assert.Null(query.LastFilters.NearLongitude);
        Assert.Null(query.LastFilters.RadiusKm);
        Assert.Null(query.LastFilters.RadiusCityId);

        // Invalid visibility rejected
        var badVis = await svc.SearchAsync(new MarketplaceSearchFilters(LocationVisibility: "Secret"), CancellationToken.None);
        Assert.False(badVis.IsSuccess);
        Assert.Equal("Marketplace.Search.InvalidLocationVisibility", badVis.Error!.Code);

        // District filtering blocked in R1 for ALL roles (including Admin / FinanceAdmin) on public marketplace search
        foreach (var role in new[] { HamoolaActorRoles.PartnerDispatcher, HamoolaActorRoles.IndependentDriver, HamoolaActorRoles.Admin, HamoolaActorRoles.FinanceAdmin, HamoolaActorRoles.SuperAdmin })
        {
            var roleSvc = new MarketplaceSearchService(
                new StubActor(Guid.NewGuid(), Guid.NewGuid(), role),
                new StubGeoReader(),
                query,
                new EmptyNetworkReader(),
                new StubTimeProvider(FixedNowUtc),
                disabledOptions);

            var originDistRes = await roleSvc.SearchAsync(new MarketplaceSearchFilters(OriginDistrictId: Guid.NewGuid()), CancellationToken.None);
            Assert.False(originDistRes.IsSuccess);
            Assert.Equal("Marketplace.Search.DistrictFilterDisabled", originDistRes.Error!.Code);

            var destDistRes = await roleSvc.SearchAsync(new MarketplaceSearchFilters(DestinationDistrictId: Guid.NewGuid()), CancellationToken.None);
            Assert.False(destDistRes.IsSuccess);
            Assert.Equal("Marketplace.Search.DistrictFilterDisabled", destDistRes.Error!.Code);
        }

        // FleetDriver remains strictly forbidden from marketplace search and details
        var fleetDriverSvc = new MarketplaceSearchService(
            new StubActor(Guid.NewGuid(), Guid.NewGuid(), HamoolaActorRoles.FleetDriver),
            new StubGeoReader(),
            query,
            new EmptyNetworkReader(),
            new StubTimeProvider(FixedNowUtc),
            disabledOptions);
        var fdSearch = await fleetDriverSvc.SearchAsync(new MarketplaceSearchFilters(), CancellationToken.None);
        Assert.False(fdSearch.IsSuccess);
        Assert.Equal("Marketplace.Search.FleetDriverForbidden", fdSearch.Error!.Code);
        var fdDetails = await fleetDriverSvc.GetPublishedLoadDetailsAsync(Guid.NewGuid(), CancellationToken.None);
        Assert.False(fdDetails.IsSuccess);
        Assert.Equal("Marketplace.Search.FleetDriverForbidden", fdDetails.Error!.Code);
    }

    [Fact]
    public void MarketplaceSearchOptions_ValidatesTimeZoneId()
    {
        var ok = new MarketplaceSearchOptions { DefaultPickupTimeZoneId = "Asia/Aden" };
        Assert.Equal("Asia/Aden", ok.ResolveValidatedDefaultTimeZoneId());

        var utc = new MarketplaceSearchOptions { DefaultPickupTimeZoneId = "UTC" };
        Assert.Equal("UTC", utc.ResolveValidatedDefaultTimeZoneId());

        // Windows-only timezone ID must be rejected so PostgreSQL AT TIME ZONE never fails at runtime.
        var winOnly = new MarketplaceSearchOptions { DefaultPickupTimeZoneId = "Arab Standard Time" };
        Assert.Throws<InvalidOperationException>(() => winOnly.ResolveValidatedDefaultTimeZoneId());

        var bad = new MarketplaceSearchOptions { DefaultPickupTimeZoneId = "Not/A_Real_Zone" };
        Assert.Throws<InvalidOperationException>(() => bad.ResolveValidatedDefaultTimeZoneId());
    }

    [Fact]
    public async Task LivePostgres_P01A_Privacy_PickupDateTimeZone_SortTieBreaker_AndTriggerIntegrity()
    {
        var ct = TestContext.Current.CancellationToken;
        var connStr = ResolveTestConnectionString();
        Assert.False(string.IsNullOrWhiteSpace(connStr), "Live PostgreSQL integration test requires Database:ConnectionString (hamoola_db_test); silent skip is prohibited.");

        var mktOpts = new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention().Options;
        var adminOpts = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention().Options;

        await using var mktDb = new MarketplaceDbContext(mktOpts);
        await using var adminDb = new AdministrationDbContext(adminOpts);
        await using var tx = await mktDb.Database.BeginTransactionAsync(ct);

        var dbName = mktDb.Database.GetDbConnection().Database;
        Assert.Equal("hamoola_db_test", dbName);

        var region = await adminDb.Regions.AsNoTracking().FirstAsync(r => r.IsActive && r.VerificationStatus == "Verified", ct);
        var verifiedCities = await adminDb.Cities.AsNoTracking()
            .Where(c => c.IsActive && !c.IsOtherOption && c.VerificationStatus == "Verified")
            .OrderBy(c => c.CityId)
            .Take(2)
            .ToListAsync(ct);
        var otherCity = await adminDb.Cities.AsNoTracking()
            .FirstAsync(c => c.IsActive && c.IsOtherOption && c.VerificationStatus == "Verified", ct);
        var verifiedHub = await adminDb.LogisticsHubs.AsNoTracking()
            .FirstAsync(h => h.IsActive && h.VerificationStatus == "Verified" && h.CityId != null, ct);
        var hubCity = await adminDb.Cities.AsNoTracking().FirstAsync(c => c.CityId == verifiedHub.CityId!.Value, ct);
        var cargo = await adminDb.CargoCategories.AsNoTracking().FirstAsync(c => c.IsActive, ct);

        var cityA = verifiedCities[0];
        var cityB = verifiedCities[1];
        var ownerId = Guid.CreateVersion7();
        var actorId = Guid.CreateVersion7();
        var baseTime = new DateTimeOffset(2026, 12, 28, 12, 0, 0, TimeSpan.Zero);

        var geoReader = new GeographyReferenceReader(adminDb);
        var coordinator = new MarketplacePublishingCoordinator(mktDb, new StubTimeProvider(baseTime), geoReader);

        PublishLoadCycleCommand MakeCmd(
            string num,
            PublishedStopSnapshot origin,
            PublishedStopSnapshot dest,
            DateTimeOffset pickupStart,
            DateTimeOffset pickupEnd,
            decimal privateDistanceKm,
            int privateDurationMin,
            string audience = "AllProviders",
            string distScope = "OpenMarketplaceOnly",
            Guid? networkOwner = null) => new(
                LoadId: Guid.CreateVersion7(),
                OwnerAccountId: ownerId,
                PublishedByActorUserId: actorId,
                PublicLoadNumber: num,
                LoadSource: "ShipperLoad",
                BookingModel: "Spot",
                PrimaryCargoCategoryId: cargo.CargoCategoryId,
                CustomCargoCategoryName: null,
                EstimatedTotalWeightKg: 1000m,
                EstimatedTotalVolumeCbm: null,
                TruckTypeSelectionMode: "Any",
                TruckTypeId: null,
                CustomTruckSpecification: null,
                BodyTypeId: null,
                TrailerTypeId: null,
                RequiredTempMinC: null,
                RequiredTempMaxC: null,
                TempControlMode: null,
                RequiresSpecialPermit: false,
                PricingMode: "OpenBidding",
                FreightPriceAmount: 10000m,
                LoadCurrency: "YER",
                Audience: audience,
                DistributionScope: distScope,
                BiddingDeadlineUtc: baseTime.AddDays(5),
                PickupWindowStartUtc: pickupStart,
                PickupWindowEndUtc: pickupEnd,
                DeliveryDeadlineUtc: pickupEnd.AddHours(10),
                EstimatedDistanceKm: privateDistanceKm,
                EstimatedDurationMinutes: privateDurationMin,
                StopCount: 2,
                Origin: origin,
                Destination: dest,
                Stops: [origin, dest],
                IdempotencyKey: null);

        PublishedStopSnapshot Stop(
            string type, int seq, Guid? regId, Guid? cId, Guid? hId,
            decimal lat, decimal lng, string? customCity = null, string? precision = null) => new(
                type, seq, null, null, null, regId, null, null, null, null, null,
                cId, null, null, hId, null, null, null, null, null, null,
                customCity, null, lat, lng, "SECRET WAREHOUSE", "SECRET STREET",
                CoordinatePrecision: precision);

        // 1. Public City -> City with offset private pin (private warehouse inside declared city)
        var pubRes = await coordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-PUB",
            Stop("Pickup", 1, cityA.RegionId, cityA.CityId, null, cityA.CenterLatitude + 0.05m, cityA.CenterLongitude + 0.05m, precision: "ExactPin"),
            Stop("Dropoff", 2, cityB.RegionId, cityB.CityId, null, cityB.CenterLatitude, cityB.CenterLongitude),
            new DateTimeOffset(2026, 12, 27, 21, 30, 0, TimeSpan.Zero), // 2026-12-28 00:30 Asia/Aden
            new DateTimeOffset(2026, 12, 27, 22, 30, 0, TimeSpan.Zero),
            privateDistanceKm: 999.99m,
            privateDurationMin: 777), ct);
        Assert.True(pubRes.IsSuccess);

        // 1b. Public LogisticsHub with CoordinatePrecision = ExactPin (MUST remain VerifiedLogisticsHub!)
        var hubLoadRes = await coordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-HUB",
            Stop("Pickup", 1, verifiedHub.RegionId, hubCity.CityId, verifiedHub.HubId, verifiedHub.CenterLatitude + 0.01m, verifiedHub.CenterLongitude + 0.01m, precision: "ExactPin"),
            Stop("Dropoff", 2, cityB.RegionId, cityB.CityId, null, cityB.CenterLatitude, cityB.CenterLongitude),
            new DateTimeOffset(2026, 12, 28, 6, 0, 0, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 28, 8, 0, 0, TimeSpan.Zero),
            privateDistanceKm: 444.44m,
            privateDurationMin: 222), ct);
        Assert.True(hubLoadRes.IsSuccess);

        // 2. Private Region + ExactPin sitting 0.001 km from cityA center (MUST NOT match radius!)
        var privRes = await coordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-PRIV",
            Stop("Pickup", 1, region.RegionId, null, null, cityA.CenterLatitude + 0.00001m, cityA.CenterLongitude, precision: "ExactPin"),
            Stop("Dropoff", 2, verifiedHub.RegionId, verifiedHub.CityId, verifiedHub.HubId, verifiedHub.CenterLatitude, verifiedHub.CenterLongitude),
            new DateTimeOffset(2026, 12, 27, 20, 0, 0, TimeSpan.Zero), // 2026-12-27 23:00 Asia/Aden
            new DateTimeOffset(2026, 12, 27, 21, 0, 0, TimeSpan.Zero), // 2026-12-28 00:00 Asia/Aden (exclusive end!)
            privateDistanceKm: 365.50m,
            privateDurationMin: 300), ct);
        Assert.True(privRes.IsSuccess);

        // 3. Other-option city (MUST be AnchorNone — Fail-Closed!)
        var otherRes = await coordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-OTHER",
            Stop("Pickup", 1, otherCity.RegionId, otherCity.CityId, null, cityA.CenterLatitude, cityA.CenterLongitude, customCity: "Custom Village", precision: "ExactPin"),
            Stop("Dropoff", 2, cityB.RegionId, cityB.CityId, null, cityB.CenterLatitude, cityB.CenterLongitude),
            new DateTimeOffset(2026, 12, 28, 6, 0, 0, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 28, 8, 0, 0, TimeSpan.Zero),
            privateDistanceKm: 123.45m,
            privateDurationMin: 90), ct);
        Assert.True(otherRes.IsSuccess);

        // 4. Public origin -> Private ExactPin destination (distance MUST be null!)
        var pubOrigPrivDest = await coordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-MIXED",
            Stop("Pickup", 1, cityA.RegionId, cityA.CityId, null, cityA.CenterLatitude, cityA.CenterLongitude),
            Stop("Dropoff", 2, region.RegionId, null, null, 13.0m, 44.5m, precision: "ExactPin"),
            new DateTimeOffset(2026, 12, 28, 6, 0, 0, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 28, 8, 0, 0, TimeSpan.Zero),
            privateDistanceKm: 250.00m,
            privateDurationMin: 180), ct);
        Assert.True(pubOrigPrivDest.IsSuccess);

        // 5. Private load without geoReader (Fail-Closed test)
        var noGeoCoordinator = new MarketplacePublishingCoordinator(mktDb, new StubTimeProvider(baseTime));
        var failClosedRes = await noGeoCoordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-NOGEO",
            Stop("Pickup", 1, cityA.RegionId, cityA.CityId, null, cityA.CenterLatitude, cityA.CenterLongitude),
            Stop("Dropoff", 2, cityB.RegionId, cityB.CityId, null, cityB.CenterLatitude, cityB.CenterLongitude),
            new DateTimeOffset(2026, 12, 28, 6, 0, 0, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 28, 8, 0, 0, TimeSpan.Zero),
            privateDistanceKm: 500.00m,
            privateDurationMin: 400), ct);
        Assert.True(failClosedRes.IsSuccess);

        // 6. Private-coordinate mutation invariance pair (identical public fields, different private pins)
        var invNearRes = await coordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-INV",
            Stop("Pickup", 1, region.RegionId, null, null, cityA.CenterLatitude + 0.00001m, cityA.CenterLongitude, precision: "ExactPin"),
            Stop("Dropoff", 2, region.RegionId, null, null, cityB.CenterLatitude, cityB.CenterLongitude, precision: "ExactPin"),
            new DateTimeOffset(2026, 12, 28, 6, 0, 0, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 28, 8, 0, 0, TimeSpan.Zero),
            privateDistanceKm: 111.11m,
            privateDurationMin: 120), ct);
        var invFarRes = await coordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-INV",
            Stop("Pickup", 1, region.RegionId, null, null, cityA.CenterLatitude + 2.5m, cityA.CenterLongitude + 2.5m, precision: "ExactPin"),
            Stop("Dropoff", 2, region.RegionId, null, null, cityB.CenterLatitude + 1.0m, cityB.CenterLongitude + 1.0m, precision: "ExactPin"),
            new DateTimeOffset(2026, 12, 28, 6, 0, 0, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 28, 8, 0, 0, TimeSpan.Zero),
            privateDistanceKm: 888.88m,
            privateDurationMin: 600), ct);
        Assert.True(invNearRes.IsSuccess);
        Assert.True(invFarRes.IsSuccess);

        // 7. Zero-width exact boundary windows (Asia/Aden UTC+3)
        var exactStartZeroWidthRes = await coordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-START0",
            Stop("Pickup", 1, region.RegionId, null, null, cityA.CenterLatitude, cityA.CenterLongitude, precision: "ExactPin"),
            Stop("Dropoff", 2, cityB.RegionId, cityB.CityId, null, cityB.CenterLatitude, cityB.CenterLongitude),
            new DateTimeOffset(2026, 12, 27, 21, 0, 0, TimeSpan.Zero), // exactly 2026-12-28 00:00:00 Asia/Aden
            new DateTimeOffset(2026, 12, 27, 21, 0, 0, TimeSpan.Zero),
            privateDistanceKm: 200.00m,
            privateDurationMin: 150), ct);
        var nextDayStartZeroWidthRes = await coordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-NEXT0",
            Stop("Pickup", 1, region.RegionId, null, null, cityA.CenterLatitude, cityA.CenterLongitude, precision: "ExactPin"),
            Stop("Dropoff", 2, cityB.RegionId, cityB.CityId, null, cityB.CenterLatitude, cityB.CenterLongitude),
            new DateTimeOffset(2026, 12, 28, 21, 0, 0, TimeSpan.Zero), // exactly 2026-12-29 00:00:00 Asia/Aden
            new DateTimeOffset(2026, 12, 28, 21, 0, 0, TimeSpan.Zero),
            privateDistanceKm: 200.00m,
            privateDurationMin: 150), ct);
        Assert.True(exactStartZeroWidthRes.IsSuccess);
        Assert.True(nextDayStartZeroWidthRes.IsSuccess);

        // 8. Inactive (Suspended / Closed) cycle must NOT appear in search or details
        var suspendedRes = await coordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-SUSP",
            Stop("Pickup", 1, cityA.RegionId, cityA.CityId, null, cityA.CenterLatitude, cityA.CenterLongitude),
            Stop("Dropoff", 2, cityB.RegionId, cityB.CityId, null, cityB.CenterLatitude, cityB.CenterLongitude),
            new DateTimeOffset(2026, 12, 28, 6, 0, 0, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 28, 8, 0, 0, TimeSpan.Zero),
            privateDistanceKm: 300.00m,
            privateDurationMin: 200), ct);
        Assert.True(suspendedRes.IsSuccess);
        var suspendedCycle = await mktDb.LoadPublishingCycles.SingleAsync(x => x.PublishingCycleId == suspendedRes.Value!.PublishingCycleId, ct);
        Assert.True(suspendedCycle.Suspend(suspendedCycle.CycleVersion, actorId, "ADMIN_HOLD", "Test hold", baseTime).IsSuccess);
        await mktDb.SaveChangesAsync(ct);

        // 8b. Republish consistency check: close suspended cycle and republish through gateway
        Assert.True(suspendedCycle.CloseByAdmin(suspendedCycle.CycleVersion, actorId, HamoolaActorRoles.Admin, "CLOSE", "Test close", baseTime).IsSuccess);
        await mktDb.SaveChangesAsync(ct);
        var gateway = new MarketplaceCycleManagementGateway(mktDb, new FallbackAccountDisplayReader(), new StubTimeProvider(baseTime), geoReader);
        var repubCmd = MakeCmd(
            "TEST-P01A-SUSP",
            Stop("Pickup", 1, cityA.RegionId, cityA.CityId, null, cityA.CenterLatitude + 0.02m, cityA.CenterLongitude + 0.02m, precision: "ExactPin"),
            Stop("Dropoff", 2, cityB.RegionId, cityB.CityId, null, cityB.CenterLatitude, cityB.CenterLongitude),
            new DateTimeOffset(2026, 12, 28, 6, 0, 0, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 28, 8, 0, 0, TimeSpan.Zero),
            privateDistanceKm: 777.00m,
            privateDurationMin: 500) with { LoadId = suspendedCycle.LoadId };
        var repubRes = await gateway.RepublishCycleAsync(repubCmd, 5, ct);
        Assert.True(repubRes.IsSuccess);
        var repubIndex = await mktDb.LoadPublicSearchIndices.AsNoTracking()
            .SingleAsync(x => x.PublishingCycleId == repubRes.Value!.PublishingCycleId, ct);
        Assert.Equal(LoadPublicSearchIndex.AnchorVerifiedCity, repubIndex.PublicOriginAnchorSource);
        Assert.NotEqual(777.00m, repubIndex.PublicEstimatedDistanceKm);

        var query = new PostGisMarketplaceSearchQuery(
            mktDb,
            new CatalogDisplayReader(adminDb),
            Options.Create(new MarketplaceSearchOptions { DefaultPickupTimeZoneId = "Asia/Aden" }));
        var vis = new MarketplaceSearchVisibilityContext(["AllProviders", "TransportPartnersOnly"], false, baseTime);

        // Hub load with ExactPin coordinatePrecision MUST be recognized as VerifiedLogisticsHub
        var hubDetailsBefore = await query.GetPublishedLoadDetailsAsync(hubLoadRes.Value!.PublishingCycleId, vis, ct);
        Assert.NotNull(hubDetailsBefore);
        Assert.Equal(LoadPublicSearchIndex.AnchorVerifiedLogisticsHub, hubDetailsBefore.OriginAnchorSource);
        Assert.False(hubDetailsBefore.OriginIsPrivateLocation);
        Assert.NotNull(hubDetailsBefore.EstimatedDistanceKm);
        Assert.NotEqual(444.44m, hubDetailsBefore.EstimatedDistanceKm);

        // Spatial radius around cityA (25 km): MUST include PUB & MIXED & REPUB, MUST EXCLUDE PRIV, OTHER, NOGEO, INV, old SUSP
        var (radiusItems, radiusMeta) = await query.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(NearLatitude: cityA.CenterLatitude, NearLongitude: cityA.CenterLongitude, RadiusKm: 25m, PageSize: 100),
            null, null, vis, ct);
        var radiusIds = radiusItems.Select(x => x.PublishingCycleId).ToHashSet();
        Assert.Contains(pubRes.Value!.PublishingCycleId, radiusIds);
        Assert.Contains(pubOrigPrivDest.Value!.PublishingCycleId, radiusIds);
        Assert.Contains(repubRes.Value!.PublishingCycleId, radiusIds);
        Assert.DoesNotContain(privRes.Value!.PublishingCycleId, radiusIds);
        Assert.DoesNotContain(otherRes.Value!.PublishingCycleId, radiusIds);
        Assert.DoesNotContain(failClosedRes.Value!.PublishingCycleId, radiusIds);
        Assert.DoesNotContain(invNearRes.Value!.PublishingCycleId, radiusIds);
        Assert.DoesNotContain(invFarRes.Value!.PublishingCycleId, radiusIds);
        Assert.DoesNotContain(suspendedRes.Value!.PublishingCycleId, radiusIds);
        Assert.Equal(0, radiusMeta.UnmappedOnCurrentPageCount);
        Assert.True(radiusMeta.PrivateLocationMatchesCount >= 7);

        // Explicit PublicOnly mode excludes all private & inactive loads
        var (publicOnlyItems, publicOnlyMeta) = await query.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(LocationVisibility: "PublicOnly", PageSize: 100),
            null, null, vis, ct);
        var publicOnlyIds = publicOnlyItems.Select(x => x.PublishingCycleId).ToHashSet();
        Assert.Contains(pubRes.Value!.PublishingCycleId, publicOnlyIds);
        Assert.Contains(pubOrigPrivDest.Value!.PublishingCycleId, publicOnlyIds);
        Assert.Contains(hubLoadRes.Value!.PublishingCycleId, publicOnlyIds);
        Assert.DoesNotContain(privRes.Value!.PublishingCycleId, publicOnlyIds);
        Assert.DoesNotContain(invNearRes.Value!.PublishingCycleId, publicOnlyIds);
        Assert.DoesNotContain(suspendedRes.Value!.PublishingCycleId, publicOnlyIds);
        Assert.Equal(0, publicOnlyMeta.UnmappedOnCurrentPageCount);
        Assert.Equal(radiusMeta.PrivateLocationMatchesCount, publicOnlyMeta.PrivateLocationMatchesCount);

        var pubItem = Assert.Single(radiusItems, x => x.PublishingCycleId == pubRes.Value.PublishingCycleId);
        Assert.NotEqual(999.99m, pubItem.EstimatedDistanceKm);
        Assert.Null(pubItem.EstimatedDurationMinutes);
        var mixedItem = Assert.Single(radiusItems, x => x.PublishingCycleId == pubOrigPrivDest.Value.PublishingCycleId);
        Assert.Null(mixedItem.EstimatedDistanceKm);
        Assert.Null(mixedItem.EstimatedDurationMinutes);

        // Details endpoint suppresses private distance/duration, hides old closed cycle, and enforces audience
        var privDetails = await query.GetPublishedLoadDetailsAsync(privRes.Value.PublishingCycleId, vis, ct);
        Assert.NotNull(privDetails);
        Assert.True(privDetails.OriginIsPrivateLocation);
        Assert.Null(privDetails.EstimatedDistanceKm);
        Assert.Null(privDetails.EstimatedDurationMinutes);
        Assert.Null(await query.GetPublishedLoadDetailsAsync(suspendedRes.Value!.PublishingCycleId, vis, ct));

        var driverOnlyRes = await coordinator.PublishCycleAsync(MakeCmd(
            "TEST-P01A-DRV",
            Stop("Pickup", 1, cityA.RegionId, cityA.CityId, null, cityA.CenterLatitude, cityA.CenterLongitude),
            Stop("Dropoff", 2, cityB.RegionId, cityB.CityId, null, cityB.CenterLatitude, cityB.CenterLongitude),
            new DateTimeOffset(2026, 12, 28, 6, 0, 0, TimeSpan.Zero),
            new DateTimeOffset(2026, 12, 28, 8, 0, 0, TimeSpan.Zero),
            privateDistanceKm: 300.00m,
            privateDurationMin: 200,
            audience: "IndependentDriversOnly"), ct);
        Assert.True(driverOnlyRes.IsSuccess);
        Assert.Null(await query.GetPublishedLoadDetailsAsync(driverOnlyRes.Value!.PublishingCycleId, vis, ct));

        // PrivateOnly independence: identical count & IDs regardless of spatial query params
        var (privOnlyA, privMetaA) = await query.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(LocationVisibility: "PrivateOnly", PageSize: 100),
            null, null, vis, ct);
        var (privOnlyB, privMetaB) = await query.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(LocationVisibility: "PrivateOnly", NearLatitude: 12.0m, NearLongitude: 45.0m, RadiusKm: 25m, PageSize: 100),
            null, null, vis, ct);
        Assert.Equal(privMetaA.TotalCount, privMetaB.TotalCount);
        Assert.Equal(privOnlyA.Select(x => x.PublishingCycleId), privOnlyB.Select(x => x.PublishingCycleId));
        Assert.Equal(privOnlyA.Count, privMetaA.UnmappedOnCurrentPageCount);

        // Private-coordinate mutation invariance: near vs far private pins produce identical public projection
        var invNearDto = Assert.Single(privOnlyA, x => x.PublishingCycleId == invNearRes.Value.PublishingCycleId);
        var invFarDto = Assert.Single(privOnlyA, x => x.PublishingCycleId == invFarRes.Value.PublishingCycleId);
        Assert.Equal(invNearDto.OriginIsPrivateLocation, invFarDto.OriginIsPrivateLocation);
        Assert.Equal(invNearDto.DestinationIsPrivateLocation, invFarDto.DestinationIsPrivateLocation);
        Assert.Null(invNearDto.EstimatedDistanceKm);
        Assert.Null(invFarDto.EstimatedDistanceKm);
        Assert.Null(invNearDto.EstimatedDurationMinutes);
        Assert.Null(invFarDto.EstimatedDurationMinutes);
        Assert.Equal(invNearDto.OriginDisplayAr, invFarDto.OriginDisplayAr);
        Assert.Equal(invNearDto.DestinationDisplayAr, invFarDto.DestinationDisplayAr);

        // PickupDate timezone boundary (Asia/Aden UTC+3)
        var (day28Items, _) = await query.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(PickupDate: new DateOnly(2026, 12, 28), PageSize: 100),
            null, null, vis, ct);
        var day28Ids = day28Items.Select(x => x.PublishingCycleId).ToHashSet();
        Assert.Contains(pubRes.Value.PublishingCycleId, day28Ids);                // 00:30 local on Dec 28
        Assert.Contains(exactStartZeroWidthRes.Value!.PublishingCycleId, day28Ids); // exactly 00:00 local Dec 28 (inclusive)
        Assert.DoesNotContain(privRes.Value.PublishingCycleId, day28Ids);         // ended exactly 00:00 local Dec 28 (exclusive)
        Assert.DoesNotContain(nextDayStartZeroWidthRes.Value!.PublishingCycleId, day28Ids); // exactly 00:00 local Dec 29 (exclusive)

        var (day27Items, _) = await query.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(PickupDate: new DateOnly(2026, 12, 27), PageSize: 100),
            null, null, vis, ct);
        var day27Ids = day27Items.Select(x => x.PublishingCycleId).ToHashSet();
        Assert.Contains(privRes.Value.PublishingCycleId, day27Ids);       // Region-only, 23:00-00:00 local Dec 27
        Assert.DoesNotContain(pubRes.Value.PublishingCycleId, day27Ids);  // starts 00:30 local Dec 28
        Assert.DoesNotContain(exactStartZeroWidthRes.Value.PublishingCycleId, day27Ids); // starts 00:00 local Dec 28

        // Deterministic sort tie-breaker when PublishedAtUtc is strictly equal
        var (allItems, _) = await query.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(Page: 1, PageSize: 100), null, null, vis, ct);
        var sameTimestampPair = allItems
            .Where(x => x.PublishingCycleId == pubRes.Value.PublishingCycleId || x.PublishingCycleId == privRes.Value.PublishingCycleId)
            .ToList();
        Assert.Equal(2, sameTimestampPair.Count);
        Assert.Equal(sameTimestampPair[0].PublishedAtUtc, sameTimestampPair[1].PublishedAtUtc);
        Assert.True(string.Compare(
            sameTimestampPair[0].PublishingCycleId.ToString("D"),
            sameTimestampPair[1].PublishingCycleId.ToString("D"),
            StringComparison.OrdinalIgnoreCase) > 0);

        // Live catalog revocation checks (inside SAME rolled-back transaction — zero DB side effects!):
        // (a) Revoke origin LogisticsHub -> MUST stop using hub immediately, safely fall back to its valid declared City centroid!
        await mktDb.Database.ExecuteSqlAsync(
            $"UPDATE administration.logistics_hubs SET is_active = false WHERE hub_id = {verifiedHub.HubId}", ct);
        var hubDetailsAfterHubRevoked = await query.GetPublishedLoadDetailsAsync(hubLoadRes.Value.PublishingCycleId, vis, ct);
        Assert.NotNull(hubDetailsAfterHubRevoked);
        Assert.Equal(LoadPublicSearchIndex.AnchorVerifiedCity, hubDetailsAfterHubRevoked.OriginAnchorSource);
        Assert.False(hubDetailsAfterHubRevoked.OriginIsPrivateLocation);
        Assert.NotNull(hubDetailsAfterHubRevoked.EstimatedDistanceKm);
        var (revokedHubFilterItems, _) = await query.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(OriginHubId: verifiedHub.HubId, PageSize: 100), null, null, vis, ct);
        Assert.DoesNotContain(hubLoadRes.Value.PublishingCycleId, revokedHubFilterItems.Select(x => x.PublishingCycleId));

        // (b) Revoke destination cityB -> MUST immediately drop public distance to NULL while origin remains public!
        await mktDb.Database.ExecuteSqlAsync(
            $"UPDATE administration.cities SET verification_status = 'NeedsReview' WHERE city_id = {cityB.CityId}", ct);
        var pubAfterDestRevoked = await query.GetPublishedLoadDetailsAsync(pubRes.Value.PublishingCycleId, vis, ct);
        Assert.NotNull(pubAfterDestRevoked);
        Assert.False(pubAfterDestRevoked.OriginIsPrivateLocation);
        Assert.True(pubAfterDestRevoked.DestinationIsPrivateLocation);
        Assert.Null(pubAfterDestRevoked.EstimatedDistanceKm);

        // (c) Deactivate parent Region of cityA -> MUST immediately drop cityA loads to AnchorNone (PrivateOnly, excluded from radius & PublicOnly)!
        await mktDb.Database.ExecuteSqlAsync(
            $"UPDATE administration.regions SET is_active = false WHERE region_id = {cityA.RegionId}", ct);
        var pubAfterRegionRevoked = await query.GetPublishedLoadDetailsAsync(pubRes.Value.PublishingCycleId, vis, ct);
        Assert.NotNull(pubAfterRegionRevoked);
        Assert.True(pubAfterRegionRevoked.OriginIsPrivateLocation);
        Assert.Equal(LoadPublicSearchIndex.AnchorNone, pubAfterRegionRevoked.OriginAnchorSource);
        Assert.Null(pubAfterRegionRevoked.EstimatedDistanceKm);
        var (radiusAfterRegionRevoked, _) = await query.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(NearLatitude: cityA.CenterLatitude, NearLongitude: cityA.CenterLongitude, RadiusKm: 25m, PageSize: 100),
            null, null, vis, ct);
        Assert.DoesNotContain(pubRes.Value.PublishingCycleId, radiusAfterRegionRevoked.Select(x => x.PublishingCycleId));

        // (d) Restore region & hub and deactivate parent Country -> MUST also immediately drop to AnchorNone!
        await mktDb.Database.ExecuteSqlAsync(
            $"UPDATE administration.regions SET is_active = true WHERE region_id = {cityA.RegionId}", ct);
        await mktDb.Database.ExecuteSqlAsync(
            $"UPDATE administration.countries SET is_active = false WHERE country_id = (SELECT country_id FROM administration.regions WHERE region_id = {cityA.RegionId})", ct);
        var pubAfterCountryRevoked = await query.GetPublishedLoadDetailsAsync(pubRes.Value.PublishingCycleId, vis, ct);
        Assert.NotNull(pubAfterCountryRevoked);
        Assert.True(pubAfterCountryRevoked.OriginIsPrivateLocation);
        Assert.Equal(LoadPublicSearchIndex.AnchorNone, pubAfterCountryRevoked.OriginAnchorSource);

        // Immutability trigger on load_publishing_snapshots MUST remain active and block UPDATE (parameterized — zero EF1002!)
        var targetCycleId = pubRes.Value.PublishingCycleId;
        await Assert.ThrowsAsync<Npgsql.PostgresException>(async () =>
            await mktDb.Database.ExecuteSqlAsync(
                $"UPDATE marketplace.load_publishing_snapshots SET public_load_number = 'HACKED' WHERE publishing_cycle_id = {targetCycleId}", ct));

        await tx.RollbackAsync(ct);
    }

    private static string? ResolveTestConnectionString()
    {
        var config = new ConfigurationBuilder()
            .AddEnvironmentVariables()
            .AddUserSecrets("6c2d97f1-99f5-4f72-90bf-3ad42c1a8ad9")
            .AddUserSecrets("hamoola-api-dev-secrets")
            .Build();
        return config["Database:ConnectionString"] ?? config["ConnectionStrings:DefaultConnection"];
    }
}
