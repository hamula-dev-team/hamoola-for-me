using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Suggestions;
using Hamoola.Modules.Administration.Domain.Geography;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Hamoola.UnitTests.Geography;

public sealed class CustomLocationSuggestionsGovernanceTests
{
    private sealed class FakeActor(Guid userId, string role) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => userId;
        public string? ActorRole => role;
        public string? AccountType => null;
        public string? VerificationStatus => "VERIFIED";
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

    private sealed class SpyNotifier : IAdminOperationsRealtimeNotifier
    {
        public List<(string Topic, string Reason)> Events { get; } = [];
        public void Notify(string topic, string reason = "QUEUE_UPDATED") => Events.Add((topic, reason));
    }

    private sealed class SpyNotifications : INotificationPublisher
    {
        public List<NotificationPublishRequest> Sent { get; } = [];
        public Task PublishAsync(NotificationPublishRequest request, CancellationToken ct = default)
        {
            Sent.Add(request);
            return Task.CompletedTask;
        }
        public Task PublishBatchAsync(IReadOnlyCollection<NotificationPublishRequest> requests, CancellationToken ct = default)
        {
            Sent.AddRange(requests);
            return Task.CompletedTask;
        }
    }

    private static AdministrationDbContext CreateDb()
    {
        var config = new ConfigurationBuilder()
            .AddUserSecrets("6c2d97f1-99f5-4f72-90bf-3ad42c1a8ad9")
            .AddEnvironmentVariables()
            .Build();
        var conn = config["ConnectionStrings:DefaultConnection"]
            ?? config["Database:ConnectionString"]
            ?? Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
            ?? throw new InvalidOperationException("Database connection string missing.");

        var options = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(conn, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        return new AdministrationDbContext(options);
    }

    [Fact]
    public async Task Ingest_NewSuggestion_EmitsSseAndAdminBell_AndArchivePreventsReopening()
    {
        await using var db = CreateDb();
        var sampleRegion = await (
            from r in db.Regions.AsNoTracking()
            join c in db.Countries.AsNoTracking() on r.CountryId equals c.CountryId
            where r.IsActive && r.AdminLevel == 1 && c.IsoAlpha2 == "YE"
            select new { r.RegionId, r.CountryId }).FirstAsync();

        var uniqueName = $"TestVillage_{Guid.NewGuid():N}"[..24];
        var sourceId1 = Guid.NewGuid();
        var sourceId2 = Guid.NewGuid();
        Guid? createdId = null;

        try
        {
            var spyRealtime = new SpyNotifier();
            var spyBell = new SpyNotifications();
            var spatial = new FakeSpatialQuery();

            var ingestion = new CustomLocationSuggestionIngestionService(db, spatial, spyRealtime, spyBell);
            var firstRes = await ingestion.IngestAsync(new CustomLocationSuggestedEvent(
                SourceLoadLocationId: sourceId1,
                CountryId: sampleRegion.CountryId,
                ParentRegionId: sampleRegion.RegionId,
                ParentCityId: null,
                TargetLevel: "City",
                EnteredName: uniqueName,
                SampleLatitude: null,
                SampleLongitude: null,
                OccurredAtUtc: DateTimeOffset.UtcNow));

            Assert.True(firstRes.IsSuccess);
            Assert.False(firstRes.Value!.AlreadyResolved);
            createdId = firstRes.Value.SuggestionId;

            Assert.Contains(spyRealtime.Events, e =>
                e.Topic == AdminOperationsTopics.LocationSuggestions
                && e.Reason == "LOCATION_SUGGESTION_CREATED");
            Assert.Contains(spyBell.Sent, n =>
                n.PortalScope == NotificationPortalScopes.AdminWeb
                && n.TargetStaffRole == NotificationStaffRoles.Admin
                && n.EventCode == "LocationSuggestion.Submitted");

            var actor = new FakeActor(Guid.NewGuid(), "SuperAdmin");
            var guard = new GeographyAccessGuard(actor);
            var mutation = new CatalogMutationSupport(db, actor);
            var adminSvc = new CustomLocationSuggestionsService(
                db, guard, mutation, spatial, actor, TimeProvider.System, spyRealtime);

            var current = await db.CustomLocationSuggestions.AsNoTracking()
                .FirstAsync(s => s.SuggestionId == createdId.Value);

            var archiveRes = await adminSvc.ArchiveAsync(
                createdId.Value,
                new ArchiveCustomSuggestionRequest("مكرر للاختبار", current.RowVersion.ToString()),
                CancellationToken.None);

            Assert.True(archiveRes.IsSuccess);
            Assert.Contains(spyRealtime.Events, e =>
                e.Topic == AdminOperationsTopics.LocationSuggestions
                && e.Reason == "LOCATION_SUGGESTION_ARCHIVED");

            spyRealtime.Events.Clear();
            spyBell.Sent.Clear();

            var secondRes = await ingestion.IngestAsync(new CustomLocationSuggestedEvent(
                SourceLoadLocationId: sourceId2,
                CountryId: sampleRegion.CountryId,
                ParentRegionId: sampleRegion.RegionId,
                ParentCityId: null,
                TargetLevel: "City",
                EnteredName: uniqueName,
                SampleLatitude: null,
                SampleLongitude: null,
                OccurredAtUtc: DateTimeOffset.UtcNow));

            Assert.True(secondRes.IsSuccess);
            Assert.True(secondRes.Value!.AlreadyResolved);
            Assert.Equal(createdId.Value, secondRes.Value.SuggestionId);
            Assert.Empty(spyRealtime.Events);
            Assert.Empty(spyBell.Sent);

            // Reopen archived suggestion restores Pending status cleanly
            var archivedEntity = await db.CustomLocationSuggestions.AsNoTracking()
                .FirstAsync(s => s.SuggestionId == createdId.Value);
            Assert.Null(archivedEntity.ResolvedAtUtc);
            Assert.Equal("Archived", archivedEntity.Status);

            var reopenRes = await adminSvc.ReopenAsync(
                createdId.Value,
                new ReopenCustomSuggestionRequest(archivedEntity.RowVersion.ToString()),
                CancellationToken.None);
            Assert.True(reopenRes.IsSuccess);
            Assert.Equal("Pending", reopenRes.Value!.Status);
            Assert.Contains(spyRealtime.Events, e =>
                e.Topic == AdminOperationsTopics.LocationSuggestions
                && e.Reason == "LOCATION_SUGGESTION_REOPENED");

            // GEO occurrence merges cleanly into existing Pending NONE City suggestion and upgrades coords
            var geoSourceId = Guid.NewGuid();
            var mergedGeoRes = await ingestion.IngestAsync(new CustomLocationSuggestedEvent(
                SourceLoadLocationId: geoSourceId,
                CountryId: sampleRegion.CountryId,
                ParentRegionId: sampleRegion.RegionId,
                ParentCityId: null,
                TargetLevel: "City",
                EnteredName: uniqueName,
                SampleLatitude: 15.3694m,
                SampleLongitude: 44.1910m,
                OccurredAtUtc: DateTimeOffset.UtcNow));

            Assert.True(mergedGeoRes.IsSuccess);
            Assert.Equal(createdId.Value, mergedGeoRes.Value!.SuggestionId);
            Assert.True(mergedGeoRes.Value.DeduplicatedExisting);

            var upgraded = await db.CustomLocationSuggestions.AsNoTracking()
                .FirstAsync(s => s.SuggestionId == createdId.Value);
            Assert.True(upgraded.HasMixedCoordAvailability);
            Assert.Equal("GEO", upgraded.CoordBucket);
            Assert.NotNull(upgraded.SampleLatitude);
        }
        finally
        {
            if (createdId.HasValue)
            {
                await db.Database.ExecuteSqlRawAsync(
                    "DELETE FROM administration.custom_location_suggestion_sources WHERE suggestion_id = {0}", createdId.Value);
                await db.Database.ExecuteSqlRawAsync(
                    "DELETE FROM administration.custom_location_suggestions WHERE suggestion_id = {0}", createdId.Value);
            }
        }
    }

    [Fact]
    public async Task Task1A_DistrictWithPendingParentCity_Landmark_IsOtherGuard_AndNoVersionBumpOnArchiveReopen()
    {
        await using var db = CreateDb();
        var sampleRegion = await (
            from r in db.Regions.AsNoTracking()
            join c in db.Countries.AsNoTracking() on r.CountryId equals c.CountryId
            where r.IsActive && r.AdminLevel == 1 && c.IsoAlpha2 == "YE"
            select new { r.RegionId, r.CountryId }).FirstAsync();

        var otherCity = await db.Cities.AsNoTracking()
            .FirstOrDefaultAsync(c => c.RegionId == sampleRegion.RegionId && c.IsOtherOption);

        var uniqueDistrict = $"حي النور_{Guid.NewGuid():N}"[..18];
        var pendingParent = $"مدينة مقترحة_{Guid.NewGuid():N}"[..20];
        Guid? createdId = null;

        try
        {
            var spatial = new FakeSpatialQuery();
            var ingestion = new CustomLocationSuggestionIngestionService(db, spatial);

            // 1. IsOtherOption parentCityId MUST be rejected cleanly instead of hitting DB trigger / dead-letter.
            if (otherCity is not null)
            {
                var badRes = await ingestion.IngestAsync(new CustomLocationSuggestedEvent(
                    SourceLoadLocationId: Guid.NewGuid(),
                    CountryId: sampleRegion.CountryId,
                    ParentRegionId: sampleRegion.RegionId,
                    ParentCityId: otherCity.CityId,
                    TargetLevel: "District",
                    EnteredName: uniqueDistrict,
                    SampleLatitude: null,
                    SampleLongitude: null,
                    OccurredAtUtc: DateTimeOffset.UtcNow));
                Assert.False(badRes.IsSuccess);
                Assert.Equal("Administration.Geography.InvalidGovernanceValue", badRes.Error!.Code);
            }

            // 2. Positive test: District with CityId == null + PendingParentCityName + explicit independent public coords + landmark.
            var res = await ingestion.IngestAsync(new CustomLocationSuggestedEvent(
                SourceLoadLocationId: Guid.NewGuid(),
                CountryId: sampleRegion.CountryId,
                ParentRegionId: sampleRegion.RegionId,
                ParentCityId: null,
                TargetLevel: "District",
                EnteredName: uniqueDistrict,
                SampleLatitude: 15.3812m,
                SampleLongitude: 44.2055m,
                OccurredAtUtc: DateTimeOffset.UtcNow,
                PendingParentCityName: pendingParent,
                SampleLandmark: "قرب جولة النور"));

            Assert.True(res.IsSuccess);
            createdId = res.Value!.SuggestionId;

            var saved = await db.CustomLocationSuggestions.AsNoTracking()
                .FirstAsync(s => s.SuggestionId == createdId.Value);
            Assert.Equal("GEO", saved.CoordBucket);
            Assert.Equal(pendingParent, saved.PendingParentCityName);
            Assert.Equal("قرب جولة النور", saved.SampleLandmark);
            Assert.Equal(15.381200m, saved.SampleLatitude);

            // 3. Archive & Reopen MUST NOT bump catalog_versions for DISTRICTS.
            var beforeVer = await db.CatalogVersions.AsNoTracking()
                .Where(v => v.CatalogKey == "DISTRICTS")
                .Select(v => v.CurrentVersion)
                .FirstAsync();

            var actor = new FakeActor(Guid.NewGuid(), "SuperAdmin");
            var adminSvc = new CustomLocationSuggestionsService(
                db, new GeographyAccessGuard(actor), new CatalogMutationSupport(db, actor),
                spatial, actor, TimeProvider.System);

            var arch = await adminSvc.ArchiveAsync(
                createdId.Value,
                new ArchiveCustomSuggestionRequest("تحقق عدم رفع الإصدار", saved.RowVersion.ToString()),
                CancellationToken.None);
            Assert.True(arch.IsSuccess);

            var afterArchVer = await db.CatalogVersions.AsNoTracking()
                .Where(v => v.CatalogKey == "DISTRICTS")
                .Select(v => v.CurrentVersion)
                .FirstAsync();
            Assert.Equal(beforeVer, afterArchVer);

            var archEntity = await db.CustomLocationSuggestions.AsNoTracking()
                .FirstAsync(s => s.SuggestionId == createdId.Value);
            var reopen = await adminSvc.ReopenAsync(
                createdId.Value,
                new ReopenCustomSuggestionRequest(archEntity.RowVersion.ToString()),
                CancellationToken.None);
            Assert.True(reopen.IsSuccess);

            var afterReopenVer = await db.CatalogVersions.AsNoTracking()
                .Where(v => v.CatalogKey == "DISTRICTS")
                .Select(v => v.CurrentVersion)
                .FirstAsync();
            Assert.Equal(beforeVer, afterReopenVer);
        }
        finally
        {
            if (createdId.HasValue)
            {
                await db.Database.ExecuteSqlRawAsync(
                    "DELETE FROM administration.custom_location_suggestion_sources WHERE suggestion_id = {0}", createdId.Value);
                await db.Database.ExecuteSqlRawAsync(
                    "DELETE FROM administration.custom_location_suggestions WHERE suggestion_id = {0}", createdId.Value);
            }
        }
    }

    [Fact]
    public async Task Ingest_ValidatesOrphanDistrictParent_CoordPairs_AndRegionCountryScope()
    {
        await using var db = CreateDb();
        var regions = await db.Regions.AsNoTracking()
            .Where(r => r.IsActive && r.AdminLevel == 1)
            .Select(r => new { r.RegionId, r.CountryId })
            .Take(2)
            .ToListAsync();
        var sampleRegion = regions[0];
        var ingestion = new CustomLocationSuggestionIngestionService(db, new FakeSpatialQuery());

        // 1. Orphan District with neither parentCityId nor pendingParentCityName -> clear validation error (matches chk_cls_parent_by_level)
        var orphanDistrict = await ingestion.IngestAsync(new CustomLocationSuggestedEvent(
            Guid.NewGuid(), sampleRegion.CountryId, sampleRegion.RegionId, null, "District", "حي بلا مدينة",
            null, null, DateTimeOffset.UtcNow, PendingParentCityName: null));
        Assert.False(orphanDistrict.IsSuccess);
        Assert.Equal("Administration.Geography.Suggestions.ParentCityRequired", orphanDistrict.Error!.Code);

        // 2. Half-pair coordinates -> clear InvalidCoordinates error
        var halfCoords = await ingestion.IngestAsync(new CustomLocationSuggestedEvent(
            Guid.NewGuid(), sampleRegion.CountryId, sampleRegion.RegionId, null, "City", "قرية نصف إحداثيات",
            15.35m, null, DateTimeOffset.UtcNow));
        Assert.False(halfCoords.IsSuccess);
        Assert.Equal("Administration.Geography.Cities.InvalidCoordinates", halfCoords.Error!.Code);

        // 3. Wrong countryId for parentRegionId -> clear validation error (no FK crash)
        var mismatchedCountry = await ingestion.IngestAsync(new CustomLocationSuggestedEvent(
            Guid.NewGuid(), Guid.NewGuid(), sampleRegion.RegionId, null, "City", "مدينة نطاق خاطئ",
            null, null, DateTimeOffset.UtcNow));
        Assert.False(mismatchedCountry.IsSuccess);
        Assert.Equal("Administration.Geography.InvalidGovernanceValue", mismatchedCountry.Error!.Code);
    }
}
