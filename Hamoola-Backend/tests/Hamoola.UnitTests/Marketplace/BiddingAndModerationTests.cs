using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Governance;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Features.Bidding;
using Hamoola.Modules.Marketplace.Application.Features.Operations;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Identity;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Operations;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class BiddingAndModerationTests
{
    private static readonly string ConnStr =
        Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
        ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 19, 12, 0, 0, TimeSpan.Zero);

    private sealed class StubClearSecurityDepositReader : Hamoola.BuildingBlocks.Finance.ISecurityDepositEligibilityReader
    {
        public Task<Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityDecisionDto> EvaluateEligibilityAsync(
            Guid ownerAccountId, string? actorRoleCode, string currencyCode, DateTimeOffset asOfUtc, CancellationToken ct = default)
            => Task.FromResult(new Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityDecisionDto(
                true,
                Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityStatuses.Eligible,
                Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityBlockReasons.None));

        public Task<Hamoola.BuildingBlocks.Finance.SecurityDepositStandingDto> GetStandingAsync(
            Guid ownerAccountId, string currencyCode, CancellationToken ct = default)
            => Task.FromResult(new Hamoola.BuildingBlocks.Finance.SecurityDepositStandingDto(currencyCode, 0m, false));
    }

    private sealed class MutableActor(Guid userId, string role) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId { get; set; } = userId;
        public Guid? AccountId => ActorUserId;
        public string ActorRole { get; set; } = role;
        public bool IsInAnyRole(params string[] allowedRoles)
            => allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class MutableTime(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset CurrentUtc { get; set; } = now;
        public override DateTimeOffset GetUtcNow() => CurrentUtc;
    }

    [Fact]
    public async Task PostgreSql_BiddingLifecycle_VehicleRules_AppendOnlyHistory_AndAdminDisqualification_WorkWithRollback()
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
            var driverId = Guid.CreateVersion7();
            var partnerId = Guid.CreateVersion7();
            var fleetDriverId = Guid.CreateVersion7();
            var adminId = Guid.CreateVersion7();
            var financeAdminId = Guid.CreateVersion7();
            var vehicleId = Guid.CreateVersion7();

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
            await trDb.SaveChangesAsync();

            var cycle = LoadPublishingCycle.CreateOpenMarket(
                load.LoadId,
                ownerId,
                ownerId,
                cycleNumber: 1,
                pricingMode: "OpenBidding",
                audience: "AllProviders",
                distributionScope: "OpenMarketplaceOnly",
                biddingDeadlineUtc: FixedNowUtc.AddHours(4),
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

            var actor = new MutableActor(fleetDriverId, HamoolaActorRoles.FleetDriver);
            var time = new MutableTime(FixedNowUtc.AddMinutes(10));

            var biddingSvc = new BiddingService(
                mktDb,
                actor,
                new PermissiveProviderEligibilityGate(new FailClosedNetworkMembershipReader()),
                new GovernancePolicyReader(adminDb),
                new GeographyReferenceReader(adminDb),
                time,
                new StubClearSecurityDepositReader());

            var adminSvc = new AdminMarketplaceOperationsService(
                mktDb,
                new TransportLoadOperationsGateway(trDb, time),
                new CatalogDisplayReader(adminDb),
                new FallbackAccountDisplayReader(),
                actor,
                time);

            // 1. FleetDriver MUST be rejected with 403 Forbidden
            var fleetSubmit = await biddingSvc.SubmitBidAsync(
                cycle.PublishingCycleId,
                new SubmitBidRequest(120000m, ProposedVehicleId: vehicleId));
            Assert.False(fleetSubmit.IsSuccess);
            Assert.Equal(ErrorKind.Forbidden, fleetSubmit.Error!.Kind);
            Assert.Equal("Marketplace.Search.FleetDriverForbidden", fleetSubmit.Error.Code);

            // 2. IndependentDriver without ProposedVehicleId MUST fail (chk_bids_vehicle_by_bidder_type)
            actor.ActorUserId = driverId;
            actor.ActorRole = HamoolaActorRoles.IndependentDriver;
            var missingVehicle = await biddingSvc.SubmitBidAsync(
                cycle.PublishingCycleId,
                new SubmitBidRequest(120000m, ProposedVehicleId: null));
            Assert.False(missingVehicle.IsSuccess);
            Assert.Equal("Marketplace.Bids.VehicleRequiredForDriver", missingVehicle.Error!.Code);

            // 3. TransportPartner WITH ProposedVehicleId MUST fail
            actor.ActorUserId = partnerId;
            actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            var forbiddenVehicle = await biddingSvc.SubmitBidAsync(
                cycle.PublishingCycleId,
                new SubmitBidRequest(115000m, ProposedVehicleId: vehicleId));
            Assert.False(forbiddenVehicle.IsSuccess);
            Assert.Equal("Marketplace.Bids.VehicleForbiddenForPartner", forbiddenVehicle.Error!.Code);

            // 4. IndependentDriver valid submission -> Pending v1
            actor.ActorUserId = driverId;
            actor.ActorRole = HamoolaActorRoles.IndependentDriver;
            var driverBidRes = await biddingSvc.SubmitBidAsync(
                cycle.PublishingCycleId,
                new SubmitBidRequest(120000m, ProposedVehicleId: vehicleId, DriverNotes: "Ready at dawn", IdempotencyKey: "drv-bid-1"));
            Assert.True(driverBidRes.IsSuccess);
            var driverBid = driverBidRes.Value!;
            Assert.Equal("Pending", driverBid.BidStatus);
            Assert.Equal(1, driverBid.BidVersion);

            // 5. Second Pending bid on same cycle by same IndependentDriver -> 409 Conflict (uq_bids_active_pending_per_bidder)
            var dupBidRes = await biddingSvc.SubmitBidAsync(
                cycle.PublishingCycleId,
                new SubmitBidRequest(118000m, ProposedVehicleId: vehicleId, IdempotencyKey: "drv-bid-2"));
            Assert.False(dupBidRes.IsSuccess);
            Assert.Equal(ErrorKind.Conflict, dupBidRes.Error!.Kind);
            Assert.Equal("Marketplace.Bids.ActivePendingBidAlreadyExists", dupBidRes.Error.Code);

            // 6. Revise bid -> increments BidVersion (2), marks IsEdited, appends BidRevisionHistory
            time.CurrentUtc = FixedNowUtc.AddMinutes(15);
            var reviseRes = await biddingSvc.ReviseBidAsync(
                driverBid.BidId,
                new ReviseBidRequest(driverBid.BidVersion, 110000m, DriverNotes: "Discounted offer", ChangeReason: "Fuel adjustment"));
            Assert.True(reviseRes.IsSuccess);
            var revisedBid = reviseRes.Value!;
            Assert.Equal(2, revisedBid.BidVersion);
            Assert.True(revisedBid.IsEdited);
            Assert.NotNull(revisedBid.LastRevisedAtUtc);
            var rev = Assert.Single(revisedBid.Revisions);
            Assert.Equal(120000m, rev.PreviousAmount);
            Assert.Equal(110000m, rev.NewAmount);

            // 7. PostgreSQL trigger trg_bid_revision_history_append_only MUST block UPDATE & DELETE (using savepoints inside mktTx)
            await mktTx.CreateSavepointAsync("sp_update");
            var pgUpdateEx = await Assert.ThrowsAsync<PostgresException>(async () =>
                await mktDb.Database.ExecuteSqlRawAsync(
                    "UPDATE marketplace.bid_revision_history SET new_amount = 1 WHERE revision_id = {0}",
                    rev.RevisionId));
            Assert.Contains("append-only", pgUpdateEx.MessageText, StringComparison.OrdinalIgnoreCase);
            await mktTx.RollbackToSavepointAsync("sp_update");

            await mktTx.CreateSavepointAsync("sp_delete");
            var pgDeleteEx = await Assert.ThrowsAsync<PostgresException>(async () =>
                await mktDb.Database.ExecuteSqlRawAsync(
                    "DELETE FROM marketplace.bid_revision_history WHERE revision_id = {0}",
                    rev.RevisionId));
            Assert.Contains("append-only", pgDeleteEx.MessageText, StringComparison.OrdinalIgnoreCase);
            await mktTx.RollbackToSavepointAsync("sp_delete");

            // 8. TransportPartner valid submission & withdrawal
            actor.ActorUserId = partnerId;
            actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            var partnerBidRes = await biddingSvc.SubmitBidAsync(
                cycle.PublishingCycleId,
                new SubmitBidRequest(105000m, ProposedVehicleId: null, DriverNotes: "Fleet ready"));
            Assert.True(partnerBidRes.IsSuccess);
            var withdrawRes = await biddingSvc.WithdrawBidAsync(
                partnerBidRes.Value!.BidId,
                new WithdrawBidRequest(partnerBidRes.Value.BidVersion, "Reassigned fleet"));
            Assert.True(withdrawRes.IsSuccess);
            Assert.Equal("Withdrawn", withdrawRes.Value!.BidStatus);

            // 9. FinanceAdmin CANNOT disqualify bid (403) and sees masked revisions (null)
            actor.ActorUserId = financeAdminId;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;
            var finDetails = await adminSvc.GetLoadDetailsAsync(load.LoadId);
            Assert.True(finDetails.IsSuccess);
            Assert.Equal(2, finDetails.Value!.Bids.Count);
            Assert.All(finDetails.Value.Bids, b => Assert.Null(b.Revisions));

            var finDisq = await adminSvc.DisqualifyBidAsync(
                load.LoadId,
                revisedBid.BidId,
                new DisqualifyBidRequest(revisedBid.BidVersion, "Cannot verify"));
            Assert.False(finDisq.IsSuccess);
            Assert.Equal(ErrorKind.Forbidden, finDisq.Error!.Kind);

            // 10. Admin DisqualifyBidAsync with stale ConcurrencyVersion -> 409 Conflict
            actor.ActorUserId = adminId;
            actor.ActorRole = HamoolaActorRoles.Admin;
            var staleDisq = await adminSvc.DisqualifyBidAsync(
                load.LoadId,
                revisedBid.BidId,
                new DisqualifyBidRequest(revisedBid.BidVersion - 1, "Stale version attempt"));
            Assert.False(staleDisq.IsSuccess);
            Assert.Equal(ErrorKind.Conflict, staleDisq.Error!.Kind);

            // 11. Admin DisqualifyBidAsync with current BidVersion -> DisqualifiedByAdmin & revisions visible to Admin
            var disqOk = await adminSvc.DisqualifyBidAsync(
                load.LoadId,
                revisedBid.BidId,
                new DisqualifyBidRequest(revisedBid.BidVersion, "Policy violation in notes"));
            Assert.True(disqOk.IsSuccess);
            var targetBidDto = disqOk.Value!.Bids.Single(b => b.BidId == revisedBid.BidId);
            Assert.Equal("DisqualifiedByAdmin", targetBidDto.BidStatus);
            Assert.Equal("Policy violation in notes", targetBidDto.ModerationReason);
            Assert.NotNull(targetBidDto.Revisions);
            Assert.Single(targetBidDto.Revisions!);

            // 12. Past BiddingDeadlineUtc -> lazy expiration rejects new bids with 409 Conflict
            time.CurrentUtc = FixedNowUtc.AddHours(5);
            actor.ActorUserId = partnerId;
            actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            var expiredSubmit = await biddingSvc.SubmitBidAsync(
                cycle.PublishingCycleId,
                new SubmitBidRequest(102000m, ProposedVehicleId: null));
            Assert.False(expiredSubmit.IsSuccess);
            Assert.Equal(ErrorKind.Conflict, expiredSubmit.Error!.Kind);
            Assert.Equal("Marketplace.Bids.BiddingDeadlineExpired", expiredSubmit.Error.Code);
        }
        finally
        {
            await mktTx.RollbackAsync();
            await trTx.RollbackAsync();
        }
    }
}
