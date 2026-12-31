using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Countries;
using Hamoola.Modules.Administration.Application.Features.Geography.Hubs;
using Hamoola.Modules.Administration.Application.Features.Geography.Regions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Suggestions;
using Hamoola.Modules.Administration.Domain.Geography;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Hamoola.UnitTests.Geography;

/// <summary>
/// Phase 2 verification tests covering Geography governance rules, LogisticsHubAccessPoint (1:N),
/// ExactPin without mandatory RegionId, and strict parent/country suggestion checks.
/// </summary>
public sealed class Phase2GeographyAndAccessPointsTests
{
    private sealed class FakeActor(Guid userId, string role) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => userId;
        public string? ActivePortal => "AdminWeb";
        public string? AccountType => null;
        public string? ActorRole => role;
        public string? SessionId => "test-session";
        public IReadOnlyCollection<string> Roles { get; } = [role];
        public bool IsInRole(string r) => string.Equals(role, r, StringComparison.OrdinalIgnoreCase);
        public bool IsInAnyRole(params string[] roles) => roles.Any(IsInRole);
    }

    private sealed class FakeSpatialQuery : ISpatialValidationQuery
    {
        public Task<SpatialValidationResult> ValidateCoordinatesAsync(
            Guid countryId, Guid regionId, decimal latitude, decimal longitude, string targetEntityKind, CancellationToken ct = default)
            => Task.FromResult(new SpatialValidationResult(false, false, null, null, "Verified", null, null, null, null, null, null, null, null));

        public Task<PublicSpatialResolveDto> ResolveCoordinatesAsync(decimal latitude, decimal longitude, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<Guid?> FindMatchingGeoSuggestionAsync(
            Guid countryId, Guid parentRegionId, Guid? parentCityId, string targetLevel, string normalizedText,
            decimal latitude, decimal longitude, double maxDistanceMeters, CancellationToken ct = default,
            string? normalizedPendingParentCityName = null)
            => Task.FromResult<Guid?>(null);

        public Task ExecuteInTransactionAsync(string boundaryLockKey, Func<CancellationToken, Task> action, CancellationToken ct = default)
            => action(ct);

        public Task<string?> GetSimplifiedBoundaryGeoJsonAsync(string targetLevel, Guid targetId, CancellationToken ct = default)
            => Task.FromResult<string?>(null);
    }

    private sealed class ExactPinGeoReader(
        Guid hubId,
        Guid accessPointId,
        Guid regionId,
        Guid countryId) : IGeographyReferenceReader
    {
        public Task<GeoRegionSummary?> GetVerifiedRegionAsync(Guid id, CancellationToken ct = default)
            => id == regionId
                ? Task.FromResult<GeoRegionSummary?>(new GeoRegionSummary(regionId, countryId, "YE", "اليمن", "Yemen", null, 1, "أمانة العاصمة", "Amanat Al Asimah", null, null))
                : Task.FromResult<GeoRegionSummary?>(null);

        public Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default)
            => Task.FromResult<GeoCitySummary?>(null);

        public Task<GeoDistrictSummary?> GetVerifiedDistrictAsync(Guid districtId, CancellationToken ct = default)
            => Task.FromResult<GeoDistrictSummary?>(null);

        public Task<GeoLogisticsHubSummary?> GetVerifiedLogisticsHubAsync(Guid id, CancellationToken ct = default)
            => id == hubId
                ? Task.FromResult<GeoLogisticsHubSummary?>(new GeoLogisticsHubSummary(hubId, regionId, null, "Port", "ميناء عدن", "Aden Port", 12.785m, 44.996m))
                : Task.FromResult<GeoLogisticsHubSummary?>(null);

        public Task<GeoLogisticsHubAccessPointSummary?> GetVerifiedLogisticsHubAccessPointAsync(Guid id, CancellationToken ct = default)
            => id == accessPointId
                ? Task.FromResult<GeoLogisticsHubAccessPointSummary?>(new GeoLogisticsHubAccessPointSummary(accessPointId, hubId, "CargoGate", "بوابة الشاحنات الشرقية", "East Cargo Gate", 12.788m, 44.999m, true))
                : Task.FromResult<GeoLogisticsHubAccessPointSummary?>(null);

        public Task<IReadOnlyList<Guid>> ExpandRegionHierarchyIdsAsync(Guid id, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<Guid>>([id]);
        public Task<bool> IsActiveCurrencyAsync(string currencyCode, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<CatalogCargoCategorySummary?> GetActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default) => Task.FromResult<CatalogCargoCategorySummary?>(null);
        public Task<CatalogCargoItemTypeSummary?> GetActiveCargoItemTypeAsync(Guid itemTypeId, CancellationToken ct = default) => Task.FromResult<CatalogCargoItemTypeSummary?>(null);
        public Task<bool> IsActiveCargoItemTypeForCategoryAsync(Guid itemTypeId, Guid categoryId, bool commercialEligible, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsCargoCategoryEligibleAsync(Guid categoryId, bool commercialEligible, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsActiveTruckSpecAsync(Guid truckTypeId, Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> DoesTruckSpecRequireTemperatureAsync(Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default) => Task.FromResult(false);
        public Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetActiveHandlingRequirementsAsync(IReadOnlyCollection<Guid> requirementIds, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<CatalogHandlingRequirementSummary>>([]);
        public Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetMandatoryHandlingRequirementsForSpecAsync(Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<CatalogHandlingRequirementSummary>>([]);
        public Task<bool> IsActiveVehiclePresetAsync(Guid presetId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsActiveWeightUnitAsync(Guid unitId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<CatalogPackagingUnitSummary?> GetActivePackagingUnitAsync(Guid packagingUnitId, CancellationToken ct = default) => Task.FromResult<CatalogPackagingUnitSummary?>(null);
        public Task<CatalogDocumentTypeSummary?> GetActiveDocumentTypeAsync(Guid documentTypeId, CancellationToken ct = default) => Task.FromResult<CatalogDocumentTypeSummary?>(null);
    }

    private static string ResolveConnectionString()
    {
        var config = new ConfigurationBuilder()
            .AddUserSecrets("6c2d97f1-99f5-4f72-90bf-3ad42c1a8ad9")
            .AddEnvironmentVariables()
            .Build();
        return config["Database:ConnectionString"]
            ?? config.GetConnectionString("DefaultConnection")
            ?? Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
            ?? throw new InvalidOperationException("Database connection string not found for tests.");
    }

    private static AdministrationDbContext CreateAdminDb(string connectionString)
    {
        var options = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(connectionString, npgsql => npgsql.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        return new AdministrationDbContext(options);
    }

    [Fact]
    public async Task LoadLocationResolver_AllowsExactPinWithoutRegionId()
    {
        var reader = new ExactPinGeoReader(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var resolver = new LoadLocationResolver(reader);

        var result = await resolver.ResolveStopsAsync(Guid.CreateVersion7(), [
            new UpsertLoadLocationItem("Pickup", 1, RegionId: null, Latitude: 15.3694m, Longitude: 44.1910m, CoordinatePrecision: "ExactPin"),
            new UpsertLoadLocationItem("Dropoff", 2, RegionId: null, Latitude: 12.7855m, Longitude: 45.0187m, CoordinatePrecision: "ExactPin"),
        ], CancellationToken.None);

        Assert.True(result.IsSuccess);
        Assert.Equal(2, result.Value!.Count);
        Assert.All(result.Value!, b =>
        {
            Assert.Null(b.Entity.RegionId);
            Assert.Null(b.Snapshot.RegionId);
            Assert.Equal("ExactPin", b.Entity.CoordinatePrecision);
        });
    }

    [Fact]
    public async Task LoadLocationResolver_ValidatesAccessPointBelongsToSelectedHub()
    {
        var hubId = Guid.CreateVersion7();
        var otherHubId = Guid.CreateVersion7();
        var apId = Guid.CreateVersion7();
        var regionId = Guid.CreateVersion7();
        var countryId = Guid.CreateVersion7();

        var resolver = new LoadLocationResolver(new ExactPinGeoReader(hubId, apId, regionId, countryId));

        var missingHub = await resolver.ResolveStopsAsync(Guid.CreateVersion7(), [
            new UpsertLoadLocationItem("Pickup", 1, regionId, LogisticsHubId: null, LogisticsHubAccessPointId: apId, Latitude: 12.788m, Longitude: 44.999m, CoordinatePrecision: "ExactPin"),
            new UpsertLoadLocationItem("Dropoff", 2, RegionId: null, Latitude: 15.3694m, Longitude: 44.1910m, CoordinatePrecision: "ExactPin"),
        ], CancellationToken.None);
        Assert.False(missingHub.IsSuccess);
        Assert.Equal("TransportRequests.Locations.AccessPointRequiresHub", missingHub.Error!.Code);

        var valid = await resolver.ResolveStopsAsync(Guid.CreateVersion7(), [
            new UpsertLoadLocationItem("Pickup", 1, regionId, LogisticsHubId: hubId, LogisticsHubAccessPointId: apId),
            new UpsertLoadLocationItem("Dropoff", 2, RegionId: null, Latitude: 15.3694m, Longitude: 44.1910m, CoordinatePrecision: "ExactPin"),
        ], CancellationToken.None);
        Assert.True(valid.IsSuccess);
        Assert.Equal(apId, valid.Value![0].Entity.LogisticsHubAccessPointId);
        Assert.Equal("بوابة الشاحنات الشرقية", valid.Value![0].Snapshot.AccessPointNameAr);
        Assert.Equal("CargoGate", valid.Value![0].Snapshot.AccessPointKind);

        var mismatchHub = await resolver.ResolveStopsAsync(Guid.CreateVersion7(), [
            new UpsertLoadLocationItem("Pickup", 1, regionId, LogisticsHubId: otherHubId, LogisticsHubAccessPointId: apId),
            new UpsertLoadLocationItem("Dropoff", 2, RegionId: null, Latitude: 15.3694m, Longitude: 44.1910m, CoordinatePrecision: "ExactPin"),
        ], CancellationToken.None);
        Assert.False(mismatchHub.IsSuccess);
    }

    [Fact]
    public async Task Administration_GovernanceAndAccessPoints_WorkInsideRolledBackTransaction()
    {
        var cs = ResolveConnectionString();
        await using var db = CreateAdminDb(cs);
        await using var tx = await db.Database.BeginTransactionAsync();

        var actor = new FakeActor(Guid.CreateVersion7(), HamoolaActorRoles.SuperAdmin);
        var guard = new GeographyAccessGuard(actor);
        var support = new CatalogMutationSupport(db, actor);
        var countriesSvc = new CountriesService(db, guard, support, TimeProvider.System);
        var regionsSvc = new RegionsService(db, guard, support, TimeProvider.System);
        var apSvc = new LogisticsHubAccessPointsService(db, guard, support, TimeProvider.System);
        var sugSvc = new CustomLocationSuggestionsService(db, guard, support, new FakeSpatialQuery(), actor, TimeProvider.System);

        // 1. Country created without explicit status defaults to NeedsReview (no implicit Verified)
        var countryRes = await countriesSvc.CreateAsync(new CountryUpsertRequest(
            "ZZ", "ZZZ", "+999", "دولة اختبار", "Testland", 999), CancellationToken.None);
        Assert.True(countryRes.IsSuccess, countryRes.Error?.Code);
        Assert.Equal("NeedsReview", countryRes.Value!.VerificationStatus);

        // 2. L1 Region also defaults to NeedsReview
        var l1Res = await regionsSvc.CreateAsync(new RegionUpsertRequest(
            countryRes.Value.CountryId, "منطقة اختبار", "Test Region", 1), CancellationToken.None);
        Assert.True(l1Res.IsSuccess, l1Res.Error?.Code);
        Assert.Equal("NeedsReview", l1Res.Value!.VerificationStatus);

        // 3. L2 Region blocked because country has no SecondaryRegionLabelAr/En
        var l2Blocked = await regionsSvc.CreateAsync(new RegionUpsertRequest(
            countryRes.Value.CountryId, "منطقة فرعية", "Sub Region", 2, ParentRegionId: l1Res.Value.RegionId), CancellationToken.None);
        Assert.False(l2Blocked.IsSuccess);
        Assert.Equal("Administration.Geography.Regions.SecondaryLevelDisabled", l2Blocked.Error!.Code);

        // 4. LogisticsHubAccessPoint starts NeedsReview and enforces max 1 active primary per hub
        var hub = LogisticsHub.Create(
            l1Res.Value.RegionId, null, "Port", "ميناء اختبار", "Test Port",
            12.785m, 44.996m, 5.0m, 1, DateTimeOffset.UtcNow, verificationStatus: "Verified");
        db.LogisticsHubs.Add(hub);
        await db.SaveChangesAsync();

        var ap1 = await apSvc.CreateAsync(hub.HubId, new LogisticsHubAccessPointUpsertRequest(
            "MainGate", "البوابة الرئيسية", "Main Gate", 12.7851m, 44.9961m, IsPrimary: true), CancellationToken.None);
        Assert.True(ap1.IsSuccess, ap1.Error?.Code);
        Assert.Equal("NeedsReview", ap1.Value!.VerificationStatus);
        Assert.True(ap1.Value.IsPrimary);

        var ap2 = await apSvc.CreateAsync(hub.HubId, new LogisticsHubAccessPointUpsertRequest(
            "CargoGate", "بوابة الشاحنات", "Cargo Gate", 12.7859m, 44.9969m, IsPrimary: true), CancellationToken.None);
        Assert.True(ap2.IsSuccess, ap2.Error?.Code);
        var listed = await apSvc.ListByHubAsync(hub.HubId, CancellationToken.None);
        Assert.Equal(1, listed.Value!.Count(x => x.IsPrimary && x.IsActive));
        Assert.Equal(ap2.Value.AccessPointId, listed.Value!.Single(x => x.IsPrimary && x.IsActive).AccessPointId);

        // 5. Suggestion PromoteAsync blocks cross-country Region mismatch
        var otherCountry = Country.Create("YY", "YYY", "+998", "دولة أخرى", "Otherland", 998, DateTimeOffset.UtcNow);
        var otherRegion = Region.Create(otherCountry.CountryId, "منطقة أخرى", "Other Region", 1, DateTimeOffset.UtcNow);
        db.Countries.Add(otherCountry);
        db.Regions.Add(otherRegion);
        var sug = CustomLocationSuggestion.CreatePending(
            countryRes.Value.CountryId, l1Res.Value.RegionId, null, "City", "قرية اختبار", null, null, DateTimeOffset.UtcNow);
        db.CustomLocationSuggestions.Add(sug);
        await db.SaveChangesAsync();

        var crossPromote = await sugSvc.PromoteAsync(sug.SuggestionId, new PromoteCustomSuggestionRequest(
            "City", otherRegion.RegionId, null, null, "TownOrVillage", null,
            "قرية اختبار", "Test Village", 15.0m, 44.0m, 5.0m, "test"), CancellationToken.None);
        Assert.False(crossPromote.IsSuccess);
        Assert.Equal("Administration.Geography.Suggestions.CountryMismatch", crossPromote.Error!.Code);

        await tx.RollbackAsync();
    }
}
