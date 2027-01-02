using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Features.Escrow;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Domain.Escrow;
using Hamoola.Modules.Finance.Infrastructure.Persistence;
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

    [Fact]
    public async Task RealDatabase_PublishPreHold_IsIdempotentPromotableReleasableAndRejectsInsufficientFunds()
    {
        var ct = TestContext.Current.CancellationToken;
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        var marketplaceOptions = new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        var financeOptions = new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(connStr)
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var marketplaceDb = new MarketplaceDbContext(marketplaceOptions);
        await using var financeDb = new FinanceDbContext(financeOptions);
        await using var marketplaceTx = await marketplaceDb.Database.BeginTransactionAsync(ct);
        await using var financeTx = await financeDb.Database.BeginTransactionAsync(ct);

        var regionId = await QueryGuidAsync(marketplaceDb, "SELECT region_id FROM administration.regions WHERE is_active = true LIMIT 1", ct);
        var categoryId = await QueryGuidAsync(marketplaceDb, "SELECT cargo_category_id FROM administration.cargo_categories WHERE is_active = true LIMIT 1", ct);
        var truckTypeId = await QueryGuidAsync(marketplaceDb, "SELECT truck_type_id FROM administration.truck_types WHERE is_active = true LIMIT 1", ct);
        var actorId = Guid.CreateVersion7();
        var ownerId = Guid.CreateVersion7();
        var transactionRunner = new PostgresFinanceTransactionRunner(financeDb);
        var sequenceGenerator = new PostgresLedgerSequenceGenerator(financeDb);
        var ledger = new DoubleEntryLedgerService(financeDb, sequenceGenerator, transactionRunner, TimeProvider.System);
        var compensator = new EscrowLedgerCompensator(financeDb, ledger, TimeProvider.System);
        var escrowGateway = new FinanceEscrowGateway(financeDb, ledger, compensator, TimeProvider.System);
        var coordinator = new MarketplacePublishingCoordinator(marketplaceDb, TimeProvider.System, null, escrowGateway);

        await FundOwnerAsync(ledger, ownerId, actorId, 618_000m, "2c-integration-opening", ct);
        var fixedCommands = Enumerable.Range(1, 4)
            .Select(index => BuildCommand(
                Guid.CreateVersion7(), ownerId, actorId, regionId, categoryId, truckTypeId,
                "FixedPriceInstantBook", $"HML-DB-2C-{index}", $"2c-db-publish-{index}"))
            .ToArray();

        var first = await coordinator.PublishCycleAsync(fixedCommands[0], ct);
        Assert.True(first.IsSuccess, first.Error?.Code);
        var firstCycle = await marketplaceDb.LoadPublishingCycles.SingleAsync(c => c.PublishingCycleId == first.Value!.PublishingCycleId, ct);
        Assert.NotNull(firstCycle.PreHoldOperationId);
        var firstEscrow = await financeDb.EscrowOperations.SingleAsync(e => e.EscrowOperationId == firstCycle.PreHoldOperationId, ct);
        var firstCommitId = firstEscrow.HoldLedgerCommitId;
        Assert.Equal(firstCycle.PublishingCycleId, firstEscrow.PublishingCycleId);
        var preHoldCommit = await financeDb.LedgerCommits
            .Include(c => c.Entries)
            .SingleAsync(c => c.LedgerCommitId == firstCommitId, ct);
        Assert.Equal(2, preHoldCommit.Entries.Count);
        Assert.Equal(206_000m, preHoldCommit.Entries.Where(e => e.EntrySide == "Debit").Sum(e => e.Amount));
        Assert.Equal(206_000m, preHoldCommit.Entries.Where(e => e.EntrySide == "Credit").Sum(e => e.Amount));

        // Simulate a lost HTTP response: the same owner key returns the original cycle and hold.
        var replay = await coordinator.PublishCycleAsync(fixedCommands[0], ct);
        Assert.True(replay.IsSuccess);
        Assert.Equal(first.Value!.PublishingCycleId, replay.Value!.PublishingCycleId);
        Assert.Equal(firstCommitId, firstEscrow.HoldLedgerCommitId);

        var second = await coordinator.PublishCycleAsync(fixedCommands[1], ct);
        var third = await coordinator.PublishCycleAsync(fixedCommands[2], ct);
        var fourthAttempt = await coordinator.PublishCycleAsync(fixedCommands[3], ct);
        Assert.True(second.IsSuccess, second.Error?.Code);
        Assert.True(third.IsSuccess, third.Error?.Code);
        Assert.False(fourthAttempt.IsSuccess);
        Assert.Equal("Finance.Wallets.InsufficientAvailableBalance", fourthAttempt.Error?.Code);

        var wallet = await financeDb.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == ownerId && w.CurrencyCode == "YER", ct);
        Assert.Equal(0m, wallet.AvailableBalance);
        Assert.Equal(618_000m, wallet.HeldBalance);
        Assert.Equal(3, await financeDb.EscrowOperations.CountAsync(e => e.OwnerAccountId == ownerId, ct));

        // Open bidding publishes without creating a pre-hold even when it carries a suggested freight amount.
        var openCommand = BuildCommand(
            Guid.CreateVersion7(), ownerId, actorId, regionId, categoryId, truckTypeId,
            "OpenBidding", "HML-DB-2C-OPEN", "2c-db-open");
        var open = await coordinator.PublishCycleAsync(openCommand, ct);
        Assert.True(open.IsSuccess, open.Error?.Code);
        var openCycle = await marketplaceDb.LoadPublishingCycles.SingleAsync(c => c.PublishingCycleId == open.Value!.PublishingCycleId, ct);
        Assert.Null(openCycle.PreHoldOperationId);
        Assert.Equal(3, await financeDb.EscrowOperations.CountAsync(e => e.OwnerAccountId == ownerId, ct));
        var openWithoutFare = await coordinator.PublishCycleAsync(
            openCommand with
            {
                LoadId = Guid.CreateVersion7(),
                PublicLoadNumber = "HML-DB-2C-OPEN-NO-FARE",
                FreightPriceAmount = null,
                IdempotencyKey = "2c-db-open-no-fare",
            }, ct);
        Assert.True(openWithoutFare.IsSuccess, openWithoutFare.Error?.Code);
        Assert.Equal(3, await financeDb.EscrowOperations.CountAsync(e => e.OwnerAccountId == ownerId, ct));

        // Promotion reuses the pre-hold commit, so assignment adds no second debit.
        var awardId = Guid.CreateVersion7();
        var promoted = await escrowGateway.ExecuteAwardEscrowHoldAsync(new ExecuteAwardEscrowHoldCommand(
            firstCycle.LoadId, firstCycle.PublishingCycleId, awardId, ownerId, actorId, "YER",
            200_000m, 6_000m, 4_000m, 2, 0.03m, 0.02m,
            firstCycle.PreHoldOperationId, "2c-db-award-first"), ct);
        Assert.True(promoted.IsSuccess, promoted.Error?.Code);
        Assert.Equal(firstCommitId, promoted.Value!.HoldLedgerCommitId);
        Assert.Equal("ActiveEscrowHeld", firstEscrow.OperationStage);
        Assert.Equal(1, await financeDb.LedgerCommits.CountAsync(c => c.SourceOperationId == firstEscrow.EscrowOperationId && c.CommitType == "PublishPreHold", ct));

        // A closed pre-hold is released once and restores the exact held amount to available.
        var secondCycle = await marketplaceDb.LoadPublishingCycles.SingleAsync(c => c.PublishingCycleId == second.Value!.PublishingCycleId, ct);
        var secondEscrow = await financeDb.EscrowOperations.SingleAsync(e => e.EscrowOperationId == secondCycle.PreHoldOperationId, ct);
        var cycleManager = new MarketplaceCycleManagementGateway(
            marketplaceDb, new TestAccountDisplayReader(), TimeProvider.System, null, escrowGateway);
        var aborted = await cycleManager.AbortOrphanedPublishCycleAsync(
            secondCycle.PublishingCycleId, actorId, "TEST_CANCELLED", "Task 2C integration cancellation", ct);
        Assert.True(aborted.IsSuccess, aborted.Error?.Code);
        Assert.Equal("PreHoldReleased", secondEscrow.OperationStage);
        var release = await escrowGateway.ReleasePublishPreHoldAsync(new ReleasePublishPreHoldCommand(secondEscrow.EscrowOperationId, actorId, "Task 2C integration close retry"), ct);
        var duplicateRelease = await escrowGateway.ReleasePublishPreHoldAsync(new ReleasePublishPreHoldCommand(secondEscrow.EscrowOperationId, actorId, "Task 2C integration duplicate retry"), ct);
        Assert.True(release.IsSuccess);
        Assert.True(duplicateRelease.IsSuccess);
        Assert.Equal(release.Value!.ReleaseLedgerCommitId, duplicateRelease.Value!.ReleaseLedgerCommitId);
        Assert.Equal(1, await financeDb.LedgerCommits.CountAsync(c => c.SourceOperationId == secondEscrow.EscrowOperationId && c.CommitType == "PublishPreHoldRelease", ct));
        wallet = await financeDb.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == ownerId && w.CurrencyCode == "YER", ct);
        Assert.Equal(206_000m, wallet.AvailableBalance);
        Assert.Equal(412_000m, wallet.HeldBalance);

        await FundOwnerAsync(ledger, ownerId, actorId, 206_000m, "2c-integration-retry-fund", ct);
        var recoveredFourth = await coordinator.PublishCycleAsync(fixedCommands[3], ct);
        Assert.True(recoveredFourth.IsSuccess, recoveredFourth.Error?.Code);
        var fourthCycle = await marketplaceDb.LoadPublishingCycles.SingleAsync(c => c.PublishingCycleId == recoveredFourth.Value!.PublishingCycleId, ct);
        Assert.NotNull(fourthCycle.PreHoldOperationId);
        Assert.Equal(4, await financeDb.EscrowOperations.CountAsync(e => e.OwnerAccountId == ownerId, ct));
        Assert.Equal(4, await marketplaceDb.LoadPublishingCycles.CountAsync(c => c.OwnerAccountId == ownerId && c.PricingMode == "FixedPriceInstantBook", ct));

        var poorOwnerId = Guid.CreateVersion7();
        var poorCommand = BuildCommand(
            Guid.CreateVersion7(), poorOwnerId, actorId, regionId, categoryId, truckTypeId,
            "FixedPriceInstantBook", "HML-DB-2C-INSUFFICIENT", "2c-db-insufficient");
        var insufficient = await coordinator.PublishCycleAsync(poorCommand, ct);
        Assert.False(insufficient.IsSuccess);
        Assert.Equal("Finance.Wallets.InsufficientAvailableBalance", insufficient.Error?.Code);
        Assert.Equal(0, await marketplaceDb.LoadPublishingCycles.CountAsync(c => c.OwnerAccountId == poorOwnerId, ct));
        Assert.Equal(0, await financeDb.EscrowOperations.CountAsync(e => e.OwnerAccountId == poorOwnerId, ct));

        await financeTx.RollbackAsync(ct);
        await marketplaceTx.RollbackAsync(ct);
    }

    private static async Task FundOwnerAsync(
        DoubleEntryLedgerService ledger,
        Guid ownerId,
        Guid actorId,
        decimal amount,
        string idempotencyKey,
        CancellationToken ct)
    {
        var ensuredWallet = await ledger.EnsureWalletWithLedgerAccountAsync(ownerId, "YER", actorId, ct);
        Assert.True(ensuredWallet.IsSuccess, ensuredWallet.Error?.Code);
        var clearing = await ledger.EnsureSystemLedgerAccountAsync(
            DoubleEntryLedgerService.TopUpClearingCode,
            "Task 2C Test Funding Clearing",
            "YER",
            "Credit",
            actorId,
            ct);
        Assert.True(clearing.IsSuccess, clearing.Error?.Code);
        var commit = await ledger.PostBalancedCommitAsync(new PostLedgerCommitCommand(
            "Task2CTestFunding",
            idempotencyKey,
            "WalletTopUp",
            Guid.CreateVersion7(),
            "WalletTopUp",
            "YER",
            actorId,
            "Test-only funding, rolled back with the isolated test transaction.",
            [
                new PostLedgerLineCommand(clearing.Value!.LedgerAccountId, "NotApplicable", "Debit", amount),
                new PostLedgerLineCommand(ensuredWallet.Value!.LedgerAccount.LedgerAccountId, "Available", "Credit", amount),
            ]), ct);
        Assert.True(commit.IsSuccess, commit.Error?.Code);
    }

    private sealed class TestAccountDisplayReader : IAccountDisplayReader
    {
        public Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(
            IReadOnlyCollection<Guid> accountIds,
            CancellationToken ct = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, AccountDisplaySummary>>(
                new Dictionary<Guid, AccountDisplaySummary>());
    }

    private static async Task<Guid> QueryGuidAsync(
        MarketplaceDbContext db,
        string sql,
        CancellationToken ct = default)
    {
        var conn = db.Database.GetDbConnection();
        await using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        var val = await cmd.ExecuteScalarAsync(ct);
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
