using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Features.Operations;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Identity;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Operations;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class AdminMarketplaceOperationsTests
{
    private static readonly string ConnStr =
        Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
        ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 19, 10, 0, 0, TimeSpan.Zero);

    private sealed class MutableStubActor(Guid userId, string role) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId { get; set; } = userId;
        public Guid? AccountId => ActorUserId;
        public string ActorRole { get; set; } = role;
        public bool IsInAnyRole(params string[] allowedRoles)
            => allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class StubTime(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    [Fact]
    public async Task PostgreSql_MultiHold_RoleIsolation_CycleClose_AndConcurrency_WorkEndToEndWithRollback()
    {
        var adminOpts = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(ConnStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        var trOpts = new DbContextOptionsBuilder<TransportRequestsDbContext>()
            .UseNpgsql(ConnStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        var mktOpts = new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(ConnStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var adminDb = new AdministrationDbContext(adminOpts);
        await using var trDb = new TransportRequestsDbContext(trOpts);
        await using var mktDb = new MarketplaceDbContext(mktOpts);

        var cargoCatId = await adminDb.CargoCategories.AsNoTracking()
            .Where(c => c.IsActive)
            .Select(c => c.CargoCategoryId)
            .FirstAsync();
        var originCity = await adminDb.Cities.AsNoTracking()
            .Where(c => c.IsActive && !c.IsOtherOption)
            .FirstAsync();
        var destCity = await adminDb.Cities.AsNoTracking()
            .Where(c => c.IsActive && !c.IsOtherOption && c.CityId != originCity.CityId)
            .FirstAsync();

        await using var trTx = await trDb.Database.BeginTransactionAsync();
        await using var mktTx = await mktDb.Database.BeginTransactionAsync();

        try
        {
            var ownerId = Guid.CreateVersion7();
            var adminActorId = Guid.CreateVersion7();
            var financeActorId = Guid.CreateVersion7();
            var superAdminActorId = Guid.CreateVersion7();

            var load = Load.CreateDraft(ownerId, "ShipperLoad", "Spot", null, FixedNowUtc);
            load.UpdateDraftDetails(
                null, null, null, cargoCatId, null,
                "EstimatedTotalWeightAllowed", 5000m, null, 5000m, null,
                FixedNowUtc.AddDays(1), FixedNowUtc.AddDays(2), null, null,
                "Standard", null, null, null, null, null,
                null, null, null, false, null, null, null, true, null, "YER",
                FixedNowUtc, isInitialCreate: true);
            load.MarkPublished(FixedNowUtc.AddMinutes(1));

            trDb.Loads.Add(load);
            trDb.LoadLocations.AddRange(
                LoadLocation.Create(load.LoadId, "Pickup", 1, originCity.RegionId, originCity.CityId, null, null, null, null, 12.78m, 45.01m, "CityCenterApprox", null, null, null, null, null, null, null),
                LoadLocation.Create(load.LoadId, "Dropoff", 2, destCity.RegionId, destCity.CityId, null, null, null, null, 15.36m, 44.19m, "CityCenterApprox", null, null, null, null, null, null, null));
            trDb.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
                load.LoadId, "Draft", "Published", ownerId, ownerId, HamoolaActorRoles.ShipperOwner, "LOAD_PUBLISHED", null, FixedNowUtc.AddMinutes(1)));
            await trDb.SaveChangesAsync();

            var cycle = LoadPublishingCycle.CreateOpenMarket(
                load.LoadId,
                ownerId,
                ownerId,
                cycleNumber: 1,
                pricingMode: "OpenBidding",
                audience: "AllProviders",
                distributionScope: "OpenMarketplaceOnly",
                biddingDeadlineUtc: FixedNowUtc.AddDays(2),
                preHoldOperationId: null,
                idempotencyKey: null,
                nowUtc: FixedNowUtc.AddMinutes(1));
            var snapshot = LoadPublishingSnapshot.Create(
                cycle.PublishingCycleId, load.LoadId, load.PublicLoadNumber, "ShipperLoad", "Spot",
                cargoCatId, null, 5000m, null, "Standard", null, null, null, null,
                null, null, null, false, null, "YER",
                originCity.RegionId, originCity.CityId, null, null, 12.78m, 45.01m,
                destCity.RegionId, destCity.CityId, null, null, 2,
                FixedNowUtc.AddDays(1), FixedNowUtc.AddDays(2), null, 300m, null, "{}", FixedNowUtc.AddMinutes(1));

            mktDb.LoadPublishingCycles.Add(cycle);
            mktDb.LoadPublishingSnapshots.Add(snapshot);
            await mktDb.SaveChangesAsync();

            var actor = new MutableStubActor(adminActorId, HamoolaActorRoles.Admin);
            var time = new StubTime(FixedNowUtc.AddMinutes(5));
            var gateway = new TransportLoadOperationsGateway(trDb, time);
            var svc = new AdminMarketplaceOperationsService(
                mktDb,
                gateway,
                new CatalogDisplayReader(adminDb),
                new FallbackAccountDisplayReader(),
                actor,
                time);

            // 1. Admin CANNOT place Financial hold -> 403 Forbidden
            var forbiddenFinPlace = await svc.PlaceHoldAsync(
                load.LoadId,
                new PlaceLoadHoldRequest(load.DraftVersion, "Financial", "FIN_CHECK", "Review wallet"));
            Assert.False(forbiddenFinPlace.IsSuccess);
            Assert.Equal(ErrorKind.Forbidden, forbiddenFinPlace.Error!.Kind);

            // 2. Stale ConcurrencyVersion on PlaceHold -> 409 Conflict
            var stalePlace = await svc.PlaceHoldAsync(
                load.LoadId,
                new PlaceLoadHoldRequest(load.DraftVersion + 99, "Operational", "ADMIN_HOLD", "Suspected mismatch"));
            Assert.False(stalePlace.IsSuccess);
            Assert.Equal(ErrorKind.Conflict, stalePlace.Error!.Kind);

            // 3. Admin places Operational hold -> Load & Cycle become Suspended
            var opsPlace = await svc.PlaceHoldAsync(
                load.LoadId,
                new PlaceLoadHoldRequest(load.DraftVersion, "Operational", "ADMIN_HOLD", "Verify cargo weight"));
            Assert.True(opsPlace.IsSuccess);
            Assert.Equal("Suspended", opsPlace.Value!.LoadStatus);
            Assert.Equal("Suspended", opsPlace.Value.ActiveCycle!.CycleStatus);
            Assert.True(opsPlace.Value.HasActiveOperationalHold);
            Assert.False(opsPlace.Value.HasActiveFinancialHold);

            var opsHold = Assert.Single(opsPlace.Value.Holds);

            // 4. FinanceAdmin CANNOT lift Operational hold -> 403 Forbidden
            actor.ActorUserId = financeActorId;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;
            var forbiddenLift = await svc.LiftHoldAsync(
                load.LoadId,
                opsHold.HoldId,
                new LiftLoadHoldRequest(opsHold.ConcurrencyVersion, "Attempted cross-role lift"));
            Assert.False(forbiddenLift.IsSuccess);
            Assert.Equal(ErrorKind.Forbidden, forbiddenLift.Error!.Kind);

            // 5. FinanceAdmin places concurrent Financial hold on same Suspended load
            var finPlace = await svc.PlaceHoldAsync(
                load.LoadId,
                new PlaceLoadHoldRequest(opsPlace.Value.DraftVersion, "Financial", "FINANCIAL_HOLD", "Escrow check pending"));
            Assert.True(finPlace.IsSuccess);
            Assert.Equal("Suspended", finPlace.Value!.LoadStatus);
            Assert.True(finPlace.Value.HasActiveOperationalHold);
            Assert.True(finPlace.Value.HasActiveFinancialHold);
            Assert.Equal(2, finPlace.Value.Holds.Count);
            var finHold = finPlace.Value.Holds.Single(h => h.HoldCategory == "Financial");

            // 6. Admin lifts Operational hold -> Load & Cycle MUST remain Suspended because Financial hold is still active
            actor.ActorUserId = adminActorId;
            actor.ActorRole = HamoolaActorRoles.Admin;
            var liftOps = await svc.LiftHoldAsync(
                load.LoadId,
                opsHold.HoldId,
                new LiftLoadHoldRequest(opsHold.ConcurrencyVersion, "Cargo weight confirmed"));
            Assert.True(liftOps.IsSuccess);
            Assert.Equal("Suspended", liftOps.Value!.LoadStatus);
            Assert.Equal("Suspended", liftOps.Value.ActiveCycle!.CycleStatus);
            Assert.False(liftOps.Value.HasActiveOperationalHold);
            Assert.True(liftOps.Value.HasActiveFinancialHold);

            // 7. Stale ConcurrencyVersion on LiftHold -> 409 Conflict
            actor.ActorUserId = financeActorId;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;
            var staleLift = await svc.LiftHoldAsync(
                load.LoadId,
                finHold.HoldId,
                new LiftLoadHoldRequest(finHold.ConcurrencyVersion + 10, "Stale version"));
            Assert.False(staleLift.IsSuccess);
            Assert.Equal(ErrorKind.Conflict, staleLift.Error!.Kind);

            // 8. FinanceAdmin lifts final Financial hold -> Load & Cycle resume to Published
            var liftFin = await svc.LiftHoldAsync(
                load.LoadId,
                finHold.HoldId,
                new LiftLoadHoldRequest(finHold.ConcurrencyVersion, "Financial check cleared"));
            Assert.True(liftFin.IsSuccess);
            Assert.Equal("Published", liftFin.Value!.LoadStatus);
            Assert.Equal("Published", liftFin.Value.ActiveCycle!.CycleStatus);
            Assert.False(liftFin.Value.HasActiveOperationalHold);
            Assert.False(liftFin.Value.HasActiveFinancialHold);

            // 9. FinanceAdmin CANNOT close publishing cycle -> 403 Forbidden
            var activeCycle = liftFin.Value.ActiveCycle!;
            var forbiddenClose = await svc.CloseCycleByAdminAsync(
                load.LoadId,
                activeCycle.PublishingCycleId,
                new CloseCycleByAdminRequest(activeCycle.CycleVersion, "CLOSED_BY_ADMIN", "Finance attempted close"));
            Assert.False(forbiddenClose.IsSuccess);
            Assert.Equal(ErrorKind.Forbidden, forbiddenClose.Error!.Kind);

            // 10. Stale CycleVersion on CloseCycleByAdmin -> 409 Conflict
            actor.ActorUserId = superAdminActorId;
            actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            var staleClose = await svc.CloseCycleByAdminAsync(
                load.LoadId,
                activeCycle.PublishingCycleId,
                new CloseCycleByAdminRequest(activeCycle.CycleVersion - 1, "CLOSED_BY_ADMIN", "Stale attempt"));
            Assert.False(staleClose.IsSuccess);
            Assert.Equal(ErrorKind.Conflict, staleClose.Error!.Kind);

            // 11. SuperAdmin closes cycle with valid CycleVersion -> ClosedByAdmin + StatusHistory logged
            var closedRes = await svc.CloseCycleByAdminAsync(
                load.LoadId,
                activeCycle.PublishingCycleId,
                new CloseCycleByAdminRequest(activeCycle.CycleVersion, "CLOSED_BY_ADMIN", "Regulatory closure"));
            Assert.True(closedRes.IsSuccess);
            var closedCycle = Assert.Single(closedRes.Value!.Cycles);
            Assert.Equal("ClosedByAdmin", closedCycle.CycleStatus);
            Assert.Equal("CLOSED_BY_ADMIN", closedCycle.CloseReasonCode);
            Assert.NotNull(closedCycle.ClosedAtUtc);
            Assert.True(closedRes.Value.StatusHistory.Count >= 5);
        }
        finally
        {
            await mktTx.RollbackAsync();
            await trTx.RollbackAsync();
        }
    }
}
