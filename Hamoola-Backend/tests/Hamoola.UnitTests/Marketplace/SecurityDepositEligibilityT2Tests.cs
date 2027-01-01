using System.Reflection;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Finance.Application.Features.SecurityDeposits;
using Hamoola.Modules.Finance.Domain.SecurityDeposits;
using Hamoola.Modules.Finance.Domain.Wallets;
using Hamoola.Modules.Finance.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Features.Awarding;
using Hamoola.Modules.Marketplace.Application.Features.Bidding;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Identity;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

/// <summary>
/// T2 acceptance test suite verifying the unified Option-C security deposit eligibility contract
/// (<see cref="ISecurityDepositEligibilityReader.EvaluateEligibilityAsync"/>) across unit rules,
/// real PostgreSQL Finance queries, and cross-module Finance -&gt; Marketplace integration.
/// </summary>
public sealed class SecurityDepositEligibilityT2Tests(P01BTempDbFixture dbFixture) : IClassFixture<P01BTempDbFixture>
{
    private static readonly DateTimeOffset FixedNowUtc = new(2026, 12, 29, 12, 0, 0, TimeSpan.Zero);

    private sealed class StubTime(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Current { get; set; } = now;
        public override DateTimeOffset GetUtcNow() => Current;
    }

    private sealed class MutableActor(Guid actorUserId, Guid? accountId, string role) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId { get; set; } = actorUserId;
        public Guid? AccountId { get; set; } = accountId;
        public string ActorRole { get; set; } = role;
        public bool IsInAnyRole(params string[] allowedRoles)
            => allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class StubDecisionReader(
        Func<Guid, string?, string, DateTimeOffset, SecurityDepositEligibilityDecisionDto?> resolver)
        : ISecurityDepositEligibilityReader
    {
        public List<(Guid OwnerAccountId, string? RoleCode, string CurrencyCode)> Calls { get; } = [];

        public Task<SecurityDepositEligibilityDecisionDto> EvaluateEligibilityAsync(
            Guid ownerAccountId,
            string? actorRoleCode,
            string currencyCode,
            DateTimeOffset asOfUtc,
            CancellationToken ct = default)
        {
            Calls.Add((ownerAccountId, actorRoleCode, currencyCode));
            var res = resolver(ownerAccountId, actorRoleCode, currencyCode, asOfUtc);
            if (res is null)
            {
                throw new InvalidOperationException("Simulated eligibility failure.");
            }
            return Task.FromResult(res);
        }

        public Task<SecurityDepositStandingDto> GetStandingAsync(
            Guid ownerAccountId,
            string currencyCode,
            CancellationToken ct = default)
            => throw new NotSupportedException("Marketplace must use EvaluateEligibilityAsync, not legacy GetStandingAsync.");
    }

    private sealed class StubGovernanceReader : IGovernancePolicyReader
    {
        public Task<GovernancePublishingContextDto> GetPublishingContextAsync(CancellationToken ct = default)
        {
            var settings = new GovernanceSystemSettingsDto(
                SettingsVersion: 1,
                MinPickupLeadMinutes: 30,
                DefaultIndividualPickupWindowMinutes: 120,
                MaxPickupAdvanceDays: 30,
                PrePickupCutoffMinutes: 60,
                MaxActiveDraftsPerOwner: 20,
                MaxActivePublishedLoadsPerOwner: 15,
                MaxStopsPerLoad: 10,
                AllowMultistopForIndividual: false,
                MaxItemsPerLoad: 30,
                MaxCargoPhotosPerLoad: 6,
                MaxSupportingDocsPerLoad: 5,
                MaxCargoPhotoSizeMb: 10,
                MaxSupportingDocSizeMb: 25,
                MinNetworkPhaseMinutes: 15,
                MaxNetworkPhaseMinutes: 1440,
                DefaultNetworkPhaseMinutes: 60,
                MinBiddingWindowMinutes: 30,
                MaxBiddingWindowMinutes: 10080,
                MaxPublishingCyclesPerLoad: 10,
                RequirePreHoldOnInstantBookPublish: false,
                AllowOpenBiddingWithZeroBalance: true,
                MaxBidRevisionsPerBid: 5,
                BidWithdrawCutoffMinutes: 0,
                MaxPendingBidsPerIndependentDriver: 5,
                BiddingAntiSnipingThresholdMinutes: 0,
                BiddingAntiSnipingExtendMinutes: 0,
                BiddingAntiSnipingMaxExtensions: 0,
                MaxPendingBidsPerTransportPartner: 50);

            IReadOnlyList<GovernanceActorPolicyDto> actors =
            [
                new("TransportPartner", 0m, 0m, true, true, true, true, 100, null, true, true, true, true, MaxPendingBidsModes.InheritDefault),
                new("IndependentDriver", 0m, 0m, false, false, true, true, null, 5, true, true, true, true, MaxPendingBidsModes.CustomLimit),
            ];

            return Task.FromResult(new GovernancePublishingContextDto(settings, [], [], [], actors));
        }
    }

    private sealed class PermissiveProviderEligibilityGate : IProviderEligibilityGate
    {
        public Task<Result<ProviderBidEligibilityDto>> EnsureCanSubmitBidAsync(
            Guid actorUserId, Guid bidderAccountId, string bidderType, Guid? proposedVehicleId,
            string distributionScope, string currentPhase, Guid? networkOwnerAccountId, CancellationToken ct = default)
            => Task.FromResult(Result<ProviderBidEligibilityDto>.Success(
                new ProviderBidEligibilityDto(false)));
    }

    private sealed class CountingEscrowGateway : IFinanceEscrowGateway
    {
        public int HoldCalls { get; private set; }

        public Task<Result<AwardEscrowHoldResult>> ExecuteAwardEscrowHoldAsync(
            ExecuteAwardEscrowHoldCommand command, CancellationToken ct = default)
        {
            HoldCalls++;
            return Task.FromResult(Result<AwardEscrowHoldResult>.Success(
                new AwardEscrowHoldResult(Guid.CreateVersion7(), Guid.CreateVersion7(), command.FreightAmount + command.OwnerFeeAmount, command.CurrencyCode, FixedNowUtc)));
        }

        public Task<Result<EscrowDispositionResult>> CreateEscrowDispositionAsync(
            CreateEscrowDispositionCommand command, CancellationToken ct = default)
            => Task.FromResult(Result<EscrowDispositionResult>.Success(
                new EscrowDispositionResult(Guid.CreateVersion7(), "Completed", Guid.CreateVersion7(), FixedNowUtc)));

        public Task<Result> TriggerEscrowCompensationAsync(
            TriggerEscrowCompensationCommand command, CancellationToken ct = default)
            => Task.FromResult(Result.Success());
    }

    private sealed class NoOpTransportGateway : ITransportLoadOperationsGateway
    {
        public Task<IReadOnlyList<AdminLoadOperationSourceDto>> ListOperationalLoadsAsync(CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<AdminLoadOperationSourceDto>>([]);

        public Task<AdminLoadOperationSourceDto?> GetOperationalLoadByIdAsync(Guid loadId, CancellationToken ct = default)
            => Task.FromResult<AdminLoadOperationSourceDto?>(null);

        public Task<Result<AdminLoadStatusSyncResult>> SyncLoadStatusAsync(
            AdminLoadStatusSyncCommand command, CancellationToken ct = default)
            => Task.FromResult(Result<AdminLoadStatusSyncResult>.Success(
                new AdminLoadStatusSyncResult(command.LoadId, "Published", command.TargetLoadStatus, 2)));

        public Task<Result> QuarantineAttachmentAsync(
            Guid loadId, Guid attachmentId, Guid adminUserId, string actorRole, string reason, CancellationToken ct = default)
            => Task.FromResult(Result.Success());

        public Task<Result<DispatchDocumentsReadinessDto>> VerifyDispatchDocumentsReadinessAsync(
            Guid loadId, bool includeOwnerInternalDetails = false, CancellationToken ct = default)
            => Task.FromResult(Result<DispatchDocumentsReadinessDto>.Success(
                new DispatchDocumentsReadinessDto(loadId, true, "TestStub", null, "EscrowFunded", [])));
    }

    private static FinanceDbContext CreateFinanceDb(string connStr)
        => new(new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(connStr)
            .UseSnakeCaseNamingConvention()
            .Options);

    private static MarketplaceDbContext CreateMktDb(string connStr)
        => new(new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options);

    private static AdministrationDbContext CreateAdminDb(string connStr)
        => new(new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options);

    private static async Task<(Guid CargoCategoryId, Guid RegionId, Guid CityId)> LoadSeededCatalogRefsAsync(
        string connStr,
        CancellationToken ct)
    {
        await using var adminDb = CreateAdminDb(connStr);
        var cargoId = await adminDb.CargoCategories.AsNoTracking()
            .Where(c => c.IsActive)
            .Select(c => c.CargoCategoryId)
            .FirstAsync(ct);
        var city = await adminDb.Cities.AsNoTracking()
            .Where(c => c.IsActive)
            .Select(c => new { c.RegionId, c.CityId })
            .FirstAsync(ct);
        return (cargoId, city.RegionId, city.CityId);
    }

    private static (LoadPublishingCycle Cycle, LoadPublishingSnapshot Snapshot) CreateCycleFixture(
        Guid ownerAccountId,
        Guid cargoCategoryId,
        Guid regionId,
        Guid cityId,
        string pricingMode = "OpenBidding",
        decimal? fixedPrice = null,
        string currency = "YER")
    {
        var loadId = Guid.CreateVersion7();
        var cycle = LoadPublishingCycle.CreateOpenMarket(
            loadId: loadId,
            ownerAccountId: ownerAccountId,
            publishedByActorUserId: ownerAccountId,
            cycleNumber: 1,
            pricingMode: pricingMode,
            audience: "AllProviders",
            distributionScope: "OpenMarketplaceOnly",
            biddingDeadlineUtc: pricingMode == "OpenBidding" ? FixedNowUtc.AddDays(1) : null,
            preHoldOperationId: null,
            idempotencyKey: null,
            nowUtc: FixedNowUtc);

        var snapshot = LoadPublishingSnapshot.Create(
            cycle.PublishingCycleId, loadId, "HML-T2-" + loadId.ToString("N")[..6], "ShipperLoad", "Spot",
            cargoCategoryId, null, 5000m, null, "Standard", null, null, null, null,
            null, null, null, false, fixedPrice, currency,
            regionId, cityId, null, null, 12.78m, 45.01m,
            regionId, cityId, null, null, 2,
            FixedNowUtc.AddDays(2), FixedNowUtc.AddDays(3), null, 300m, null, "{}", FixedNowUtc);

        return (cycle, snapshot);
    }

    private static void SetProperty<T>(object target, string propertyName, T value)
    {
        var prop = target.GetType().GetProperty(propertyName, BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic)
            ?? throw new InvalidOperationException($"Property '{propertyName}' not found on {target.GetType().Name}.");
        prop.SetValue(target, value);
    }

    [Fact]
    public void DecisionDto_ContractSurface_ExposesMinimalNonLeakingFieldsOnly()
    {
        var props = typeof(SecurityDepositEligibilityDecisionDto)
            .GetProperties(BindingFlags.Public | BindingFlags.Instance)
            .Select(p => p.Name)
            .OrderBy(n => n, StringComparer.Ordinal)
            .ToArray();

        Assert.Equal(
            ["BlockReasonCode", "EligibilityStatus", "IsEligible", "ReplenishDueAtUtc"],
            props);
    }

    [Fact]
    public async Task PostgreSql_EvaluateEligibility_CoversFullPolicyAndWindowMatrix_ReadOnly()
    {
        var ct = TestContext.Current.CancellationToken;
        var connStr = dbFixture.BaseConnectionString;
        var adminId = Guid.CreateVersion7();

        await using var finDb = CreateFinanceDb(connStr);
        await using var tx = await finDb.Database.BeginTransactionAsync(ct);
        try
        {
            await finDb.Database.ExecuteSqlRawAsync("DELETE FROM finance.security_deposit_user_overrides;", ct);
            await finDb.Database.ExecuteSqlRawAsync("DELETE FROM finance.security_deposit_policies;", ct);

            var reader = new SecurityDepositEligibilityReader(finDb, new SecurityDepositPolicyResolver(finDb));

            // Missing policy -> Fail-Closed PolicyUnavailable (never implicit Exempt)
            var missingRes = await reader.EvaluateEligibilityAsync(Guid.CreateVersion7(), "TransportPartner", "YER", FixedNowUtc, ct);
            Assert.False(missingRes.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.PolicyUnavailable, missingRes.EligibilityStatus);
            Assert.Equal(SecurityDepositEligibilityBlockReasons.PolicyUnavailable, missingRes.BlockReasonCode);
            Assert.Null(missingRes.ReplenishDueAtUtc);

            finDb.SecurityDepositPolicies.AddRange(
                SecurityDepositPolicy.Create("IndividualShipper", "YER", "Exempt", null, null, null, null, 0m, 1, FixedNowUtc.AddDays(-10), null, "T2 exempt test policy", adminId, FixedNowUtc).Value!,
                SecurityDepositPolicy.Create("CommercialShipper", "YER", "OptionalBadge", null, null, null, null, 0m, 1, FixedNowUtc.AddDays(-10), null, "T2 optional test policy", adminId, FixedNowUtc).Value!,
                SecurityDepositPolicy.Create("TransportPartner", "YER", "FixedRequired", 50_000m, null, 72, 48, 10_000m, 1, FixedNowUtc.AddDays(-10), null, "T2 fixed required policy", adminId, FixedNowUtc).Value!,
                SecurityDepositPolicy.Create("IndependentDriver", "YER", "ProgressiveReserve", 30_000m, 0.05m, 72, 48, 5_000m, 1, FixedNowUtc.AddDays(-10), null, "T2 historical progressive", adminId, FixedNowUtc).Value!,
                SecurityDepositPolicy.Create("TransportPartner", "USD", "Exempt", null, null, null, null, 0m, 1, FixedNowUtc.AddDays(-10), null, "T2 USD exempt policy", adminId, FixedNowUtc).Value!);
            await finDb.SaveChangesAsync(ct);

            // Exempt -> eligible
            var exempt = await reader.EvaluateEligibilityAsync(Guid.CreateVersion7(), "IndividualShipper", "YER", FixedNowUtc, ct);
            Assert.True(exempt.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.Eligible, exempt.EligibilityStatus);
            Assert.Equal(SecurityDepositEligibilityBlockReasons.None, exempt.BlockReasonCode);
            Assert.Null(exempt.ReplenishDueAtUtc);

            // OptionalBadge -> eligible
            var optional = await reader.EvaluateEligibilityAsync(Guid.CreateVersion7(), "CommercialShipper", "YER", FixedNowUtc, ct);
            Assert.True(optional.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.Eligible, optional.EligibilityStatus);

            // Historical ProgressiveReserve -> Fail-Closed PolicyUnavailable
            var progressive = await reader.EvaluateEligibilityAsync(Guid.CreateVersion7(), "IndependentDriver", "YER", FixedNowUtc, ct);
            Assert.False(progressive.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.PolicyUnavailable, progressive.EligibilityStatus);

            // Invalid currency -> Fail-Closed PolicyUnavailable (never silently coerced to YER!)
            var badCcy = await reader.EvaluateEligibilityAsync(Guid.CreateVersion7(), "IndividualShipper", "??", FixedNowUtc, ct);
            Assert.False(badCcy.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.PolicyUnavailable, badCcy.EligibilityStatus);

            // New account (no wallet) under FixedRequired -> DepositRequired
            var newAccountId = Guid.CreateVersion7();
            var noWallet = await reader.EvaluateEligibilityAsync(newAccountId, "TransportPartner", "YER", FixedNowUtc, ct);
            Assert.False(noWallet.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.DepositRequired, noWallet.EligibilityStatus);
            Assert.Equal(SecurityDepositEligibilityBlockReasons.DepositRequired, noWallet.BlockReasonCode);
            Assert.Null(noWallet.ReplenishDueAtUtc);

            // Same account under USD (Exempt) -> Eligible (currency isolation)
            var usdEligible = await reader.EvaluateEligibilityAsync(newAccountId, "TransportPartner", "USD", FixedNowUtc, ct);
            Assert.True(usdEligible.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.Eligible, usdEligible.EligibilityStatus);

            // Full deposit (50,000 total) + temporary lock (30,000) + legacy shortfall (15,000) + historical expired uncovered case -> Eligible!
            var fundedId = Guid.CreateVersion7();
            var fundedWallet = Wallet.CreateActive(fundedId, "YER", FixedNowUtc).Value!;
            Assert.True(fundedWallet.ApplyLedgerDelta("SecurityDeposit", "Credit", 50_000m, 1, FixedNowUtc).IsSuccess);
            Assert.True(fundedWallet.LockSecurityDepositForCase(30_000m, FixedNowUtc).IsSuccess);
            Assert.True(fundedWallet.RecordSecurityDepositShortfall(15_000m, FixedNowUtc).IsSuccess);
            var historicalCase = SecurityDepositCase.OpenLock(
                "SDC-T2-HIST-" + fundedId.ToString("N")[..6],
                fundedId, null, null, null, "YER", "{}", 10_000m,
                "Historical settled uncovered claim", null, adminId, FixedNowUtc.AddDays(-5)).Value!;
            Assert.True(historicalCase.MarkSettled(
                1, "PlatformPenalty", 0m, 25_000m, 15_000m, null, "Historical penalty", null,
                adminId, null, FixedNowUtc.AddDays(-4), true, FixedNowUtc.AddDays(-5), FixedNowUtc.AddDays(9)).IsSuccess);
            finDb.Wallets.Add(fundedWallet);
            finDb.SecurityDepositCases.Add(historicalCase);
            await finDb.SaveChangesAsync(ct);

            var fundedDecision = await reader.EvaluateEligibilityAsync(fundedId, "TransportPartner", "YER", FixedNowUtc, ct);
            Assert.True(fundedDecision.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.Eligible, fundedDecision.EligibilityStatus);
            Assert.Null(fundedDecision.ReplenishDueAtUtc);

            // Gap (20,000 < 50,000) with active wallet-level grace window + older expired case -> wallet window wins!
            var graceId = Guid.CreateVersion7();
            var graceWallet = Wallet.CreateActive(graceId, "YER", FixedNowUtc).Value!;
            Assert.True(graceWallet.ApplyLedgerDelta("SecurityDeposit", "Credit", 20_000m, 1, FixedNowUtc).IsSuccess);
            SetProperty(graceWallet, nameof(Wallet.ReplenishmentStartedAtUtc), (DateTimeOffset?)FixedNowUtc.AddHours(-10));
            SetProperty(graceWallet, nameof(Wallet.ReplenishmentDueAtUtc), (DateTimeOffset?)FixedNowUtc.AddHours(2));
            var oldCase = SecurityDepositCase.OpenLock(
                "SDC-T2-OLD-" + graceId.ToString("N")[..6],
                graceId, null, null, null, "YER", "{}", 5_000m,
                "Old settled case", null, adminId, FixedNowUtc.AddDays(-20)).Value!;
            Assert.True(oldCase.MarkSettled(
                1, "PlatformPenalty", 0m, 6_000m, 1_000m, null, "Old penalty", null,
                adminId, null, FixedNowUtc.AddDays(-19), true, FixedNowUtc.AddDays(-20), FixedNowUtc.AddDays(-6)).IsSuccess);
            finDb.Wallets.Add(graceWallet);
            finDb.SecurityDepositCases.Add(oldCase);
            await finDb.SaveChangesAsync(ct);

            var inGrace = await reader.EvaluateEligibilityAsync(graceId, "TransportPartner", "YER", FixedNowUtc, ct);
            Assert.True(inGrace.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.InGracePeriod, inGrace.EligibilityStatus);
            Assert.Equal(SecurityDepositEligibilityBlockReasons.None, inGrace.BlockReasonCode);
            Assert.Equal(FixedNowUtc.AddHours(2), inGrace.ReplenishDueAtUtc);

            var exactBoundary = await reader.EvaluateEligibilityAsync(graceId, "TransportPartner", "YER", FixedNowUtc.AddHours(2), ct);
            Assert.False(exactBoundary.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.ReplenishmentOverdue, exactBoundary.EligibilityStatus);
            Assert.Equal(SecurityDepositEligibilityBlockReasons.ReplenishmentOverdue, exactBoundary.BlockReasonCode);

            var expired = await reader.EvaluateEligibilityAsync(graceId, "TransportPartner", "YER", FixedNowUtc.AddHours(3), ct);
            Assert.False(expired.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.ReplenishmentOverdue, expired.EligibilityStatus);

            // Gap without grace window -> DepositRequired
            var noGraceId = Guid.CreateVersion7();
            var noGraceWallet = Wallet.CreateActive(noGraceId, "YER", FixedNowUtc).Value!;
            Assert.True(noGraceWallet.ApplyLedgerDelta("SecurityDeposit", "Credit", 10_000m, 1, FixedNowUtc).IsSuccess);
            finDb.Wallets.Add(noGraceWallet);
            await finDb.SaveChangesAsync(ct);
            var noGraceDecision = await reader.EvaluateEligibilityAsync(noGraceId, "TransportPartner", "YER", FixedNowUtc, ct);
            Assert.False(noGraceDecision.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.DepositRequired, noGraceDecision.EligibilityStatus);

            // Active user override (Exempt) overrides global FixedRequired; once expired, falls back!
            var overrideExempt = SecurityDepositUserOverride.Create(
                noGraceId, "YER", "Exempt", null, null, null, null, null,
                "T2 active exemption override", FixedNowUtc.AddHours(-1), FixedNowUtc.AddHours(5), adminId, FixedNowUtc).Value!;
            finDb.SecurityDepositUserOverrides.Add(overrideExempt);
            await finDb.SaveChangesAsync(ct);

            var whileOverrideActive = await reader.EvaluateEligibilityAsync(noGraceId, "TransportPartner", "YER", FixedNowUtc, ct);
            Assert.True(whileOverrideActive.IsEligible);

            var afterOverrideExpired = await reader.EvaluateEligibilityAsync(noGraceId, "TransportPartner", "YER", FixedNowUtc.AddHours(6), ct);
            Assert.False(afterOverrideExpired.IsEligible);
            Assert.Equal(SecurityDepositEligibilityStatuses.DepositRequired, afterOverrideExpired.EligibilityStatus);

            // Read-only guarantee: wallet state unchanged
            var walletCheck = await finDb.Wallets.AsNoTracking().SingleAsync(w => w.WalletId == graceWallet.WalletId, ct);
            Assert.Equal(20_000m, walletCheck.SecurityDepositBalance);
            Assert.Equal(FixedNowUtc.AddHours(2), walletCheck.ReplenishmentDueAtUtc);
            Assert.Equal(2, walletCheck.ConcurrencyVersion);
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    [Fact]
    public async Task Marketplace_UsesCompanyAccountForPartnerDispatcher_ProtectsShipper_AndAllowsWithdraw()
    {
        var ct = TestContext.Current.CancellationToken;
        var connStr = dbFixture.ConnectionString;
        var shipperId = Guid.CreateVersion7();
        var companyAccountId = Guid.CreateVersion7();
        var employeeActorUserId = Guid.CreateVersion7();
        var (cargoId, regionId, cityId) = await LoadSeededCatalogRefsAsync(connStr, ct);

        var (bidCycle, bidSnap) = CreateCycleFixture(shipperId, cargoId, regionId, cityId, "OpenBidding");
        var (instantCycle, instantSnap) = CreateCycleFixture(shipperId, cargoId, regionId, cityId, "FixedPriceInstantBook", 100_000m);

        await using (var seedDb = CreateMktDb(connStr))
        {
            seedDb.LoadPublishingCycles.AddRange(bidCycle, instantCycle);
            seedDb.LoadPublishingSnapshots.AddRange(bidSnap, instantSnap);
            await seedDb.SaveChangesAsync(ct);
        }

        try
        {
            var time = new StubTime(FixedNowUtc);
            var gov = new StubGovernanceReader();
            var gate = new PermissiveProviderEligibilityGate();
            var escrow = new CountingEscrowGateway();
            var decision = new SecurityDepositEligibilityDecisionDto(
                true, SecurityDepositEligibilityStatuses.Eligible, SecurityDepositEligibilityBlockReasons.None);
            var reader = new StubDecisionReader((_, _, _, _) => decision);

            // PartnerDispatcher with missing AccountId MUST fail Forbidden (never fall back to personal employee ID!)
            await using (var aDb = CreateAdminDb(connStr))
            await using (var mDb = CreateMktDb(connStr))
            {
                var missingAccountActor = new MutableActor(employeeActorUserId, null, HamoolaActorRoles.PartnerDispatcher);
                var svcMissing = new BiddingService(mDb, missingAccountActor, gate, gov, new GeographyReferenceReader(aDb), time, reader);
                var forbiddenRes = await svcMissing.SubmitBidAsync(bidCycle.PublishingCycleId, new SubmitBidRequest(100_000m), ct);
                Assert.False(forbiddenRes.IsSuccess);
                Assert.Equal("Common.Auth.Forbidden", forbiddenRes.Error!.Code);
                Assert.Empty(reader.Calls);
            }

            // Valid PartnerDispatcher -> evaluates companyAccountId + "TransportPartner", NOT employeeActorUserId
            Guid bidId;
            int bidVersion;
            await using (var aDb = CreateAdminDb(connStr))
            await using (var mDb = CreateMktDb(connStr))
            {
                var empActor = new MutableActor(employeeActorUserId, companyAccountId, HamoolaActorRoles.PartnerDispatcher);
                var svc = new BiddingService(mDb, empActor, gate, gov, new GeographyReferenceReader(aDb), time, reader);
                var submitOk = await svc.SubmitBidAsync(bidCycle.PublishingCycleId, new SubmitBidRequest(120_000m), ct);
                Assert.True(submitOk.IsSuccess, submitOk.Error?.Code);
                bidId = submitOk.Value!.BidId;
                bidVersion = submitOk.Value.BidVersion;
                Assert.Single(reader.Calls);
                Assert.Equal((companyAccountId, "TransportPartner", "YER"), reader.Calls[0]);
            }

            // DepositRequired blocks ReviseBid & InstantBook with SecurityDepositRequired;
            // AcceptBid returns neutral ProviderTemporarilyUnavailable (zero leak to shipper!).
            decision = new SecurityDepositEligibilityDecisionDto(
                false, SecurityDepositEligibilityStatuses.DepositRequired, SecurityDepositEligibilityBlockReasons.DepositRequired);

            await using (var aDb = CreateAdminDb(connStr))
            await using (var mDb = CreateMktDb(connStr))
            {
                var empActor = new MutableActor(employeeActorUserId, companyAccountId, HamoolaActorRoles.PartnerDispatcher);
                var bidSvc = new BiddingService(mDb, empActor, gate, gov, new GeographyReferenceReader(aDb), time, reader);
                var reviseBlocked = await bidSvc.ReviseBidAsync(bidId, new ReviseBidRequest(bidVersion, 110_000m), ct);
                Assert.False(reviseBlocked.IsSuccess);
                Assert.Equal("Marketplace.Eligibility.SecurityDepositRequired", reviseBlocked.Error!.Code);

                var awardSvc = new AwardingService(mDb, empActor, escrow, new NoOpTransportGateway(), gate, new FailClosedNetworkMembershipReader(), time, reader, gov);
                var instantBlocked = await awardSvc.InstantBookAsync(instantCycle.PublishingCycleId, new InstantBookRequest(instantCycle.CycleVersion, null, null), ct);
                Assert.False(instantBlocked.IsSuccess);
                Assert.Equal("Marketplace.Eligibility.SecurityDepositRequired", instantBlocked.Error!.Code);
                Assert.Equal(0, escrow.HoldCalls);
            }

            await using (var mDb = CreateMktDb(connStr))
            {
                var shipperActor = new MutableActor(shipperId, shipperId, HamoolaActorRoles.ShipperOwner);
                var awardSvc = new AwardingService(mDb, shipperActor, escrow, new NoOpTransportGateway(), gate, new FailClosedNetworkMembershipReader(), time, reader, gov);
                var acceptBlocked = await awardSvc.AcceptBidAsync(bidCycle.PublishingCycleId, bidId, new AcceptBidRequest(bidCycle.CycleVersion, bidVersion, null), ct);
                Assert.False(acceptBlocked.IsSuccess);
                Assert.Equal("Marketplace.Awards.ProviderTemporarilyUnavailable", acceptBlocked.Error!.Code);
                Assert.Equal(0, escrow.HoldCalls);
            }

            // WithdrawBid remains allowed even when blocked!
            await using (var aDb = CreateAdminDb(connStr))
            await using (var mDb = CreateMktDb(connStr))
            {
                var empActor = new MutableActor(employeeActorUserId, companyAccountId, HamoolaActorRoles.PartnerDispatcher);
                var bidSvc = new BiddingService(mDb, empActor, gate, gov, new GeographyReferenceReader(aDb), time, reader);
                var withdrawOk = await bidSvc.WithdrawBidAsync(bidId, new WithdrawBidRequest(bidVersion, "Withdrawing while blocked"), ct);
                Assert.True(withdrawOk.IsSuccess, withdrawOk.Error?.Code);
                Assert.Equal("Withdrawn", withdrawOk.Value!.BidStatus);
            }
        }
        finally
        {
            // P01BTempDbFixture drops the entire ephemeral marketplace DB after the class finishes;
            // marketplace.load_publishing_snapshots is protected by an append-only DELETE trigger.
            await Task.CompletedTask;
        }
    }

    [Fact]
    public async Task CrossModule_RealFinanceReader_WithMarketplaceBiddingService_EnforcesPostgresPolicy()
    {
        var ct = TestContext.Current.CancellationToken;
        var finConnStr = dbFixture.ConnectionString;
        var mktConnStr = dbFixture.ConnectionString;

        await using (var migrateFin = CreateFinanceDb(finConnStr))
        {
            await migrateFin.Database.MigrateAsync(ct);
        }

        var adminId = Guid.CreateVersion7();
        var shipperId = Guid.CreateVersion7();
        var companyId = Guid.CreateVersion7();
        var employeeId = Guid.CreateVersion7();

        // Ensure isolated temp DB has no pre-existing active TransportPartner/YER policy.
        await using (var probeDb = CreateFinanceDb(finConnStr))
        {
            var existing = await probeDb.SecurityDepositPolicies
                .Where(p => p.ActorRoleCode == "TransportPartner" && p.CurrencyCode == "YER" && p.IsActive)
                .ToListAsync(ct);
            Assert.Empty(existing);
        }

        var (cargoId, regionId, cityId) = await LoadSeededCatalogRefsAsync(mktConnStr, ct);
        var policy = SecurityDepositPolicy.Create(
            "TransportPartner", "YER", "FixedRequired", 50_000m, null, 72, 48, 10_000m, 1,
            FixedNowUtc.AddDays(-1), null, "T2 cross-module integration policy", adminId, FixedNowUtc).Value!;
        var (cycle, snap) = CreateCycleFixture(shipperId, cargoId, regionId, cityId, "OpenBidding");

        try
        {
            await using (var seedFin = CreateFinanceDb(finConnStr))
            {
                seedFin.SecurityDepositPolicies.Add(policy);
                await seedFin.SaveChangesAsync(ct);
            }

            await using (var seedMkt = CreateMktDb(mktConnStr))
            {
                seedMkt.LoadPublishingCycles.Add(cycle);
                seedMkt.LoadPublishingSnapshots.Add(snap);
                await seedMkt.SaveChangesAsync(ct);
            }

            var time = new StubTime(FixedNowUtc);
            var gov = new StubGovernanceReader();
            var gate = new PermissiveProviderEligibilityGate();
            var empActor = new MutableActor(employeeId, companyId, HamoolaActorRoles.PartnerDispatcher);

            // No wallet yet -> real Finance reader blocks Marketplace SubmitBid with DepositRequired
            await using (var finDb = CreateFinanceDb(finConnStr))
            await using (var aDb = CreateAdminDb(mktConnStr))
            await using (var mDb = CreateMktDb(mktConnStr))
            {
                var realReader = new SecurityDepositEligibilityReader(finDb, new SecurityDepositPolicyResolver(finDb));
                var bidSvc = new BiddingService(mDb, empActor, gate, gov, new GeographyReferenceReader(aDb), time, realReader);
                var blocked = await bidSvc.SubmitBidAsync(cycle.PublishingCycleId, new SubmitBidRequest(150_000m), ct);
                Assert.False(blocked.IsSuccess);
                Assert.Equal("Marketplace.Eligibility.SecurityDepositRequired", blocked.Error!.Code);
            }

            // Wallet with full deposit (50,000) + temporary lock (20,000) -> real Finance reader ALLOWS bid
            var wallet = Wallet.CreateActive(companyId, "YER", FixedNowUtc).Value!;
            Assert.True(wallet.ApplyLedgerDelta("SecurityDeposit", "Credit", 50_000m, 1, FixedNowUtc).IsSuccess);
            Assert.True(wallet.LockSecurityDepositForCase(20_000m, FixedNowUtc).IsSuccess);
            await using (var seedWalletDb = CreateFinanceDb(finConnStr))
            {
                seedWalletDb.Wallets.Add(wallet);
                await seedWalletDb.SaveChangesAsync(ct);
            }

            await using (var finDb2 = CreateFinanceDb(finConnStr))
            await using (var aDb2 = CreateAdminDb(mktConnStr))
            await using (var mDb2 = CreateMktDb(mktConnStr))
            {
                var realReader = new SecurityDepositEligibilityReader(finDb2, new SecurityDepositPolicyResolver(finDb2));
                var bidSvc = new BiddingService(mDb2, empActor, gate, gov, new GeographyReferenceReader(aDb2), time, realReader);
                var allowed = await bidSvc.SubmitBidAsync(cycle.PublishingCycleId, new SubmitBidRequest(150_000m), ct);
                Assert.True(allowed.IsSuccess, allowed.Error?.Code);
            }
        }
        finally
        {
            await using var cleanFin = CreateFinanceDb(finConnStr);
            await cleanFin.Database.ExecuteSqlAsync($"DELETE FROM finance.wallets WHERE owner_account_id = {companyId};", ct);
            await cleanFin.Database.ExecuteSqlAsync($"DELETE FROM finance.security_deposit_policies WHERE policy_id = {policy.PolicyId};", ct);
            // Ephemeral marketplace temp DB is dropped by P01BTempDbFixture.
        }
    }
}
