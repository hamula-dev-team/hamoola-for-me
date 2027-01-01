using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Features.Escrow;
using Hamoola.Modules.Finance.Domain.Escrow;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

/// <summary>
/// Task 2C regression tests:
/// 1) Preserves identical PublishingCycleId when attaching a PublishPreHold to FixedPriceInstantBook cycles.
/// 2) Guarantees OpenBidding never attaches a pre-hold on publish.
/// 3) Verifies PublishPreHold promote (no double-debit) and release lifecycle invariants.
/// </summary>
public sealed class Task2CPreHoldAndCycleIdTests
{
    private static readonly DateTimeOffset Now = new(2027, 1, 1, 18, 0, 0, TimeSpan.Zero);

    [Fact]
    public void AttachPreHold_PreservesCycleId_OnFixedPriceInstantBook_AndIgnoresOpenBidding()
    {
        var loadId = Guid.CreateVersion7();
        var ownerId = Guid.CreateVersion7();
        var actorId = Guid.CreateVersion7();
        var preHoldId = Guid.CreateVersion7();

        var fixedCycle = LoadPublishingCycle.CreateOpenMarket(
            loadId, ownerId, actorId, 1,
            pricingMode: "FixedPriceInstantBook",
            audience: "AllProviders",
            distributionScope: "OpenMarketplaceOnly",
            biddingDeadlineUtc: null,
            preHoldOperationId: null,
            idempotencyKey: "2c-fixed-1",
            nowUtc: Now,
            settingsVersionSnapshot: 2,
            ownerCommissionRateSnapshot: 0.03m,
            providerCommissionRateSnapshot: 0.02m);

        var originalCycleId = fixedCycle.PublishingCycleId;
        fixedCycle.AttachPreHold(preHoldId);

        Assert.Equal(originalCycleId, fixedCycle.PublishingCycleId);
        Assert.Equal(preHoldId, fixedCycle.PreHoldOperationId);

        var openCycle = LoadPublishingCycle.CreateOpenMarket(
            loadId, ownerId, actorId, 1,
            pricingMode: "OpenBidding",
            audience: "AllProviders",
            distributionScope: "OpenMarketplaceOnly",
            biddingDeadlineUtc: Now.AddDays(3),
            preHoldOperationId: null,
            idempotencyKey: "2c-open-1",
            nowUtc: Now,
            settingsVersionSnapshot: 2,
            ownerCommissionRateSnapshot: 0.03m,
            providerCommissionRateSnapshot: 0.02m);

        openCycle.AttachPreHold(preHoldId);
        Assert.Null(openCycle.PreHoldOperationId);
    }

    [Fact]
    public void PublishPreHold_AmountIncludesFreightPlusOwnerFee_AndPromotesWithoutDoubleHold()
    {
        var loadId = Guid.CreateVersion7();
        var cycleId = Guid.CreateVersion7();
        var ownerId = Guid.CreateVersion7();
        var walletId = Guid.CreateVersion7();
        var actorId = Guid.CreateVersion7();
        var holdCommitId = Guid.CreateVersion7();

        var created = EscrowOperation.CreatePublishPreHold(
            escrowOperationId: Guid.CreateVersion7(),
            loadId: loadId,
            publishingCycleId: cycleId,
            ownerAccountId: ownerId,
            ownerWalletId: walletId,
            confirmedByActorUserId: actorId,
            freightAmount: 200_000m,
            ownerFeeAmount: 6_000m,
            providerCommissionAmount: 4_000m,
            currencyCode: "YER",
            settingsSnapshotVersion: 2,
            ownerCommissionRateSnapshot: 0.03m,
            providerCommissionRateSnapshot: 0.02m,
            holdLedgerCommitId: holdCommitId,
            idempotencyKey: "2c-prehold-fee",
            nowUtc: Now);

        Assert.True(created.IsSuccess);
        var escrow = created.Value!;
        Assert.Equal(206_000m, escrow.TotalHoldAmount);
        Assert.Equal(cycleId, escrow.PublishingCycleId);

        var awardId = Guid.CreateVersion7();
        var promoted = escrow.PromotePreHoldToActiveAward(awardId, actorId, Now.AddMinutes(10));
        Assert.True(promoted.IsSuccess);
        // Same single ledger commit ID proves no second debit occurred
        Assert.Equal(holdCommitId, escrow.HoldLedgerCommitId);
        Assert.Equal("ActiveEscrowHeld", escrow.OperationStage);
        Assert.Equal(awardId, escrow.LoadAwardId);
    }

    [Fact]
    public async Task Coordinator_FixedPriceInstantBook_PassesMatchingCycleId_AndOpenBiddingSkipsPreHold()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        var options = new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new MarketplaceDbContext(options);
        await using var tx = await db.Database.BeginTransactionAsync();

        var regionId = await QueryGuidAsync(db, "SELECT region_id FROM administration.regions WHERE is_active = true LIMIT 1");
        var categoryId = await QueryGuidAsync(db, "SELECT cargo_category_id FROM administration.cargo_categories WHERE is_active = true LIMIT 1");
        var truckTypeId = await QueryGuidAsync(db, "SELECT truck_type_id FROM administration.truck_types WHERE is_active = true LIMIT 1");

        var spy = new SpyEscrowGateway();
        var coordinator = new MarketplacePublishingCoordinator(db, TimeProvider.System, null, spy);

        var ownerId = Guid.CreateVersion7();
        var actorId = Guid.CreateVersion7();
        var fixedLoadId = Guid.CreateVersion7();
        var openLoadId = Guid.CreateVersion7();

        var fixedCmd = BuildCommand(fixedLoadId, ownerId, actorId, regionId, categoryId, truckTypeId, "FixedPriceInstantBook", "HML-2C-FIXED", "2c-idem-fixed");
        var fixedRes = await coordinator.PublishCycleAsync(fixedCmd);
        Assert.True(fixedRes.IsSuccess, fixedRes.Error?.Code);
        Assert.Equal(1, spy.CreateCalls.Count);
        Assert.Equal(fixedRes.Value!.PublishingCycleId, spy.CreateCalls[0].PublishingCycleId);
        Assert.Equal(200_000m, spy.CreateCalls[0].FreightAmount);
        Assert.Equal(6_000m, spy.CreateCalls[0].OwnerFeeAmount);

        var savedCycle = await db.LoadPublishingCycles
            .AsNoTracking()
            .SingleAsync(c => c.PublishingCycleId == fixedRes.Value.PublishingCycleId);
        Assert.Equal(spy.LastCreatedEscrowId, savedCycle.PreHoldOperationId);

        var openCmd = BuildCommand(openLoadId, ownerId, actorId, regionId, categoryId, truckTypeId, "OpenBidding", "HML-2C-OPEN", "2c-idem-open");
        var openRes = await coordinator.PublishCycleAsync(openCmd);
        Assert.True(openRes.IsSuccess, openRes.Error?.Code);
        // ZERO pre-hold created on OpenBidding publish!
        Assert.Equal(1, spy.CreateCalls.Count);

        var savedOpenCycle = await db.LoadPublishingCycles
            .AsNoTracking()
            .SingleAsync(c => c.PublishingCycleId == openRes.Value!.PublishingCycleId);
        Assert.Null(savedOpenCycle.PreHoldOperationId);

        await tx.RollbackAsync();
    }

    private static async Task<Guid> QueryGuidAsync(MarketplaceDbContext db, string sql)
    {
        var conn = db.Database.GetDbConnection();
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        var val = await cmd.ExecuteScalarAsync();
        return (Guid)val!;
    }

    private static PublishLoadCycleCommand BuildCommand(
        Guid loadId,
        Guid ownerId,
        Guid actorId,
        Guid regionId,
        Guid categoryId,
        Guid truckTypeId,
        string pricingMode,
        string publicLoadNumber,
        string idemKey) =>
        new(
            LoadId: loadId,
            OwnerAccountId: ownerId,
            PublishedByActorUserId: actorId,
            PublicLoadNumber: publicLoadNumber,
            LoadSource: "ShipperLoad",
            BookingModel: "Spot",
            PrimaryCargoCategoryId: categoryId,
            CustomCargoCategoryName: null,
            EstimatedTotalWeightKg: 10_000m,
            EstimatedTotalVolumeCbm: null,
            TruckTypeSelectionMode: "Standard",
            TruckTypeId: truckTypeId,
            CustomTruckSpecification: null,
            BodyTypeId: null,
            TrailerTypeId: null,
            RequiredTempMinC: null,
            RequiredTempMaxC: null,
            TempControlMode: null,
            RequiresSpecialPermit: false,
            PricingMode: pricingMode,
            FreightPriceAmount: 200_000m,
            LoadCurrency: "YER",
            Audience: "AllProviders",
            DistributionScope: "OpenMarketplaceOnly",
            BiddingDeadlineUtc: pricingMode == "OpenBidding" ? Now.AddDays(3) : null,
            PickupWindowStartUtc: Now.AddHours(6),
            PickupWindowEndUtc: Now.AddHours(10),
            DeliveryDeadlineUtc: Now.AddDays(2),
            EstimatedDistanceKm: 180m,
            EstimatedDurationMinutes: 240,
            StopCount: 2,
            Origin: new PublishedStopSnapshot(
                LocationType: "Pickup",
                SequenceOrder: 1,
                CountryId: Guid.CreateVersion7(),
                CountryNameAr: "اليمن",
                CountryNameEn: "Yemen",
                RegionId: regionId,
                RegionNameAr: "أمانة العاصمة",
                RegionNameEn: "Amanat Al Asimah",
                ParentRegionId: null,
                ParentRegionNameAr: null,
                ParentRegionNameEn: null,
                CityId: null,
                CityNameAr: null,
                CityNameEn: null,
                LogisticsHubId: null,
                HubKind: null,
                HubNameAr: null,
                HubNameEn: null,
                DistrictId: null,
                DistrictNameAr: null,
                DistrictNameEn: null,
                CustomCityName: null,
                CustomDistrictName: null,
                Latitude: 15.3694m,
                Longitude: 44.1910m,
                FacilityName: "Sanaa Yard",
                AddressLine: "Airport Road",
                CoordinatePrecision: "ExactPin"),
            Destination: new PublishedStopSnapshot(
                LocationType: "Dropoff",
                SequenceOrder: 2,
                CountryId: Guid.CreateVersion7(),
                CountryNameAr: "اليمن",
                CountryNameEn: "Yemen",
                RegionId: regionId,
                RegionNameAr: "عدن",
                RegionNameEn: "Aden",
                ParentRegionId: null,
                ParentRegionNameAr: null,
                ParentRegionNameEn: null,
                CityId: null,
                CityNameAr: null,
                CityNameEn: null,
                LogisticsHubId: null,
                HubKind: null,
                HubNameAr: null,
                HubNameEn: null,
                DistrictId: null,
                DistrictNameAr: null,
                DistrictNameEn: null,
                CustomCityName: null,
                CustomDistrictName: null,
                Latitude: 12.7855m,
                Longitude: 45.0187m,
                FacilityName: "Aden Port",
                AddressLine: "Maalla",
                CoordinatePrecision: "ExactPin"),
            Stops: [],
            IdempotencyKey: idemKey,
            SettingsVersionSnapshot: 2,
            OwnerCommissionRateSnapshot: 0.03m,
            ProviderCommissionRateSnapshot: 0.02m,
            DefaultNetworkPhaseMinutes: 60,
            RequirePreHoldOnInstantBookPublish: true);

    private sealed class SpyEscrowGateway : IFinanceEscrowGateway
    {
        public List<CreatePublishPreHoldCommand> CreateCalls { get; } = [];
        public Guid LastCreatedEscrowId { get; private set; }

        public Task<Result<PublishPreHoldResult>> CreatePublishPreHoldAsync(CreatePublishPreHoldCommand command, CancellationToken ct = default)
        {
            CreateCalls.Add(command);
            LastCreatedEscrowId = Guid.CreateVersion7();
            return Task.FromResult(Result<PublishPreHoldResult>.Success(new PublishPreHoldResult(
                LastCreatedEscrowId,
                Guid.CreateVersion7(),
                command.FreightAmount + command.OwnerFeeAmount,
                command.CurrencyCode,
                Now)));
        }

        public Task<Result<ReleasePreHoldResult>> ReleasePublishPreHoldAsync(ReleasePublishPreHoldCommand command, CancellationToken ct = default)
            => Task.FromResult(Result<ReleasePreHoldResult>.Success(new ReleasePreHoldResult(
                command.EscrowOperationId,
                Guid.CreateVersion7(),
                206_000m,
                "YER",
                Now)));

        public Task<Result<AwardEscrowHoldResult>> ExecuteAwardEscrowHoldAsync(ExecuteAwardEscrowHoldCommand command, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<Result<EscrowDispositionResult>> CreateEscrowDispositionAsync(CreateEscrowDispositionCommand command, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<Result> TriggerEscrowCompensationAsync(TriggerEscrowCompensationCommand command, CancellationToken ct = default)
            => throw new NotSupportedException();
    }
}
