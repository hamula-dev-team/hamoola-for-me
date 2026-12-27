using System.Text.Json;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Hamoola.UnitTests.Vehicles;

public sealed class Phase3VehiclesAndHandlingTests
{
    private sealed class ProjectionCatalog(
        Guid bodyId,
        Guid trailerId,
        Guid reqId) : ICatalogDisplayReader
    {
        public Task<CatalogDisplayLabelsDto> GetDisplayLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<PublicCatalogLabels> GetPublicLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => Task.FromResult(new PublicCatalogLabels(
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName> { [bodyId] = new("مبرد (براد)", "Reefer") },
                new Dictionary<Guid, CatalogDisplayName> { [trailerId] = new("مقطورة براد", "Reefer Semi-Trailer") },
                new Dictionary<Guid, CatalogDisplayName> { [reqId] = new("تبريد مسبق قبل الوصول", "Pre-Cooling Required") }));
    }

    private sealed class HandlingStubGeoReader(
        Guid bodyReeferId,
        Guid trailerChassisId,
        Guid reqTwistLocksId,
        Guid reqOtherId) : IGeographyReferenceReader
    {
        private readonly CatalogHandlingRequirementSummary _twistLocks = new(
            reqTwistLocksId, "TWIST_LOCKS", "أقفال حاويات", "Twist-Locks",
            false, false, false, [], [trailerChassisId], [], [trailerChassisId]);

        private readonly CatalogHandlingRequirementSummary _other = new(
            reqOtherId, "OTHER", "أخرى", "Other",
            true, true, true, [], [], [], []);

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
        public Task<bool> DoesTruckSpecRequireTemperatureAsync(Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default)
            => Task.FromResult(bodyTypeId == bodyReeferId);
        public Task<bool> IsActiveVehiclePresetAsync(Guid presetId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsActiveWeightUnitAsync(Guid unitId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<CatalogPackagingUnitSummary?> GetActivePackagingUnitAsync(Guid packagingUnitId, CancellationToken ct = default) => Task.FromResult<CatalogPackagingUnitSummary?>(null);
        public Task<CatalogDocumentTypeSummary?> GetActiveDocumentTypeAsync(Guid documentTypeId, CancellationToken ct = default) => Task.FromResult<CatalogDocumentTypeSummary?>(null);

        public Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetActiveHandlingRequirementsAsync(
            IReadOnlyCollection<Guid> requirementIds,
            CancellationToken ct = default)
        {
            var all = new[] { _twistLocks, _other };
            return Task.FromResult<IReadOnlyList<CatalogHandlingRequirementSummary>>(
                all.Where(x => requirementIds.Contains(x.RequirementId)).ToList());
        }

        public Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetMandatoryHandlingRequirementsForSpecAsync(
            Guid? bodyTypeId,
            Guid? trailerTypeId,
            CancellationToken ct = default)
        {
            return Task.FromResult<IReadOnlyList<CatalogHandlingRequirementSummary>>(
                trailerTypeId == trailerChassisId ? [_twistLocks] : []);
        }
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

    [Fact]
    public async Task PostgreSql_TruckSpecPairing_TrailerTemp_And_MandatoryHandling_AreEnforced()
    {
        var options = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(ResolveConnectionString(), npgsql => npgsql.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new AdministrationDbContext(options);
        var reader = new GeographyReferenceReader(db);

        var dynaId = await db.TruckTypes.AsNoTracking().Where(t => t.Code == "DYNA").Select(t => t.TruckTypeId).SingleAsync();
        var tractorId = await db.TruckTypes.AsNoTracking().Where(t => t.Code == "TRACTOR_HEAD").Select(t => t.TruckTypeId).SingleAsync();
        var otherTruckId = await db.TruckTypes.AsNoTracking().Where(t => t.Code == "OTHER").Select(t => t.TruckTypeId).SingleAsync();
        var reeferBodyId = await db.BodyTypes.AsNoTracking().Where(b => b.Code == "REEFER").Select(b => b.BodyTypeId).SingleAsync();
        var semiReeferId = await db.TrailerTypes.AsNoTracking().Where(t => t.Code == "SEMI_REEFER").Select(t => t.TrailerTypeId).SingleAsync();
        var semiFlatbedId = await db.TrailerTypes.AsNoTracking().Where(t => t.Code == "SEMI_FLATBED_40").Select(t => t.TrailerTypeId).SingleAsync();
        var containerChassisId = await db.TrailerTypes.AsNoTracking().Where(t => t.Code == "CONTAINER_CHASSIS").Select(t => t.TrailerTypeId).SingleAsync();

        // Structural category pairing checks
        Assert.True(await reader.IsActiveTruckSpecAsync(dynaId, reeferBodyId, null));
        Assert.False(await reader.IsActiveTruckSpecAsync(dynaId, null, semiReeferId));
        Assert.False(await reader.IsActiveTruckSpecAsync(dynaId, reeferBodyId, semiReeferId));
        Assert.True(await reader.IsActiveTruckSpecAsync(tractorId, null, semiReeferId));
        Assert.False(await reader.IsActiveTruckSpecAsync(tractorId, reeferBodyId, null));
        Assert.False(await reader.IsActiveTruckSpecAsync(otherTruckId, reeferBodyId, null));

        // Detached trailer explicit temperature check
        Assert.True(await reader.DoesTruckSpecRequireTemperatureAsync(null, semiReeferId));
        Assert.False(await reader.DoesTruckSpecRequireTemperatureAsync(null, semiFlatbedId));

        // Auto-mandatory handling checks (Option B)
        var reeferTrailerMandatory = await reader.GetMandatoryHandlingRequirementsForSpecAsync(null, semiReeferId);
        Assert.Contains(reeferTrailerMandatory, r => r.Code == "PRE_COOLING");

        var containerMandatory = await reader.GetMandatoryHandlingRequirementsForSpecAsync(null, containerChassisId);
        Assert.Contains(containerMandatory, r => r.Code == "TWIST_LOCKS");
    }

    [Fact]
    public async Task BuildValidatedHandlingRequirements_AutoAttachesMandatory_RejectsIncompatible_And_EnforcesOtherDescription()
    {
        var loadId = Guid.CreateVersion7();
        var bodyReeferId = Guid.CreateVersion7();
        var trailerChassisId = Guid.CreateVersion7();
        var twistLocksId = Guid.CreateVersion7();
        var otherId = Guid.CreateVersion7();
        var geo = new HandlingStubGeoReader(bodyReeferId, trailerChassisId, twistLocksId, otherId);
        var now = DateTimeOffset.UtcNow;

        // 1) Auto-attaches TWIST_LOCKS when selecting CONTAINER_CHASSIS even if omitted
        var autoRes = await LoadDraftsService.BuildValidatedHandlingRequirementsAsync(
            loadId, [], null, trailerChassisId, geo, isPublish: true, now, CancellationToken.None);
        Assert.True(autoRes.IsSuccess);
        Assert.Contains(autoRes.Value!.Entities, e => e.RequirementId == twistLocksId && e.IsMandatory);

        // 2) Rejects TWIST_LOCKS on REEFER rigid body
        var incompatRes = await LoadDraftsService.BuildValidatedHandlingRequirementsAsync(
            loadId, [new UpsertLoadHandlingRequirementItem(twistLocksId, true)], bodyReeferId, null, geo, isPublish: false, now, CancellationToken.None);
        Assert.False(incompatRes.IsSuccess);
        Assert.Equal("TransportRequests.Loads.HandlingRequirementIncompatible", incompatRes.Error!.Code);

        // 3) Rejects OTHER without custom description on publish
        var otherRes = await LoadDraftsService.BuildValidatedHandlingRequirementsAsync(
            loadId, [new UpsertLoadHandlingRequirementItem(otherId, true, "  ")], bodyReeferId, null, geo, isPublish: true, now, CancellationToken.None);
        Assert.False(otherRes.IsSuccess);
        Assert.Equal("TransportRequests.Loads.HandlingCustomDescriptionRequired", otherRes.Error!.Code);
    }

    [Fact]
    public async Task MarketplacePublicProjection_ProjectsEquipmentTempPermitAndCatalogHandlingNamesOnly()
    {
        var bodyId = Guid.CreateVersion7();
        var trailerId = Guid.CreateVersion7();
        var reqId = Guid.CreateVersion7();
        var payload = JsonSerializer.Serialize(new
        {
            handlingRequirements = new[]
            {
                new { requirementId = reqId, isMandatory = true, nameAr = "SPOOFED_NAME", nameEn = "SPOOFED_EN" },
            },
        });

        var source = new MarketplacePublicSource(
            Guid.CreateVersion7(), Guid.CreateVersion7(), "LD-P3-001", "OpenBidding", "AllProviders",
            "YER", 100000m, 12000m, 40m, Guid.CreateVersion7(), Guid.CreateVersion7(),
            new PublicStopReference(1, "Pickup", null, null, null),
            new PublicStopReference(2, "Dropoff", null, null, null),
            2, DateTimeOffset.UtcNow.AddDays(1), DateTimeOffset.UtcNow.AddDays(2),
            DateTimeOffset.UtcNow, DateTimeOffset.UtcNow.AddHours(12), null, payload,
            null, null,
            bodyId, trailerId, -18m, -12m, "Continuous", true);

        var projected = await MarketplacePublicProjection.ProjectAsync([source], new ProjectionCatalog(bodyId, trailerId, reqId), CancellationToken.None);
        var dto = Assert.Single(projected);

        Assert.Equal("Reefer Semi-Trailer", dto.TrailerType?.En);
        Assert.Equal("Reefer", dto.BodyType?.En);
        Assert.Equal(-18m, dto.RequiredTempMinC);
        Assert.Equal(-12m, dto.RequiredTempMaxC);
        Assert.Equal("Continuous", dto.TempControlMode);
        Assert.True(dto.RequiresSpecialPermit);
        var hr = Assert.Single(dto.HandlingRequirements!);
        Assert.Equal("Pre-Cooling Required", hr.DisplayEn);
        Assert.True(hr.IsMandatory);
    }
}
