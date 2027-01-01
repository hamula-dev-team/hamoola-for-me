using System.Text.Json;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Suggestions;
using Hamoola.Modules.Administration.Application.Features.Governance;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Publishing;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Application.Features.Outbox;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using Xunit;

namespace Hamoola.UnitTests.TransportRequests;

/// <summary>
/// Real cross-module PostgreSQL integration test exercising the complete location suggestion pipeline:
/// CustomLocationSuggestionIngestionService (direct submit + retry) -> LoadDraftsService (save &amp; restore)
/// -> PublishLoadService.PublishAsync -> TransportRequestsOutboxDispatcher -> CloseBiddingAsync
/// -> PublishLoadService.RepublishAsync -> TransportRequestsOutboxDispatcher.
/// Verifies OccurrenceCount remains 1 and private warehouse coordinates never leak to Outbox or Administration.
/// </summary>
public sealed class Task1ALocationSuggestionPipelineIntegrationTests
{
    private sealed class TestActorContext(Guid userId, Guid accountId, string role, string accountType)
        : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => accountId;
        public string? ActorRole => role;
        public string? AccountType => accountType;
        public string? VerificationStatus => "VERIFIED";
    }

    private sealed class PermissiveShipperGate : IShipperVerificationGate
    {
        public Task<Result> EnsureCanPublishLoadAsync(Guid actorUserId, Guid ownerAccountId, CancellationToken ct = default)
            => Task.FromResult(Result.Success());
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

    private sealed class StubAccountDisplayReader : IAccountDisplayReader
    {
        public Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(
            IReadOnlyCollection<Guid> accountIds,
            CancellationToken ct = default)
        {
            var dict = accountIds.Distinct().ToDictionary(
                id => id,
                id => new AccountDisplaySummary(id, $"Test-{id.ToString("N")[..6]}", null, true));
            return Task.FromResult<IReadOnlyDictionary<Guid, AccountDisplaySummary>>(dict);
        }
    }

    private sealed class NullAttachmentStorage : ILoadAttachmentStorage
    {
        public Task<StoredAttachmentObject> SaveAsync(Guid loadId, Guid attachmentId, string fileExtension, byte[] content, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<Stream?> OpenReadAsync(string bucket, string objectKey, CancellationToken ct = default)
            => Task.FromResult<Stream?>(null);

        public Task DeleteIfExistsAsync(string bucket, string objectKey, CancellationToken ct = default)
            => Task.CompletedTask;
    }

    private static string ResolveConnectionString()
    {
        var connStr = Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION");
        if (string.IsNullOrWhiteSpace(connStr))
        {
            var config = new ConfigurationBuilder()
                .AddUserSecrets("6c2d97f1-99f5-4f72-90bf-3ad42c1a8ad9")
                .AddEnvironmentVariables()
                .Build();
            connStr = config["Database:ConnectionString"]
                ?? config["ConnectionStrings:DefaultConnection"];
        }

        if (string.IsNullOrWhiteSpace(connStr))
        {
            throw new InvalidOperationException("Database connection string missing (set HAMOOLA_TEST_CONNECTION or API UserSecrets).");
        }

        var builder = new NpgsqlConnectionStringBuilder(connStr);
        var dbName = builder.Database;
        if (string.IsNullOrWhiteSpace(dbName)
            || (!dbName.Contains("test", StringComparison.OrdinalIgnoreCase)
                && !dbName.Contains("_tmp_", StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException(
                $"Refusing to run integration test against non-test database '{dbName ?? "<empty>"}'. Database name must contain 'test' or '_tmp_'.");
        }

        return connStr;
    }

    private static DbContextOptions<T> BuildOptions<T>(string connStr) where T : DbContext
        => new DbContextOptionsBuilder<T>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

    [Fact]
    public async Task DirectSubmit_DraftSaveRestore_RealPublish_OutboxDispatch_AndRepublish_KeepsOccurrenceCountOne_WithoutPrivateCoordLeak()
    {
        var connStr = ResolveConnectionString();
        var adminOpts = BuildOptions<AdministrationDbContext>(connStr);
        var trOpts = BuildOptions<TransportRequestsDbContext>(connStr);
        var mktOpts = BuildOptions<MarketplaceDbContext>(connStr);

        await using var adminDb = new AdministrationDbContext(adminOpts);
        await using var trDb = new TransportRequestsDbContext(trOpts);
        await using var mktDb = new MarketplaceDbContext(mktOpts);

        // Discover real active Yemen L1 cities (non-Other) and valid catalog items
        var cities = await (
            from ci in adminDb.Cities.AsNoTracking()
            join r in adminDb.Regions.AsNoTracking() on ci.RegionId equals r.RegionId
            join co in adminDb.Countries.AsNoTracking() on r.CountryId equals co.CountryId
            where ci.IsActive && !ci.IsOtherOption && r.IsActive && r.AdminLevel == 1 && co.IsoAlpha2 == "YE"
            orderby ci.CityId
            select new { ci.CityId, ci.RegionId, r.CountryId }).Take(2).ToListAsync();
        Assert.Equal(2, cities.Count);

        var pickupCity = cities[0];
        var dropoffCity = cities[1];

        var cargoCategory = await adminDb.CargoCategories.AsNoTracking()
            .Where(c => c.IsActive && !c.IsPhotoRequired && !c.IsRestrictedOrHazardous)
            .OrderBy(c => c.CargoCategoryId)
            .FirstOrDefaultAsync();
        Assert.NotNull(cargoCategory);

        var truckType = await adminDb.TruckTypes.AsNoTracking()
            .Where(t => t.IsActive)
            .OrderBy(t => t.TruckTypeId)
            .FirstOrDefaultAsync();
        Assert.NotNull(truckType);

        var pkgUnit = await adminDb.PackagingUnits.AsNoTracking()
            .Where(p => p.IsActive && !p.RequiresCustomDescription)
            .OrderBy(p => p.PackagingUnitId)
            .FirstOrDefaultAsync();
        Assert.NotNull(pkgUnit);

        var ownerUserId = Guid.Parse("20000000-0000-0000-0000-000000000001");
        var ownerAccountId = Guid.Parse("20000000-0000-0000-0000-000000000101");
        var actor = new TestActorContext(ownerUserId, ownerAccountId, HamoolaActorRoles.ShipperOwner, "SHIPPER_BUSINESS");

        var geoReader = new GeographyReferenceReader(adminDb);
        var govReader = new GovernancePolicyReader(adminDb);
        var locationResolver = new LoadLocationResolver(geoReader);
        var itemsProcessor = new LoadItemsProcessor(geoReader);
        var accountDisplay = new StubAccountDisplayReader();
        var spatial = new FakeSpatialQuery();

        var ingestionSvc = new CustomLocationSuggestionIngestionService(adminDb, spatial);
        var draftsSvc = new LoadDraftsService(
            trDb, actor, geoReader, govReader, locationResolver, itemsProcessor, new NullAttachmentStorage(), TimeProvider.System);
        var cycleGateway = new MarketplaceCycleManagementGateway(mktDb, accountDisplay, TimeProvider.System);
        var publishSvc = new PublishLoadService(
            trDb, actor, new PermissiveShipperGate(), geoReader, govReader, locationResolver, itemsProcessor,
            new MarketplacePublishingCoordinator(mktDb, TimeProvider.System), cycleGateway, TimeProvider.System);

        var services = new ServiceCollection();
        services.AddScoped<ITransportRequestsDbContext>(_ => new TransportRequestsDbContext(trOpts));
        services.AddScoped<ICustomLocationSuggestionIngestion>(_ => new CustomLocationSuggestionIngestionService(new AdministrationDbContext(adminOpts), spatial));
        await using var sp = services.BuildServiceProvider();
        var dispatcher = new TransportRequestsOutboxDispatcher(
            sp.GetRequiredService<IServiceScopeFactory>(),
            TimeProvider.System,
            NullLogger<TransportRequestsOutboxDispatcher>.Instance);

        var uniqueDistrict = $"حي تكامل_{Guid.NewGuid():N}"[..18];
        var stableRequestId = Guid.NewGuid();
        const decimal publicLat = 15.371200m;
        const decimal publicLng = 44.198800m;
        const string publicLandmark = "قرب دوار التكامل";
        const decimal privatePickupLat = 15.351111m;
        const decimal privatePickupLng = 44.211111m;
        var nowUtc = DateTimeOffset.UtcNow;

        Guid? suggestionId = null;
        Guid? loadId = null;

        try
        {
            // 1. Direct submit (simulating Send Now from SuggestCustomLocationModal)
            var directEvt = new CustomLocationSuggestedEvent(
                SourceLoadLocationId: stableRequestId,
                CountryId: pickupCity.CountryId,
                ParentRegionId: pickupCity.RegionId,
                ParentCityId: pickupCity.CityId,
                TargetLevel: "District",
                EnteredName: uniqueDistrict,
                SampleLatitude: publicLat,
                SampleLongitude: publicLng,
                OccurredAtUtc: nowUtc,
                PendingParentCityName: null,
                SampleLandmark: publicLandmark);

            var directRes = await ingestionSvc.IngestAsync(directEvt);
            Assert.True(directRes.IsSuccess, directRes.Error?.Code);
            suggestionId = directRes.Value!.SuggestionId;
            Assert.Equal(1, directRes.Value.OccurrenceCount);
            Assert.False(directRes.Value.DeduplicatedExisting);

            // 2. Lost-response retry with same clientRequestId
            var retryRes = await ingestionSvc.IngestAsync(directEvt with { OccurredAtUtc = nowUtc.AddSeconds(1) });
            Assert.True(retryRes.IsSuccess, retryRes.Error?.Code);
            Assert.Equal(suggestionId.Value, retryRes.Value!.SuggestionId);
            Assert.True(retryRes.Value.DeduplicatedExisting);
            Assert.Equal(1, retryRes.Value.OccurrenceCount);

            // 3. Real Draft Save & Restore via LoadDraftsService (DistrictSuggestionSent=false to force Outbox enqueue!)
            var createReq = new UpsertLoadDraftRequest(
                LoadSource: "ShipperLoad",
                BookingModel: "Spot",
                ShipperReferenceNumber: $"INT-1A-{Guid.NewGuid():N}"[..16],
                PrimaryCargoCategoryId: cargoCategory.CargoCategoryId,
                WeightInputMode: "EstimatedTotalWeightAllowed",
                EnteredWeightValue: 10000m,
                EstimatedTotalWeightKg: 10000m,
                PickupWindowStartUtc: nowUtc.AddDays(2),
                PickupWindowEndUtc: nowUtc.AddDays(3),
                DeliveryDeadlineUtc: nowUtc.AddDays(5),
                TruckTypeSelectionMode: "Standard",
                TruckTypeId: truckType.TruckTypeId,
                IsNegotiable: true,
                FreightPriceAmount: 120000m,
                LoadCurrency: "YER",
                Locations:
                [
                    new UpsertLoadLocationItem(
                        LocationType: "Pickup",
                        SequenceOrder: 1,
                        RegionId: pickupCity.RegionId,
                        CityId: pickupCity.CityId,
                        CustomDistrictName: uniqueDistrict,
                        Latitude: privatePickupLat,
                        Longitude: privatePickupLng,
                        CoordinatePrecision: "ExactPin",
                        FacilityName: "مستودع خاص سري للاختبار",
                        AddressLine: "شارع خاص لا يُرسل للدليل العام",
                        WindowStartUtc: nowUtc.AddDays(2),
                        WindowEndUtc: nowUtc.AddDays(3),
                        SuggestPublicLocation: false,
                        DistrictSuggestionLandmark: publicLandmark,
                        DistrictSuggestionLatitude: publicLat,
                        DistrictSuggestionLongitude: publicLng,
                        DistrictSuggestionRequestId: stableRequestId,
                        DistrictSuggestionSent: false),
                    new UpsertLoadLocationItem(
                        LocationType: "Dropoff",
                        SequenceOrder: 2,
                        RegionId: dropoffCity.RegionId,
                        CityId: dropoffCity.CityId,
                        Latitude: 12.801111m,
                        Longitude: 45.011111m,
                        CoordinatePrecision: "ExactPin",
                        FacilityName: "موقع تفريغ اختبار",
                        WindowStartUtc: nowUtc.AddDays(4),
                        WindowEndUtc: nowUtc.AddDays(5)),
                ],
                Items:
                [
                    new UpsertLoadItemRequest(
                        ItemOrder: 1,
                        ItemDescription: "بضاعة اختبار تكامل",
                        Quantity: 20m,
                        PackagingUnitId: pkgUnit.PackagingUnitId,
                        UnitWeightKg: 500m,
                        IsStackable: true),
                ]);

            var createRes = await draftsSvc.CreateDraftAsync(createReq, CancellationToken.None);
            Assert.True(createRes.IsSuccess, createRes.Error?.Code);
            loadId = createRes.Value!.LoadId;

            var restoredRes = await draftsSvc.GetByIdAsync(loadId.Value, draftOnly: true, CancellationToken.None);
            Assert.True(restoredRes.IsSuccess, restoredRes.Error?.Code);
            var restoredPickup = restoredRes.Value!.Locations.Single(l => l.LocationType == "Pickup");
            Assert.Equal(uniqueDistrict, restoredPickup.CustomDistrictName);
            Assert.Equal(stableRequestId, restoredPickup.DistrictSuggestionRequestId);
            Assert.Equal(publicLat, restoredPickup.DistrictSuggestionLatitude);
            Assert.Equal(publicLng, restoredPickup.DistrictSuggestionLongitude);
            Assert.Equal(publicLandmark, restoredPickup.DistrictSuggestionLandmark);
            Assert.Equal(privatePickupLat, restoredPickup.Latitude);
            Assert.Equal(privatePickupLng, restoredPickup.Longitude);

            // 4. Real Publish via PublishLoadService.PublishAsync -> verify Outbox payload carries ONLY public coords
            var publishRes = await publishSvc.PublishAsync(
                loadId.Value,
                new PublishLoadRequest(
                    PricingMode: "OpenBidding",
                    Audience: "AllProviders",
                    DistributionScope: "OpenMarketplaceOnly",
                    BiddingDeadlineUtc: nowUtc.AddHours(18),
                    RowVersion: restoredRes.Value.RowVersion),
                CancellationToken.None);
            Assert.True(publishRes.IsSuccess, publishRes.Error?.Code);
            Assert.Equal(1, publishRes.Value!.OutboxSuggestionsQueued);

            var outboxRowsAfterPublish = await trDb.OutboxMessages.AsNoTracking()
                .Where(m => m.SourceOperationId == loadId.Value && m.EventType == PublishLoadService.CustomLocationSuggestedEventType)
                .ToListAsync();
            Assert.Single(outboxRowsAfterPublish);
            Assert.Equal("Pending", outboxRowsAfterPublish[0].MessageStatus);

            var outboxEvt = JsonSerializer.Deserialize<CustomLocationSuggestedEvent>(outboxRowsAfterPublish[0].PayloadJson);
            Assert.NotNull(outboxEvt);
            Assert.Equal(stableRequestId, outboxEvt!.SourceLoadLocationId);
            Assert.Equal(publicLat, outboxEvt.SampleLatitude);
            Assert.Equal(publicLng, outboxEvt.SampleLongitude);
            Assert.NotEqual(privatePickupLat, outboxEvt.SampleLatitude);
            Assert.NotEqual(privatePickupLng, outboxEvt.SampleLongitude);
            Assert.Equal(publicLandmark, outboxEvt.SampleLandmark);

            // 5. Real Outbox dispatch via TransportRequestsOutboxDispatcher (strictly scoped to this test's loadId)
            var dispatched = await dispatcher.ProcessPendingBatchAsync(CancellationToken.None, sourceOperationIdFilter: loadId.Value);
            Assert.True(dispatched >= 1);

            await using (var verifyTr = new TransportRequestsDbContext(trOpts))
            await using (var verifyAdmin = new AdministrationDbContext(adminOpts))
            {
                var dispatchedMsg = await verifyTr.OutboxMessages.AsNoTracking()
                    .SingleAsync(m => m.OutboxMessageId == outboxRowsAfterPublish[0].OutboxMessageId);
                Assert.Equal("Published", dispatchedMsg.MessageStatus);

                var persistedSuggestion = await verifyAdmin.CustomLocationSuggestions.AsNoTracking()
                    .SingleAsync(s => s.SuggestionId == suggestionId.Value);
                Assert.Equal(1, persistedSuggestion.OccurrenceCount);
                Assert.Equal(publicLat, persistedSuggestion.SampleLatitude);
                Assert.Equal(publicLng, persistedSuggestion.SampleLongitude);
                Assert.NotEqual(privatePickupLat, persistedSuggestion.SampleLatitude);
                Assert.NotEqual(privatePickupLng, persistedSuggestion.SampleLongitude);

                var sourceCount = await verifyAdmin.CustomLocationSuggestionSources.AsNoTracking()
                    .CountAsync(s => s.SuggestionId == suggestionId.Value);
                Assert.Equal(1, sourceCount);
            }

            // 6. Real CloseBidding -> Republish -> Outbox dispatch must NOT queue a duplicate or bump OccurrenceCount
            var overviewRes = await publishSvc.GetMarketplaceOverviewAsync(loadId.Value, CancellationToken.None);
            Assert.True(overviewRes.IsSuccess, overviewRes.Error?.Code);

            var closeRes = await publishSvc.CloseBiddingAsync(
                loadId.Value,
                new CloseLoadBiddingRequest(overviewRes.Value!.CurrentCycle.CycleVersion, "Integration republish check"),
                CancellationToken.None);
            Assert.True(closeRes.IsSuccess, closeRes.Error?.Code);

            await using (var freshTrForRepublish = new TransportRequestsDbContext(trOpts))
            {
                var loadForRowVer = await freshTrForRepublish.Loads.AsNoTracking()
                    .SingleAsync(l => l.LoadId == loadId.Value);
                var republishSvc = new PublishLoadService(
                    freshTrForRepublish, actor, new PermissiveShipperGate(), geoReader, govReader,
                    locationResolver, itemsProcessor,
                    new MarketplacePublishingCoordinator(new MarketplaceDbContext(mktOpts), TimeProvider.System),
                    new MarketplaceCycleManagementGateway(new MarketplaceDbContext(mktOpts), accountDisplay, TimeProvider.System),
                    TimeProvider.System);

                var republishRes = await republishSvc.RepublishAsync(
                    loadId.Value,
                    new PublishLoadRequest(
                        PricingMode: "OpenBidding",
                        Audience: "AllProviders",
                        DistributionScope: "OpenMarketplaceOnly",
                        BiddingDeadlineUtc: nowUtc.AddHours(20),
                        RowVersion: loadForRowVer.RowVersion.ToString()),
                    CancellationToken.None);
                Assert.True(republishRes.IsSuccess, republishRes.Error?.Code);
                Assert.Equal(0, republishRes.Value!.OutboxSuggestionsQueued);
            }

            await dispatcher.ProcessPendingBatchAsync(CancellationToken.None, sourceOperationIdFilter: loadId.Value);

            await using (var finalTr = new TransportRequestsDbContext(trOpts))
            await using (var finalAdmin = new AdministrationDbContext(adminOpts))
            {
                var finalOutboxCount = await finalTr.OutboxMessages.AsNoTracking()
                    .CountAsync(m => m.SourceOperationId == loadId.Value && m.EventType == PublishLoadService.CustomLocationSuggestedEventType);
                Assert.Equal(1, finalOutboxCount);

                var finalSuggestion = await finalAdmin.CustomLocationSuggestions.AsNoTracking()
                    .SingleAsync(s => s.SuggestionId == suggestionId.Value);
                Assert.Equal(1, finalSuggestion.OccurrenceCount);
                Assert.Equal(publicLat, finalSuggestion.SampleLatitude);
                Assert.Equal(publicLng, finalSuggestion.SampleLongitude);
                Assert.Equal(publicLandmark, finalSuggestion.SampleLandmark);

                var finalSourceCount = await finalAdmin.CustomLocationSuggestionSources.AsNoTracking()
                    .CountAsync(s => s.SuggestionId == suggestionId.Value);
                Assert.Equal(1, finalSourceCount);
            }
        }
        finally
        {
            if (loadId.HasValue)
            {
                await using var cleanMkt = new MarketplaceDbContext(mktOpts);
                await using (var tx = await cleanMkt.Database.BeginTransactionAsync())
                {
                    await cleanMkt.Database.ExecuteSqlRawAsync("SET LOCAL session_replication_role = 'replica';");
                    await cleanMkt.Database.ExecuteSqlRawAsync("DELETE FROM marketplace.load_public_search_index WHERE publishing_cycle_id IN (SELECT publishing_cycle_id FROM marketplace.load_publishing_cycles WHERE load_id = {0})", loadId.Value);
                    await cleanMkt.Database.ExecuteSqlRawAsync("DELETE FROM marketplace.load_publishing_snapshots WHERE publishing_cycle_id IN (SELECT publishing_cycle_id FROM marketplace.load_publishing_cycles WHERE load_id = {0})", loadId.Value);
                    await cleanMkt.Database.ExecuteSqlRawAsync("DELETE FROM marketplace.load_publishing_cycles WHERE load_id = {0}", loadId.Value);
                    await tx.CommitAsync();
                }

                await using var cleanTr = new TransportRequestsDbContext(trOpts);
                await using (var tx = await cleanTr.Database.BeginTransactionAsync())
                {
                    await cleanTr.Database.ExecuteSqlRawAsync("SET LOCAL session_replication_role = 'replica';");
                    await cleanTr.Database.ExecuteSqlRawAsync("DELETE FROM transport_requests.outbox_messages WHERE source_operation_id = {0}", loadId.Value);
                    await cleanTr.Database.ExecuteSqlRawAsync("DELETE FROM transport_requests.load_status_history WHERE load_id = {0}", loadId.Value);
                    await cleanTr.Database.ExecuteSqlRawAsync("DELETE FROM transport_requests.load_items WHERE load_id = {0}", loadId.Value);
                    await cleanTr.Database.ExecuteSqlRawAsync("DELETE FROM transport_requests.load_locations WHERE load_id = {0}", loadId.Value);
                    await cleanTr.Database.ExecuteSqlRawAsync("DELETE FROM transport_requests.loads WHERE load_id = {0}", loadId.Value);
                    await tx.CommitAsync();
                }
            }

            if (suggestionId.HasValue)
            {
                await using var cleanAdmin = new AdministrationDbContext(adminOpts);
                await cleanAdmin.Database.ExecuteSqlRawAsync("DELETE FROM administration.custom_location_suggestion_sources WHERE suggestion_id = {0}", suggestionId.Value);
                await cleanAdmin.Database.ExecuteSqlRawAsync("DELETE FROM administration.custom_location_suggestions WHERE suggestion_id = {0}", suggestionId.Value);
            }
        }
    }
}
