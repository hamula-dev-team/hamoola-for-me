using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.Modules.Execution.Application.Features.Ratings;
using Hamoola.Modules.Execution.Application.Features.Reliability;
using Hamoola.Modules.Execution.Domain.Assignments;
using Hamoola.Modules.Execution.Domain.Delivery;
using Hamoola.Modules.Execution.Domain.Ratings;
using Hamoola.Modules.Execution.Infrastructure.Persistence;
using Hamoola.Modules.TransportRequests.Application.Features.SavedLocations;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Execution;

public sealed class Wave3ASavedLocationsAndReliabilityTests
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

    private sealed class PermissiveGeoReader : IGeographyReferenceReader
    {
        public Task<GeoRegionSummary?> GetVerifiedRegionAsync(Guid regionId, CancellationToken ct = default)
            => Task.FromResult<GeoRegionSummary?>(new GeoRegionSummary(regionId, Guid.CreateVersion7(), "YE", "اليمن", "Yemen", null, 1, "صنعاء", "Sanaa", null, null));

        public Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default)
            => Task.FromResult<GeoCitySummary?>(new GeoCitySummary(cityId, Guid.CreateVersion7(), "City", "صنعاء", "Sanaa", 15.3694m, 44.1910m, false));

        public Task<GeoDistrictSummary?> GetVerifiedDistrictAsync(Guid districtId, CancellationToken ct = default)
            => Task.FromResult<GeoDistrictSummary?>(null);

        public Task<GeoLogisticsHubSummary?> GetVerifiedLogisticsHubAsync(Guid hubId, CancellationToken ct = default)
            => Task.FromResult<GeoLogisticsHubSummary?>(new GeoLogisticsHubSummary(hubId, Guid.CreateVersion7(), null, "IndustrialZone", "المنطقة الصناعية", "Industrial Hub", 15.4152m, 44.2345m));

        public Task<GeoLogisticsHubAccessPointSummary?> GetVerifiedLogisticsHubAccessPointAsync(Guid accessPointId, CancellationToken ct = default)
            => Task.FromResult<GeoLogisticsHubAccessPointSummary?>(null);

        public Task<IReadOnlyList<Guid>> ExpandRegionHierarchyIdsAsync(Guid regionId, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<Guid>>([regionId]);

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

    private sealed class StubAccountDisplayReader : IAccountDisplayReader
    {
        public Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(
            IReadOnlyCollection<Guid> accountIds,
            CancellationToken ct = default)
        {
            var dict = accountIds.Distinct().ToDictionary(
                id => id,
                id => new AccountDisplaySummary(id, $"Account-{id.ToString("N")[..6]}", "Active", true));
            return Task.FromResult<IReadOnlyDictionary<Guid, AccountDisplaySummary>>(dict);
        }
    }

    [Fact]
    public async Task Postgres_SavedLocations_DefaultRotation_DuplicateGuard_And_OwnerIsolation_Work()
    {
        var ownerA = Guid.CreateVersion7();
        var ownerB = Guid.CreateVersion7();
        var cityId = Guid.Parse("30000000-0000-0000-0000-000000000001");
        var regionId = Guid.Parse("20000000-0000-0000-0000-000000000001");

        var opts = new DbContextOptionsBuilder<TransportRequestsDbContext>()
            .UseNpgsql(ResolveConn(), npgsql => npgsql.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new TransportRequestsDbContext(opts);
        var svcA = new ShipperSavedLocationsService(
            db,
            new StubActorContext(true, ownerA, ownerA, "ShipperBusiness"),
            new PermissiveGeoReader(),
            TimeProvider.System);
        var svcB = new ShipperSavedLocationsService(
            db,
            new StubActorContext(true, ownerB, ownerB, "ShipperBusiness"),
            new PermissiveGeoReader(),
            TimeProvider.System);

        try
        {
            var c1 = await svcA.CreateAsync(new UpsertSavedLocationRequest(
                Label: "Wave3A Test Warehouse 1",
                FacilityName: "Main Depot",
                LocationRole: "Both",
                IsFavorite: true,
                IsDefaultPickup: true,
                RegionId: regionId,
                CityId: cityId,
                Latitude: 15.4150m,
                Longitude: 44.2340m,
                CoordinatePrecision: "ExactPin",
                OperatingHoursSummary: "07:00 - 16:00",
                AppointmentMode: "AppointmentRequired",
                GateTags: ["truck_gate", "forklift_available"]));
            Assert.True(c1.IsSuccess);
            Assert.True(c1.Value!.IsDefaultPickup);

            // Duplicate active label for same owner returns 409 Conflict
            var dup = await svcA.CreateAsync(new UpsertSavedLocationRequest(
                Label: "  wave3a test warehouse 1 ",
                CityId: cityId,
                RegionId: regionId));
            Assert.False(dup.IsSuccess);
            Assert.Equal("TransportRequests.SavedLocations.DuplicateLabel", dup.Error!.Code);

            // Second default pickup atomically clears first default pickup (partial unique index holds!)
            var c2 = await svcA.CreateAsync(new UpsertSavedLocationRequest(
                Label: "Wave3A Test Warehouse 2",
                IsDefaultPickup: true,
                RegionId: regionId,
                CityId: cityId));
            Assert.True(c2.IsSuccess);

            var list = await svcA.ListAsync(null, null, false);
            Assert.True(list.IsSuccess);
            Assert.Equal(2, list.Value!.Count);
            Assert.Single(list.Value!, x => x.IsDefaultPickup);
            Assert.Equal(c2.Value!.SavedLocationId, list.Value!.Single(x => x.IsDefaultPickup).SavedLocationId);

            // Owner B cannot modify or archive Owner A's saved location (403 Forbidden)
            var forbidden = await svcB.ArchiveAsync(c1.Value!.SavedLocationId);
            Assert.False(forbidden.IsSuccess);
            Assert.Equal("TransportRequests.SavedLocations.Forbidden", forbidden.Error!.Code);

            // Usage counter & soft archive work cleanly
            var used = await svcA.RecordUseAsync(c1.Value!.SavedLocationId);
            Assert.True(used.IsSuccess);
            Assert.Equal(1, used.Value!.UsageCount);

            var archived = await svcA.ArchiveAsync(c1.Value!.SavedLocationId);
            Assert.True(archived.IsSuccess);

            // Archived list returns only the archived item
            var archivedList = await svcA.ListAsync(null, null, false, archivedOnly: true);
            Assert.True(archivedList.IsSuccess);
            Assert.Single(archivedList.Value!);
            Assert.True(archivedList.Value![0].IsArchived);
            Assert.False(archivedList.Value![0].IsDefaultPickup);

            // Wrong owner cannot restore (403 Forbidden)
            var forbiddenRestore = await svcB.RestoreAsync(c1.Value!.SavedLocationId);
            Assert.False(forbiddenRestore.IsSuccess);
            Assert.Equal("TransportRequests.SavedLocations.Forbidden", forbiddenRestore.Error!.Code);

            // Creating a new active location with the same label blocks restore with 409 Conflict
            var blocker = await svcA.CreateAsync(new UpsertSavedLocationRequest(
                Label: "Wave3A Test Warehouse 1",
                RegionId: regionId,
                CityId: cityId));
            Assert.True(blocker.IsSuccess);

            var conflictRestore = await svcA.RestoreAsync(c1.Value!.SavedLocationId);
            Assert.False(conflictRestore.IsSuccess);
            Assert.Equal("TransportRequests.SavedLocations.DuplicateLabel", conflictRestore.Error!.Code);

            // Removing the conflicting label allows clean restore (defaults remain false)
            Assert.True((await svcA.ArchiveAsync(blocker.Value!.SavedLocationId)).IsSuccess);
            var restored = await svcA.RestoreAsync(c1.Value!.SavedLocationId);
            Assert.True(restored.IsSuccess);
            Assert.False(restored.Value!.IsArchived);
            Assert.False(restored.Value!.IsDefaultPickup);
            Assert.False(restored.Value!.IsDefaultDropoff);
        }
        finally
        {
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"DELETE FROM transport_requests.shipper_saved_locations WHERE owner_account_id IN ({ownerA}, {ownerB});");
        }
    }

    [Fact]
    public async Task Postgres_Execution_FkOrdering_ReliabilityBatch_And_RatingsModeration_Work()
    {
        var opts = new DbContextOptionsBuilder<ExecutionDbContext>()
            .UseNpgsql(ResolveConn())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new ExecutionDbContext(opts);

        var loadId = Guid.CreateVersion7();
        var awardId = Guid.CreateVersion7();
        var escrowId = Guid.CreateVersion7();
        var ownerId = Guid.CreateVersion7();
        var providerId = Guid.CreateVersion7();
        var nowUtc = DateTimeOffset.UtcNow;

        Guid assignmentId = Guid.Empty;
        try
        {
            // 1. Proves Phase 0 FK-ordering fix: adding LoadAssignment + CapacityCommitment + DeliveryProof + LoadExecutionEvent
            //    in ONE SaveChangesAsync batch succeeds without 23503 fk_exec_cc_assignment violation!
            var assignment = LoadAssignment.InitializeForFundedAward(
                loadId, awardId, escrowId, ownerId, providerId, "TransportPartner", "HML-W3A-TEST", nowUtc, null, nowUtc);
            assignmentId = assignment.AssignmentId;

            db.LoadAssignments.Add(assignment);
            db.CapacityCommitments.Add(CapacityCommitment.CommitForAssignment(
                assignment.AssignmentId, awardId, loadId, providerId, nowUtc, null, nowUtc));
            db.DeliveryProofs.Add(DeliveryProof.CreateInitial(assignment.AssignmentId, loadId, awardId, nowUtc));
            db.LoadExecutionEvents.Add(LoadExecutionEvent.Record(
                assignment.AssignmentId, loadId, "AssignmentInitialized", null, "PendingAssignment",
                ownerId, ownerId, "System", nowUtc, eventCode: "TEST_FK_ORDER"));

            await db.SaveChangesAsync();

            // Mark assignment Completed directly for rating test
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"UPDATE execution.load_assignments SET execution_status = 'Completed', completed_at_utc = {nowUtc} WHERE assignment_id = {assignmentId};");

            // 2. Test TripRatingsService: submit -> duplicate blocked -> Admin moderate HiddenByAdmin
            var ownerRatingSvc = new TripRatingsService(
                db,
                new StubActorContext(true, ownerId, ownerId, "ShipperBusiness"),
                new StubAccountDisplayReader(),
                TimeProvider.System);

            var rateRes = await ownerRatingSvc.SubmitRatingAsync(loadId, new SubmitTripRatingRequest(
                OverallStars: 5,
                OperationalTags: ["punctual", "cargo_safe", "clean_epod"],
                CommentText: "Smooth delivery and verified ePOD."));
            Assert.True(rateRes.IsSuccess);
            Assert.Equal("Published", rateRes.Value!.ModerationStatus);

            var duplicateRate = await ownerRatingSvc.SubmitRatingAsync(loadId, new SubmitTripRatingRequest(4));
            Assert.False(duplicateRate.IsSuccess);
            Assert.Equal("Execution.Ratings.AlreadySubmitted", duplicateRate.Error!.Code);

            var adminRatingSvc = new TripRatingsService(
                db,
                new StubActorContext(true, Guid.CreateVersion7(), null, "SuperAdmin"),
                new StubAccountDisplayReader(),
                TimeProvider.System);

            var hideRes = await adminRatingSvc.ModerateRatingAsync(rateRes.Value!.RatingId, new ModerateTripRatingRequest(
                ModerationStatus: "HiddenByAdmin",
                ModerationReason: "Audit test hiding review for moderation verification."));
            Assert.True(hideRes.IsSuccess);
            Assert.Equal("HiddenByAdmin", hideRes.Value!.ModerationStatus);

            // 3. Test batched ICarrierReliabilityReader on seeded demo carrier + brand-new provider
            var seededProvider = Guid.Parse("20000000-0000-0000-0000-000000000102");
            var reader = new CarrierReliabilityReader(db);
            var badges = await reader.GetReliabilitySummariesAsync([seededProvider, providerId]);

            Assert.True(badges.TryGetValue(seededProvider, out var seededBadge));
            Assert.True(seededBadge.IsSampleSufficient);
            Assert.Equal("HighReliability", seededBadge.ReliabilityTier);
            Assert.True(seededBadge.IsRatingSampleSufficient);
            Assert.Equal(4.67m, seededBadge.AverageRating);

            Assert.True(badges.TryGetValue(providerId, out var freshBadge));
            Assert.False(freshBadge.IsSampleSufficient);
            Assert.Equal("NewVerified", freshBadge.ReliabilityTier);
        }
        finally
        {
            if (assignmentId != Guid.Empty)
            {
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"DELETE FROM execution.trip_ratings WHERE assignment_id = {assignmentId};");
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"DELETE FROM execution.delivery_proofs WHERE assignment_id = {assignmentId};");
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"DELETE FROM execution.capacity_commitments WHERE assignment_id = {assignmentId};");
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"ALTER TABLE execution.load_execution_events DISABLE TRIGGER trg_execution_events_append_only; DELETE FROM execution.load_execution_events WHERE assignment_id = {assignmentId}; ALTER TABLE execution.load_execution_events ENABLE TRIGGER trg_execution_events_append_only;");
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"DELETE FROM execution.load_assignments WHERE assignment_id = {assignmentId};");
            }
        }
    }
}
