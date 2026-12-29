using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Application.Features.SecurityDeposits;
using Hamoola.Modules.Finance.Application.Features.Wallets;
using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.SecurityDeposits;
using Hamoola.Modules.Finance.Domain.Wallets;
using Hamoola.Modules.Finance.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Features.Bidding;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.UnitTests.Marketplace;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Finance;

/// <summary>
/// Comprehensive T3 real-PostgreSQL acceptance test suite covering Option C business rules:
/// multi-case locking, uncovered claim separation (50k/70k/20k), grace lifecycle, policy transitions,
/// ProgressiveReserve rejection, uncovered claim review resolution, refund guards, concurrency,
/// readiness check, ledger reconciliation, and live Finance -&gt; Marketplace eligibility switching.
/// </summary>
public sealed class SecurityDepositT3Tests(P01BTempDbFixture dbFixture) : IClassFixture<P01BTempDbFixture>
{
    private static readonly DateTimeOffset BaseUtc = new(2026, 12, 29, 10, 0, 0, TimeSpan.Zero);

    private sealed class MutableTime(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Current { get; set; } = now;
        public override DateTimeOffset GetUtcNow() => Current;
    }

    private sealed class MutableActor(Guid userId, string role, Guid? accountId = null) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId { get; set; } = userId;
        public Guid? AccountId { get; set; } = accountId ?? userId;
        public string ActorRole { get; set; } = role;
        public bool IsInAnyRole(params string[] allowedRoles)
            => allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class RoleAwareDisplayReader(Dictionary<Guid, AccountDisplaySummary> map) : IAccountDisplayReader
    {
        public Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(
            IReadOnlyCollection<Guid> accountIds,
            CancellationToken ct = default)
        {
            IReadOnlyDictionary<Guid, AccountDisplaySummary> res = accountIds
                .Where(id => map.ContainsKey(id))
                .ToDictionary(id => id, id => map[id]);
            return Task.FromResult(res);
        }
    }

    private sealed class StubGov : IGovernancePolicyReader
    {
        public Task<GovernancePublishingContextDto> GetPublishingContextAsync(CancellationToken ct = default)
        {
            var settings = new GovernanceSystemSettingsDto(
                1, 30, 120, 30, 60, 20, 15, 10, false, 30, 6, 5, 10, 25, 15, 1440, 60, 30, 10080, 10, false, true, 5, 0, 5, 0, 0, 0, 50);
            IReadOnlyList<GovernanceActorPolicyDto> actors =
            [
                new("TransportPartner", 0m, 0m, true, true, true, true, 100, null, true, true, true, true, MaxPendingBidsModes.InheritDefault),
            ];
            return Task.FromResult(new GovernancePublishingContextDto(settings, [], [], [], actors));
        }
    }

    private sealed class StubProviderGate : IProviderEligibilityGate
    {
        public Task<Result<ProviderBidEligibilityDto>> EnsureCanSubmitBidAsync(
            Guid actorUserId, Guid bidderAccountId, string bidderType, Guid? proposedVehicleId,
            string distributionScope, string currentPhase, Guid? networkOwnerAccountId, CancellationToken ct = default)
            => Task.FromResult(Result<ProviderBidEligibilityDto>.Success(new ProviderBidEligibilityDto(false)));
    }

    private static FinanceDbContext CreateFinDb(string connStr) => new(
        new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(connStr)
            .UseSnakeCaseNamingConvention()
            .Options);

    private static async Task SeedAvailableAsync(
        DoubleEntryLedgerService ledger,
        Guid ownerId,
        string currency,
        decimal amount,
        Guid actorUserId,
        CancellationToken ct)
    {
        var pair = await ledger.EnsureWalletWithLedgerAccountAsync(ownerId, currency, actorUserId, ct);
        Assert.True(pair.IsSuccess, pair.Error?.Code);
        var clearing = await ledger.EnsureSystemLedgerAccountAsync(
            DoubleEntryLedgerService.TopUpClearingCode, $"TopUp Clearing {currency}", currency, "Debit", actorUserId, ct);
        var commit = await ledger.PostBalancedCommitAsync(new PostLedgerCommitCommand(
            "WalletTopUp", $"t3-seed:{ownerId:N}:{currency}:{Guid.CreateVersion7():N}", "WalletTopUpRequest", Guid.CreateVersion7(),
            "WalletTopUp", currency, actorUserId, "T3 seed",
            [
                new PostLedgerLineCommand(clearing.Value!.LedgerAccountId, "NotApplicable", "Debit", amount),
                new PostLedgerLineCommand(pair.Value.LedgerAccount.LedgerAccountId, "Available", "Credit", amount),
            ]), ct);
        Assert.True(commit.IsSuccess, commit.Error?.Code);
    }

    [Fact]
    public async Task MultiCase_50kDeposit_CaseALock30k_CaseBLock15k_SettleA40k_Slashes35k_ProtectsCaseBLock()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = CreateFinDb(dbFixture.BaseConnectionString);
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        try
        {
            var adminId = Guid.CreateVersion7();
            var violatorId = Guid.CreateVersion7();
            var harmedId = Guid.CreateVersion7();
            const string ccy = "YER";
            var time = new MutableTime(BaseUtc);
            var actor = new MutableActor(adminId, HamoolaActorRoles.SuperAdmin);
            var display = new RoleAwareDisplayReader(new()
            {
                [violatorId] = new(violatorId, "Partner Co", "TRANSPORT_PARTNER", null),
                [harmedId] = new(harmedId, "Shipper Co", "SHIPPER_BUSINESS", null),
            });
            var seq = new PostgresLedgerSequenceGenerator(db);
            var txRunner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, seq, txRunner, time);
            var resolver = new SecurityDepositPolicyResolver(db);
            var elig = new SecurityDepositEligibilityReader(db, resolver);
            var svc = new SecurityDepositService(db, actor, display, resolver, ledger, txRunner, time, elig);
            var walletSvc = new WalletsAndLedgerService(db, actor, display, ledger, time);

            await db.Database.ExecuteSqlRawAsync("DELETE FROM finance.security_deposit_user_overrides; DELETE FROM finance.security_deposit_policies;", ct);
            var pol = await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                "TransportPartner", ccy, "FixedRequired", 50_000m, null, 72, 24, 0m, BaseUtc.AddDays(-1), null, "T3 multi-case policy", 14), ct);
            Assert.True(pol.IsSuccess, pol.Error?.Code);

            await SeedAvailableAsync(ledger, violatorId, ccy, 100_000m, adminId, ct);
            actor.ActorUserId = violatorId; actor.AccountId = violatorId; actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            Assert.True((await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 50_000m, "Initial 50k", "init-50k"), ct)).IsSuccess);

            actor.ActorUserId = adminId; actor.AccountId = adminId; actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            var caseA = (await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(violatorId, harmedId, null, "LD-A", ccy, 30_000m, "Case A lock 30k", null, "TransportPartner"), ct)).Value!;
            var caseB = (await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(violatorId, null, null, "LD-B", ccy, 15_000m, "Case B lock 15k", null, "TransportPartner"), ct)).Value!;

            var walletBefore = await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == violatorId && w.CurrencyCode == ccy, ct);
            Assert.Equal(50_000m, walletBefore.SecurityDepositBalance);
            Assert.Equal(45_000m, walletBefore.SecurityDepositLockedAmount);
            Assert.Equal(5_000m, walletBefore.SecurityDepositFreeBalance);

            // Settle Case A for 40,000 -> after releasing Case A lock (30k), free is 35k -> slash 35k, uncovered 5k, Case B 15k UNTOUCHED!
            var settledA = await svc.AdjudicateCaseAsync(caseA.CaseId, new AdjudicateSecurityDepositCaseRequest(
                caseA.ConcurrencyVersion, "CompensateCounterparty", 40_000m, 0m, harmedId, "Case A compensation 40k", null), ct);
            Assert.True(settledA.IsSuccess, settledA.Error?.Code);
            Assert.Equal(5_000m, settledA.Value!.ShortfallAmount);
            Assert.Equal(35_000m, settledA.Value.PaidCompensationAmount);
            Assert.Equal(5_000m, settledA.Value.UncoveredCompensationAmount);
            Assert.Equal(0m, settledA.Value.PaidPenaltyAmount);
            Assert.Equal("PendingReview", settledA.Value.UncoveredClaimReviewStatus);

            var walletAfter = await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == violatorId && w.CurrencyCode == ccy, ct);
            Assert.Equal(15_000m, walletAfter.SecurityDepositBalance);
            Assert.Equal(15_000m, walletAfter.SecurityDepositLockedAmount);
            Assert.Equal(0m, walletAfter.SecurityDepositFreeBalance);
            Assert.Equal(0m, walletAfter.SecurityDepositShortfallAmount);
            Assert.Equal(BaseUtc, walletAfter.ReplenishmentStartedAtUtc);
            Assert.Equal(BaseUtc.AddHours(72), walletAfter.ReplenishmentDueAtUtc);

            // Additional deduction during active grace window MUST NOT extend deadline!
            time.Current = BaseUtc.AddHours(20);
            var settledB = await svc.AdjudicateCaseAsync(caseB.CaseId, new AdjudicateSecurityDepositCaseRequest(
                caseB.ConcurrencyVersion, "PlatformPenalty", 0m, 5_000m, null, "Case B penalty 5k", null), ct);
            Assert.True(settledB.IsSuccess, settledB.Error?.Code);
            var walletAfterB = await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == violatorId && w.CurrencyCode == ccy, ct);
            Assert.Equal(10_000m, walletAfterB.SecurityDepositBalance);
            Assert.Equal(0m, walletAfterB.SecurityDepositLockedAmount);
            Assert.Equal(BaseUtc.AddHours(72), walletAfterB.ReplenishmentDueAtUtc); // NOT extended!

            var recon = await walletSvc.ReconcileWalletAsync(walletAfterB.WalletId, ct);
            Assert.True(recon.Value!.IsBalanced);
            Assert.Equal(0m, recon.Value.SecurityDepositDelta);
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    [Fact]
    public async Task UncoveredClaim_50kDeposit_70kComp_20kUncovered_Replenish50k_NeverSettlesClaim_AndReviewLifecycle()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = CreateFinDb(dbFixture.BaseConnectionString);
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        try
        {
            var adminId = Guid.CreateVersion7();
            var violatorId = Guid.CreateVersion7();
            var harmedId = Guid.CreateVersion7();
            const string ccy = "YER";
            var time = new MutableTime(BaseUtc);
            var actor = new MutableActor(adminId, HamoolaActorRoles.SuperAdmin);
            var display = new RoleAwareDisplayReader(new()
            {
                [violatorId] = new(violatorId, "Carrier", "TRANSPORT_PARTNER", null),
                [harmedId] = new(harmedId, "Shipper", "SHIPPER_BUSINESS", null),
            });
            var seq = new PostgresLedgerSequenceGenerator(db);
            var txRunner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, seq, txRunner, time);
            var resolver = new SecurityDepositPolicyResolver(db);
            var elig = new SecurityDepositEligibilityReader(db, resolver);
            var svc = new SecurityDepositService(db, actor, display, resolver, ledger, txRunner, time, elig);

            await db.Database.ExecuteSqlRawAsync("DELETE FROM finance.security_deposit_user_overrides; DELETE FROM finance.security_deposit_policies;", ct);
            // Custom 21-day review period, then verify omitting it preserves 21 (never resets to 14!).
            var pub1 = await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                "TransportPartner", ccy, "FixedRequired", 50_000m, null, 48, 0, 0m, BaseUtc.AddDays(-2), null, "Initial custom review days", 21), ct);
            Assert.True(pub1.IsSuccess);
            Assert.Equal(21, pub1.Value!.UncoveredClaimReviewDays);

            var pub2 = await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                "TransportPartner", ccy, "FixedRequired", 50_000m, null, 48, 0, 0m, BaseUtc.AddDays(-1), null, "Update preserving review days", null), ct);
            Assert.True(pub2.IsSuccess);
            Assert.Equal(21, pub2.Value!.UncoveredClaimReviewDays);

            // ProgressiveReserve MUST be rejected in R1!
            var progPolicy = await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                "IndependentDriver", ccy, "ProgressiveReserve", 30_000m, 0.05m, 48, 0, 0m, BaseUtc, null, "Attempt progressive"), ct);
            Assert.False(progPolicy.IsSuccess);
            Assert.Equal("Finance.SecurityDeposit.ModeNotSupportedInR1", progPolicy.Error!.Code);

            var progOverride = await svc.UpsertOverrideAsync(new UpsertSecurityDepositOverrideRequest(
                violatorId, ccy, "ProgressiveReserve", 30_000m, 0.05m, null, null, null, BaseUtc, null, "Attempt override progressive"), ct);
            Assert.False(progOverride.IsSuccess);
            Assert.Equal("Finance.SecurityDeposit.ModeNotSupportedInR1", progOverride.Error!.Code);

            // Readiness check warns on missing roles!
            var readiness = await svc.GetReadinessStatusAsync(ccy, ct);
            Assert.True(readiness.IsSuccess);
            Assert.False(readiness.Value!.IsReady);
            Assert.Contains(readiness.Value.Roles, r => r.ActorRoleCode == "IndependentDriver" && r.StatusCode == "MissingPolicy");

            await SeedAvailableAsync(ledger, violatorId, ccy, 200_000m, adminId, ct);
            actor.ActorUserId = violatorId; actor.AccountId = violatorId; actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            Assert.True((await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 50_000m, "Initial 50k", "u-50k"), ct)).IsSuccess);

            actor.ActorUserId = adminId; actor.AccountId = adminId; actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            var c1 = (await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(violatorId, harmedId, null, "LD-70K", ccy, 50_000m, "Damage 70k", null, "TransportPartner"), ct)).Value!;
            var settled = (await svc.AdjudicateCaseAsync(c1.CaseId, new AdjudicateSecurityDepositCaseRequest(
                c1.ConcurrencyVersion, "CompensateCounterparty", 70_000m, 0m, harmedId, "Original 70k comp reason", null), ct)).Value!;

            Assert.Equal(50_000m, settled.PaidCompensationAmount);
            Assert.Equal(20_000m, settled.ShortfallAmount);
            Assert.Equal("PendingReview", settled.UncoveredClaimReviewStatus);
            Assert.Equal(BaseUtc.AddDays(21), settled.UncoveredClaimReviewDueAtUtc);

            // Replenish 50,000: deposit 50,000, gap 0, claim STILL 20,000, harmed STILL 50,000!
            actor.ActorUserId = violatorId; actor.AccountId = violatorId; actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            var replenished = (await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 50_000m, "Replenish 50k", "u-rep-50k"), ct)).Value!;
            Assert.Equal(50_000m, replenished.SecurityDepositBalance);
            Assert.Equal(0m, replenished.ReplenishmentGapAmount);
            Assert.True(replenished.IsEligible);
            Assert.Equal(1, replenished.PendingUncoveredClaimsCount);
            Assert.Equal(20_000m, replenished.PendingUncoveredClaimsTotal);

            var harmedAfter = await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == harmedId && w.CurrencyCode == ccy, ct);
            Assert.Equal(50_000m, harmedAfter.AvailableBalance);

            // Deposit excess 10,000 (total 60,000) -> refund blocked while PendingReview is active!
            Assert.True((await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 10_000m, "Excess 10k", "u-exc-10k"), ct)).IsSuccess);
            var refundBlocked = await svc.RefundSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 10_000m, "Try refund", "r-1"), ct);
            Assert.False(refundBlocked.IsSuccess);
            Assert.Equal("Finance.SecurityDeposit.UncoveredClaimReviewActive", refundBlocked.Error!.Code);

            // Non-SuperAdmin cannot resolve uncovered claim review
            actor.ActorUserId = Guid.CreateVersion7(); actor.AccountId = actor.ActorUserId; actor.ActorRole = HamoolaActorRoles.FinanceAdmin;
            var forbiddenResolve = await svc.ResolveUncoveredClaimReviewAsync(c1.CaseId, new ResolveUncoveredClaimReviewRequest(settled.ConcurrencyVersion, "Closed", "Unauthorized close attempt"), ct);
            Assert.False(forbiddenResolve.IsSuccess);
            Assert.Equal("Finance.Access.SuperAdminRequired", forbiddenResolve.Error!.Code);

            // SuperAdmin resolves review as AcknowledgedExternal; original DecisionReason & ShortfallAmount preserved!
            actor.ActorUserId = adminId; actor.AccountId = adminId; actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            var resolvedReview = await svc.ResolveUncoveredClaimReviewAsync(c1.CaseId, new ResolveUncoveredClaimReviewRequest(
                settled.ConcurrencyVersion, "AcknowledgedExternal", "External agreement signed"), ct);
            Assert.True(resolvedReview.IsSuccess, resolvedReview.Error?.Code);
            Assert.Equal("AcknowledgedExternal", resolvedReview.Value!.UncoveredClaimReviewStatus);
            Assert.Equal("Original 70k comp reason", resolvedReview.Value.DecisionReason);
            Assert.Equal(20_000m, resolvedReview.Value.ShortfallAmount);
            Assert.Contains(adminId.ToString(), resolvedReview.Value.UncoveredClaimReviewNotes);

            // Duplicate review transition MUST fail!
            var dupResolve = await svc.ResolveUncoveredClaimReviewAsync(c1.CaseId, new ResolveUncoveredClaimReviewRequest(
                resolvedReview.Value.ConcurrencyVersion, "Waived", "Duplicate attempt"), ct);
            Assert.False(dupResolve.IsSuccess);
            Assert.Equal("Finance.SecurityDeposit.InvalidReviewTransition", dupResolve.Error!.Code);

            // Refund excess 10,000 now SUCCEEDS, and idempotent replay succeeds cleanly!
            actor.ActorUserId = violatorId; actor.AccountId = violatorId; actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            var refundOk = await svc.RefundSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 10_000m, "Refund excess", "r-ok-1"), ct);
            Assert.True(refundOk.IsSuccess, refundOk.Error?.Code);
            Assert.Equal(50_000m, refundOk.Value!.SecurityDepositBalance);
            Assert.Equal(0, refundOk.Value.PendingUncoveredClaimsCount);
            var refundReplay = await svc.RefundSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 10_000m, "Refund excess", "r-ok-1"), ct);
            Assert.True(refundReplay.IsSuccess, refundReplay.Error?.Code);
            Assert.Equal(50_000m, refundReplay.Value!.SecurityDepositBalance);

            // Refund below 50,000 minimum still rejected!
            var refundBelow = await svc.RefundSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 1_000m, "Below min", "r-below"), ct);
            Assert.False(refundBelow.IsSuccess);
            Assert.Equal("Finance.SecurityDeposit.BelowRequiredMinimum", refundBelow.Error!.Code);

            // New deduction after full replenishment starts a FRESH independent grace window!
            time.Current = BaseUtc.AddDays(30);
            actor.ActorUserId = adminId; actor.AccountId = adminId; actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            var c2 = (await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(violatorId, null, null, "LD-NEW", ccy, 10_000m, "New violation", null, "TransportPartner"), ct)).Value!;
            var s2 = (await svc.AdjudicateCaseAsync(c2.CaseId, new AdjudicateSecurityDepositCaseRequest(
                c2.ConcurrencyVersion, "PlatformPenalty", 0m, 10_000m, null, "New penalty", null), ct)).Value!;
            Assert.Equal(BaseUtc.AddDays(30).AddHours(48), s2.ReplenishDueAtUtc);
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    [Fact]
    public async Task PolicyTransitions_RaiseGrantsGraceToCompliantOnly_LowerClearsWindow_AndCancelReleasesLock()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = CreateFinDb(dbFixture.BaseConnectionString);
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        try
        {
            var adminId = Guid.CreateVersion7();
            var compliantId = Guid.CreateVersion7();
            var unmetId = Guid.CreateVersion7();
            const string ccy = "YER";
            var time = new MutableTime(BaseUtc);
            var actor = new MutableActor(adminId, HamoolaActorRoles.SuperAdmin);
            var display = new RoleAwareDisplayReader(new()
            {
                [compliantId] = new(compliantId, "Compliant Partner", "TRANSPORT_PARTNER", null),
                [unmetId] = new(unmetId, "New Unmet Partner", "TRANSPORT_PARTNER", null),
            });
            var seq = new PostgresLedgerSequenceGenerator(db);
            var txRunner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, seq, txRunner, time);
            var resolver = new SecurityDepositPolicyResolver(db);
            var svc = new SecurityDepositService(db, actor, display, resolver, ledger, txRunner, time);

            await db.Database.ExecuteSqlRawAsync("DELETE FROM finance.security_deposit_user_overrides; DELETE FROM finance.security_deposit_policies;", ct);
            Assert.True((await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                "TransportPartner", ccy, "FixedRequired", 50_000m, null, 72, 0, 0m, BaseUtc.AddDays(-2), null, "Base 50k"), ct)).IsSuccess);

            await SeedAvailableAsync(ledger, compliantId, ccy, 100_000m, adminId, ct);
            await SeedAvailableAsync(ledger, unmetId, ccy, 100_000m, adminId, ct);

            actor.ActorUserId = compliantId; actor.AccountId = compliantId; actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            Assert.True((await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 50_000m, "Meet 50k", "c-50"), ct)).IsSuccess);
            actor.ActorUserId = unmetId; actor.AccountId = unmetId; actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            Assert.True((await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 10_000m, "Partial 10k", "u-10"), ct)).IsSuccess);

            // Raise policy 50k -> 80k: compliant account gets 72h transitional grace; unmet account stays NULL (no grace!).
            actor.ActorUserId = adminId; actor.AccountId = adminId; actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            Assert.True((await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                "TransportPartner", ccy, "FixedRequired", 80_000m, null, 72, 0, 0m, BaseUtc.AddMinutes(-1), null, "Raise to 80k"), ct)).IsSuccess);

            var compW = await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == compliantId && w.CurrencyCode == ccy, ct);
            var unmetW = await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == unmetId && w.CurrencyCode == ccy, ct);
            Assert.Equal(BaseUtc.AddHours(72), compW.ReplenishmentDueAtUtc);
            Assert.Null(unmetW.ReplenishmentDueAtUtc);

            // Lower policy back to 50k -> compliant account's grace window cleared!
            Assert.True((await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                "TransportPartner", ccy, "FixedRequired", 50_000m, null, 72, 0, 0m, BaseUtc, null, "Lower back to 50k"), ct)).IsSuccess);
            var compAfterLower = await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == compliantId && w.CurrencyCode == ccy, ct);
            Assert.Null(compAfterLower.ReplenishmentDueAtUtc);

            // Cancel/Release restores lock cleanly
            var c = (await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(compliantId, null, null, "LD-CNCL", ccy, 15_000m, "Test cancel", null, "TransportPartner"), ct)).Value!;
            var cancelled = await svc.CancelCaseAsync(c.CaseId, new SecurityDepositCaseActionRequest(c.ConcurrencyVersion, "Dismissed after review"), ct);
            Assert.True(cancelled.IsSuccess, cancelled.Error?.Code);
            var compAfterCancel = await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == compliantId && w.CurrencyCode == ccy, ct);
            Assert.Equal(0m, compAfterCancel.SecurityDepositLockedAmount);
            Assert.Equal(50_000m, compAfterCancel.SecurityDepositBalance);
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    private static async Task EnsureFinanceSchemaAsync(string connStr, CancellationToken ct)
    {
        await using var finDb = new FinanceDbContext(
            new DbContextOptionsBuilder<FinanceDbContext>()
                .UseNpgsql(connStr, n => n.MigrationsHistoryTable("__EFMigrationsHistory", "finance"))
                .UseSnakeCaseNamingConvention()
                .Options);
        await finDb.Database.MigrateAsync(ct);
    }

    [Fact]
    public async Task CrossModule_LiveSlashAndExpiry_BlocksMarketplaceBid_ThenReplenishRestoresBid()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempConn = dbFixture.ConnectionString;
        await EnsureFinanceSchemaAsync(tempConn, ct);

        var adminId = Guid.CreateVersion7();
        var shipperId = Guid.CreateVersion7();
        var partnerId = Guid.CreateVersion7();
        var employeeId = Guid.CreateVersion7();
        var time = new MutableTime(BaseUtc);
        Guid cycleId;

        await using (var aDb = new AdministrationDbContext(new DbContextOptionsBuilder<AdministrationDbContext>().UseNpgsql(tempConn, n => n.UseNetTopologySuite()).UseSnakeCaseNamingConvention().Options))
        {
            var cargoId = await aDb.CargoCategories.AsNoTracking().Where(c => c.IsActive).Select(c => c.CargoCategoryId).FirstAsync(ct);
            var city = await aDb.Cities.AsNoTracking().Where(c => c.IsActive).Select(c => new { c.RegionId, c.CityId }).FirstAsync(ct);
            var loadId = Guid.CreateVersion7();
            var cycle = LoadPublishingCycle.CreateOpenMarket(loadId, shipperId, shipperId, 1, "OpenBidding", "AllProviders", "OpenMarketplaceOnly", BaseUtc.AddDays(5), null, null, BaseUtc);
            cycleId = cycle.PublishingCycleId;
            var snap = LoadPublishingSnapshot.Create(
                cycle.PublishingCycleId, loadId, "HML-T3-" + loadId.ToString("N")[..6], "ShipperLoad", "Spot",
                cargoId, null, 5000m, null, "Standard", null, null, null, null,
                null, null, null, false, null, "YER",
                city.RegionId, city.CityId, null, null, 12.78m, 45.01m,
                city.RegionId, city.CityId, null, null, 2,
                BaseUtc.AddDays(6), BaseUtc.AddDays(7), null, 300m, null, "{}", BaseUtc);
            await using var mSeed = new MarketplaceDbContext(new DbContextOptionsBuilder<MarketplaceDbContext>().UseNpgsql(tempConn, n => n.UseNetTopologySuite()).UseSnakeCaseNamingConvention().Options);
            mSeed.LoadPublishingCycles.Add(cycle);
            mSeed.LoadPublishingSnapshots.Add(snap);
            await mSeed.SaveChangesAsync(ct);
        }

        var display = new RoleAwareDisplayReader(new() { [partnerId] = new(partnerId, "T3 Partner", "TRANSPORT_PARTNER", null) });
        var actor = new MutableActor(adminId, HamoolaActorRoles.SuperAdmin);
        await using (var fDb = CreateFinDb(tempConn))
        {
            await fDb.Database.ExecuteSqlRawAsync("DELETE FROM finance.security_deposit_user_overrides; DELETE FROM finance.security_deposit_policies;", ct);
            var seq = new PostgresLedgerSequenceGenerator(fDb);
            var txRunner = new PostgresFinanceTransactionRunner(fDb);
            var ledger = new DoubleEntryLedgerService(fDb, seq, txRunner, time);
            var resolver = new SecurityDepositPolicyResolver(fDb);
            var elig = new SecurityDepositEligibilityReader(fDb, resolver);
            var svc = new SecurityDepositService(fDb, actor, display, resolver, ledger, txRunner, time, elig);

            Assert.True((await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                "TransportPartner", "YER", "FixedRequired", 50_000m, null, 24, 0, 0m, BaseUtc.AddDays(-1), null, "T3 live xmod policy"), ct)).IsSuccess);
            await SeedAvailableAsync(ledger, partnerId, "YER", 200_000m, adminId, ct);

            actor.ActorUserId = partnerId; actor.AccountId = partnerId; actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            Assert.True((await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest("YER", 50_000m, "Meet min", "xm-50"), ct)).IsSuccess);

            actor.ActorUserId = adminId; actor.AccountId = adminId; actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            var c = (await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(partnerId, null, null, "LD-XM", "YER", 20_000m, "Slash 20k", null, "TransportPartner"), ct)).Value!;
            Assert.True((await svc.AdjudicateCaseAsync(c.CaseId, new AdjudicateSecurityDepositCaseRequest(c.ConcurrencyVersion, "PlatformPenalty", 0m, 20_000m, null, "Penalty 20k", null), ct)).IsSuccess);
        }

        // Advance to exact 24h expiry -> Marketplace SubmitBidAsync MUST fail with SecurityDepositShortfall!
        time.Current = BaseUtc.AddHours(24);
        await using (var fDb = CreateFinDb(tempConn))
        await using (var aDb = new AdministrationDbContext(new DbContextOptionsBuilder<AdministrationDbContext>().UseNpgsql(tempConn, n => n.UseNetTopologySuite()).UseSnakeCaseNamingConvention().Options))
        await using (var mDb = new MarketplaceDbContext(new DbContextOptionsBuilder<MarketplaceDbContext>().UseNpgsql(tempConn, n => n.UseNetTopologySuite()).UseSnakeCaseNamingConvention().Options))
        {
            var empActor = new MutableActor(employeeId, HamoolaActorRoles.PartnerDispatcher, partnerId);
            var elig = new SecurityDepositEligibilityReader(fDb, new SecurityDepositPolicyResolver(fDb));
            var bidSvc = new BiddingService(mDb, empActor, new StubProviderGate(), new StubGov(), new GeographyReferenceReader(aDb), time, elig);
            var blocked = await bidSvc.SubmitBidAsync(cycleId, new SubmitBidRequest(150_000m), ct);
            Assert.False(blocked.IsSuccess);
            Assert.Equal("Marketplace.Eligibility.SecurityDepositShortfall", blocked.Error!.Code);
        }

        // Replenish 20,000 -> Marketplace SubmitBidAsync MUST succeed immediately!
        await using (var fDb = CreateFinDb(tempConn))
        {
            var seq = new PostgresLedgerSequenceGenerator(fDb);
            var txRunner = new PostgresFinanceTransactionRunner(fDb);
            var ledger = new DoubleEntryLedgerService(fDb, seq, txRunner, time);
            var resolver = new SecurityDepositPolicyResolver(fDb);
            var elig = new SecurityDepositEligibilityReader(fDb, resolver);
            var svc = new SecurityDepositService(fDb, new MutableActor(employeeId, HamoolaActorRoles.PartnerDispatcher, partnerId), display, resolver, ledger, txRunner, time, elig);
            Assert.True((await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest("YER", 20_000m, "Restore min", "xm-rep-20"), ct)).IsSuccess);
        }

        await using (var fDb = CreateFinDb(tempConn))
        await using (var aDb = new AdministrationDbContext(new DbContextOptionsBuilder<AdministrationDbContext>().UseNpgsql(tempConn, n => n.UseNetTopologySuite()).UseSnakeCaseNamingConvention().Options))
        await using (var mDb = new MarketplaceDbContext(new DbContextOptionsBuilder<MarketplaceDbContext>().UseNpgsql(tempConn, n => n.UseNetTopologySuite()).UseSnakeCaseNamingConvention().Options))
        {
            var empActor = new MutableActor(employeeId, HamoolaActorRoles.PartnerDispatcher, partnerId);
            var elig = new SecurityDepositEligibilityReader(fDb, new SecurityDepositPolicyResolver(fDb));
            var bidSvc = new BiddingService(mDb, empActor, new StubProviderGate(), new StubGov(), new GeographyReferenceReader(aDb), time, elig);
            var allowed = await bidSvc.SubmitBidAsync(cycleId, new SubmitBidRequest(150_000m), ct);
            Assert.True(allowed.IsSuccess, allowed.Error?.Code);
        }
    }

    [Fact]
    public async Task ConcurrentAdjudications_SerializeOnWalletLock_NoDoubleSlash_BalanceNeverBelowLocked()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempConn = dbFixture.ConnectionString;
        await EnsureFinanceSchemaAsync(tempConn, ct);

        var adminId = Guid.CreateVersion7();
        var partnerId = Guid.CreateVersion7();
        var time = new MutableTime(BaseUtc);
        var display = new RoleAwareDisplayReader(new() { [partnerId] = new(partnerId, "Conc Partner", "TRANSPORT_PARTNER", null) });
        Guid caseAId, caseBId;
        int caseAVer, caseBVer;

        await using (var fDb = CreateFinDb(tempConn))
        {
            var existingPol = await fDb.SecurityDepositPolicies.AnyAsync(p => p.ActorRoleCode == "TransportPartner" && p.CurrencyCode == "USD" && p.IsActive, ct);
            var seq = new PostgresLedgerSequenceGenerator(fDb);
            var txRunner = new PostgresFinanceTransactionRunner(fDb);
            var ledger = new DoubleEntryLedgerService(fDb, seq, txRunner, time);
            var resolver = new SecurityDepositPolicyResolver(fDb);
            var svc = new SecurityDepositService(fDb, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, resolver, ledger, txRunner, time);
            if (!existingPol)
            {
                Assert.True((await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                    "TransportPartner", "USD", "FixedRequired", 50_000m, null, 72, 0, 0m, BaseUtc.AddDays(-1), null, "Conc USD policy"), ct)).IsSuccess);
            }

            await SeedAvailableAsync(ledger, partnerId, "USD", 100_000m, adminId, ct);
            var depSvc = new SecurityDepositService(fDb, new MutableActor(partnerId, HamoolaActorRoles.PartnerDispatcher), display, resolver, ledger, txRunner, time);
            Assert.True((await depSvc.DepositSelfAsync(new SelfServiceSecurityDepositRequest("USD", 50_000m, "Conc 50k", "c50"), ct)).IsSuccess);

            var caseA = (await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(partnerId, null, null, "LC-A", "USD", 25_000m, "Conc lock A", null, "TransportPartner"), ct)).Value!;
            var caseB = (await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(partnerId, null, null, "LC-B", "USD", 25_000m, "Conc lock B", null, "TransportPartner"), ct)).Value!;
            caseAId = caseA.CaseId; caseAVer = caseA.ConcurrencyVersion;
            caseBId = caseB.CaseId; caseBVer = caseB.ConcurrencyVersion;
        }

        // Fire simultaneous adjudications on Case A (40k) and Case B (40k) over 50k total deposit!
        var tA = Task.Run(async () =>
        {
            await using var dbA = CreateFinDb(tempConn);
            var ledgerA = new DoubleEntryLedgerService(dbA, new PostgresLedgerSequenceGenerator(dbA), new PostgresFinanceTransactionRunner(dbA), time);
            var svcA = new SecurityDepositService(dbA, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(dbA), ledgerA, new PostgresFinanceTransactionRunner(dbA), time);
            return await svcA.AdjudicateCaseAsync(caseAId, new AdjudicateSecurityDepositCaseRequest(caseAVer, "PlatformPenalty", 0m, 40_000m, null, "Conc slash A", null), ct);
        }, ct);

        var tB = Task.Run(async () =>
        {
            await using var dbB = CreateFinDb(tempConn);
            var ledgerB = new DoubleEntryLedgerService(dbB, new PostgresLedgerSequenceGenerator(dbB), new PostgresFinanceTransactionRunner(dbB), time);
            var svcB = new SecurityDepositService(dbB, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(dbB), ledgerB, new PostgresFinanceTransactionRunner(dbB), time);
            return await svcB.AdjudicateCaseAsync(caseBId, new AdjudicateSecurityDepositCaseRequest(caseBVer, "PlatformPenalty", 0m, 40_000m, null, "Conc slash B", null), ct);
        }, ct);

        var results = await Task.WhenAll(tA, tB);
        Assert.All(results, r => Assert.True(r.IsSuccess, r.Error?.Code));

        // Total deducted across both MUST be exactly 50,000; total uncovered MUST be 30,000; balance == 0 == locked!
        await using var verifyDb = CreateFinDb(tempConn);
        var w = await verifyDb.Wallets.AsNoTracking().SingleAsync(x => x.OwnerAccountId == partnerId && x.CurrencyCode == "USD", ct);
        Assert.Equal(0m, w.SecurityDepositBalance);
        Assert.Equal(0m, w.SecurityDepositLockedAmount);
        Assert.True(w.SecurityDepositBalance >= w.SecurityDepositLockedAmount);
        var cases = await verifyDb.SecurityDepositCases.AsNoTracking().Where(c => c.ViolatorOwnerAccountId == partnerId).ToListAsync(ct);
        Assert.Equal(30_000m, cases.Sum(c => c.ShortfallAmount));
    }

    [Fact]
    public async Task DoubleDebitProtection_ConcurrentSameKeyDepositRefund_CurrencyMismatch_SameCaseRace_AndRollback()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempConn = dbFixture.ConnectionString;
        await EnsureFinanceSchemaAsync(tempConn, ct);

        var adminId = Guid.CreateVersion7();
        var partnerId = Guid.CreateVersion7();
        var harmedId = Guid.CreateVersion7();
        var time = new MutableTime(BaseUtc);
        var display = new RoleAwareDisplayReader(new()
        {
            [partnerId] = new(partnerId, "Idem Partner", "TRANSPORT_PARTNER", null),
            [harmedId] = new(harmedId, "Idem Harmed", "SHIPPER_BUSINESS", null),
        });

        await using (var fDb = CreateFinDb(tempConn))
        {
            var seq = new PostgresLedgerSequenceGenerator(fDb);
            var txRunner = new PostgresFinanceTransactionRunner(fDb);
            var ledger = new DoubleEntryLedgerService(fDb, seq, txRunner, time);
            var resolver = new SecurityDepositPolicyResolver(fDb);
            var adminSvc = new SecurityDepositService(fDb, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, resolver, ledger, txRunner, time);

            // Ensure Exempt policy for SAR (clean currency with no conflicts) so excess & full refunds can be tested cleanly.
            var hasSar = await fDb.SecurityDepositPolicies.AnyAsync(p => p.ActorRoleCode == "TransportPartner" && p.CurrencyCode == "SAR" && p.IsActive, ct);
            if (!hasSar)
            {
                Assert.True((await adminSvc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                    "TransportPartner", "SAR", "Exempt", null, null, 48, 0, 0m, BaseUtc.AddDays(-1), null, "T3 SAR exempt policy"), ct)).IsSuccess);
            }

            await SeedAvailableAsync(ledger, partnerId, "SAR", 100_000m, adminId, ct);
        }

        // 1. Two CONCURRENT identical DepositSelf calls with same IdempotencyKey -> 1 ledger commit, 2 entries, balance 30,000 (NOT 60,000!)
        var depKey = "conc-dep-" + Guid.NewGuid().ToString("N")[..8];
        var d1 = Task.Run(async () =>
        {
            await using var db = CreateFinDb(tempConn);
            var runner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), runner, time);
            var svc = new SecurityDepositService(db, new MutableActor(partnerId, HamoolaActorRoles.PartnerDispatcher), display, new SecurityDepositPolicyResolver(db), ledger, runner, time);
            return await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest("SAR", 30_000m, "Concurrent deposit", depKey), ct);
        }, ct);
        var d2 = Task.Run(async () =>
        {
            await using var db = CreateFinDb(tempConn);
            var runner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), runner, time);
            var svc = new SecurityDepositService(db, new MutableActor(partnerId, HamoolaActorRoles.PartnerDispatcher), display, new SecurityDepositPolicyResolver(db), ledger, runner, time);
            return await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest("SAR", 30_000m, "Concurrent deposit", depKey), ct);
        }, ct);

        var depResults = await Task.WhenAll(d1, d2);
        Assert.All(depResults, r => Assert.True(r.IsSuccess, r.Error?.Code));

        await using (var chk = CreateFinDb(tempConn))
        {
            var w = await chk.Wallets.AsNoTracking().SingleAsync(x => x.OwnerAccountId == partnerId && x.CurrencyCode == "SAR", ct);
            Assert.Equal(70_000m, w.AvailableBalance);
            Assert.Equal(30_000m, w.SecurityDepositBalance);
            var depCommits = await chk.LedgerCommits.AsNoTracking()
                .CountAsync(c => c.IdempotencyScope == "SecurityDepositSelfDeposit" && c.IdempotencyKey == $"sdep:{partnerId:N}:{depKey}", ct);
            Assert.Equal(1, depCommits);
            var depEntries = await chk.LedgerEntries.AsNoTracking()
                .CountAsync(e => e.WalletId == w.WalletId && chk.LedgerCommits.Any(c => c.LedgerCommitId == e.LedgerCommitId && c.IdempotencyKey == $"sdep:{partnerId:N}:{depKey}"), ct);
            Assert.Equal(2, depEntries);
        }

        // 2. Reuse deposit key with different currency (USD) or different amount -> rejected with payload mismatch (or separate key scope check!)
        // NOTE: IdempotencyKey is scoped per (IdempotencyScope, IdempotencyKey), so same key + different currency MUST be rejected by PayloadHash!
        await using (var mismatchDb = CreateFinDb(tempConn))
        {
            var runner = new PostgresFinanceTransactionRunner(mismatchDb);
            var ledger = new DoubleEntryLedgerService(mismatchDb, new PostgresLedgerSequenceGenerator(mismatchDb), runner, time);
            var svc = new SecurityDepositService(mismatchDb, new MutableActor(partnerId, HamoolaActorRoles.PartnerDispatcher), display, new SecurityDepositPolicyResolver(mismatchDb), ledger, runner, time);
            var diffAmt = await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest("SAR", 25_000m, "Tampered amount", depKey), ct);
            Assert.False(diffAmt.IsSuccess);
            Assert.Equal("Finance.Ledger.IdempotencyKeyPayloadMismatch", diffAmt.Error!.Code);

            var diffCcy = await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest("USD", 30_000m, "Concurrent deposit", depKey), ct);
            Assert.False(diffCcy.IsSuccess);
            Assert.Equal("Finance.Ledger.IdempotencyKeyPayloadMismatch", diffCcy.Error!.Code);
        }

        // 3. Two CONCURRENT identical RefundSelf calls with same IdempotencyKey -> 1 commit, 2 entries, balance 20,000 (NOT 10,000!)
        var rfdKey = "conc-rfd-" + Guid.NewGuid().ToString("N")[..8];
        var r1 = Task.Run(async () =>
        {
            await using var db = CreateFinDb(tempConn);
            var runner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), runner, time);
            var svc = new SecurityDepositService(db, new MutableActor(partnerId, HamoolaActorRoles.PartnerDispatcher), display, new SecurityDepositPolicyResolver(db), ledger, runner, time);
            return await svc.RefundSelfAsync(new SelfServiceSecurityDepositRequest("SAR", 10_000m, "Concurrent refund", rfdKey), ct);
        }, ct);
        var r2 = Task.Run(async () =>
        {
            await using var db = CreateFinDb(tempConn);
            var runner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), runner, time);
            var svc = new SecurityDepositService(db, new MutableActor(partnerId, HamoolaActorRoles.PartnerDispatcher), display, new SecurityDepositPolicyResolver(db), ledger, runner, time);
            return await svc.RefundSelfAsync(new SelfServiceSecurityDepositRequest("SAR", 10_000m, "Concurrent refund", rfdKey), ct);
        }, ct);

        var rfdResults = await Task.WhenAll(r1, r2);
        Assert.All(rfdResults, r => Assert.True(r.IsSuccess, r.Error?.Code));

        await using (var chk = CreateFinDb(tempConn))
        {
            var w = await chk.Wallets.AsNoTracking().SingleAsync(x => x.OwnerAccountId == partnerId && x.CurrencyCode == "SAR", ct);
            Assert.Equal(80_000m, w.AvailableBalance);
            Assert.Equal(20_000m, w.SecurityDepositBalance);
            var rfdCommits = await chk.LedgerCommits.AsNoTracking()
                .CountAsync(c => c.IdempotencyScope == "SecurityDepositSelfRefund" && c.IdempotencyKey == $"srfd:{partnerId:N}:{rfdKey}", ct);
            Assert.Equal(1, rfdCommits);

            // Reuse refund key with different amount & different currency -> rejected!
            var runner = new PostgresFinanceTransactionRunner(chk);
            var ledger = new DoubleEntryLedgerService(chk, new PostgresLedgerSequenceGenerator(chk), runner, time);
            var svc = new SecurityDepositService(chk, new MutableActor(partnerId, HamoolaActorRoles.PartnerDispatcher), display, new SecurityDepositPolicyResolver(chk), ledger, runner, time);
            var rfdDiffAmt = await svc.RefundSelfAsync(new SelfServiceSecurityDepositRequest("SAR", 5_000m, "Tampered refund", rfdKey), ct);
            Assert.False(rfdDiffAmt.IsSuccess);
            Assert.Equal("Finance.Ledger.IdempotencyKeyPayloadMismatch", rfdDiffAmt.Error!.Code);
            var rfdDiffCcy = await svc.RefundSelfAsync(new SelfServiceSecurityDepositRequest("USD", 10_000m, "Concurrent refund", rfdKey), ct);
            Assert.False(rfdDiffCcy.IsSuccess);
            Assert.Equal("Finance.Ledger.IdempotencyKeyPayloadMismatch", rfdDiffCcy.Error!.Code);
            // Verify failed cross-currency deposit/refund never committed a ghost empty USD wallet.
            Assert.Equal(0, await chk.Wallets.AsNoTracking()
                .CountAsync(w => w.OwnerAccountId == partnerId && w.CurrencyCode == "USD", ct));
        }

        // 4. Two CONCURRENT adjudications of the EXACT SAME CASE -> exactly 1 succeeds, 1 fails conflict, 1 slash commit only!
        Guid sameCaseId;
        int sameCaseVer;
        await using (var setup = CreateFinDb(tempConn))
        {
            var runner = new PostgresFinanceTransactionRunner(setup);
            var ledger = new DoubleEntryLedgerService(setup, new PostgresLedgerSequenceGenerator(setup), runner, time);
            var svc = new SecurityDepositService(setup, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(setup), ledger, runner, time);
            var c = (await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(partnerId, harmedId, null, "LD-SAME", "SAR", 15_000m, "Same case race", null, "TransportPartner"), ct)).Value!;
            sameCaseId = c.CaseId;
            sameCaseVer = c.ConcurrencyVersion;
        }

        var s1 = Task.Run(async () =>
        {
            await using var db = CreateFinDb(tempConn);
            var runner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), runner, time);
            var svc = new SecurityDepositService(db, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(db), ledger, runner, time);
            return await svc.AdjudicateCaseAsync(sameCaseId, new AdjudicateSecurityDepositCaseRequest(sameCaseVer, "CompensateCounterparty", 12_000m, 0m, harmedId, "Race settle 1", null), ct);
        }, ct);
        var s2 = Task.Run(async () =>
        {
            await using var db = CreateFinDb(tempConn);
            var runner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), runner, time);
            var svc = new SecurityDepositService(db, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(db), ledger, runner, time);
            return await svc.AdjudicateCaseAsync(sameCaseId, new AdjudicateSecurityDepositCaseRequest(sameCaseVer, "CompensateCounterparty", 12_000m, 0m, harmedId, "Race settle 2", null), ct);
        }, ct);

        var sameResults = await Task.WhenAll(s1, s2);
        Assert.Equal(1, sameResults.Count(r => r.IsSuccess));
        Assert.Equal(1, sameResults.Count(r => !r.IsSuccess && r.Error!.Kind == ErrorKind.Conflict));

        await using (var chk = CreateFinDb(tempConn))
        {
            var w = await chk.Wallets.AsNoTracking().SingleAsync(x => x.OwnerAccountId == partnerId && x.CurrencyCode == "SAR", ct);
            var h = await chk.Wallets.AsNoTracking().SingleAsync(x => x.OwnerAccountId == harmedId && x.CurrencyCode == "SAR", ct);
            Assert.Equal(8_000m, w.SecurityDepositBalance);
            Assert.Equal(0m, w.SecurityDepositLockedAmount);
            Assert.Equal(12_000m, h.AvailableBalance); // Paid ONCE, never 24,000!
            Assert.Equal(1, await chk.Wallets.AsNoTracking().CountAsync(x => x.OwnerAccountId == harmedId && x.CurrencyCode == "SAR", ct));
            Assert.Equal(1, await chk.LedgerAccounts.AsNoTracking().CountAsync(a => a.WalletId == h.WalletId, ct));
            Assert.Equal(0, await chk.LedgerAccounts.AsNoTracking().CountAsync(a => a.AccountType == "Wallet" && (a.WalletId == null || !chk.Wallets.Any(x => x.WalletId == a.WalletId)), ct));
            var slashCommits = await chk.LedgerCommits.AsNoTracking()
                .CountAsync(c => c.IdempotencyScope == "SecurityDepositSlash" && c.SourceOperationId == sameCaseId, ct);
            Assert.Equal(1, slashCommits);

            var walletSvc = new WalletsAndLedgerService(chk, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new DoubleEntryLedgerService(chk, new PostgresLedgerSequenceGenerator(chk), new PostgresFinanceTransactionRunner(chk), time), time);
            var recon = await walletSvc.ReconcileWalletAsync(w.WalletId, ct);
            Assert.True(recon.Value!.IsBalanced);
            Assert.Equal(0m, recon.Value.AvailableDelta);
            Assert.Equal(0m, recon.Value.HeldDelta);
            Assert.Equal(0m, recon.Value.SecurityDepositDelta);
            var harmedRecon = await walletSvc.ReconcileWalletAsync(h.WalletId, ct);
            Assert.True(harmedRecon.Value!.IsBalanced);
            Assert.Equal(0m, harmedRecon.Value.AvailableDelta);
        }

        // 5. Rollback safety: failure inside adjudication (self-approval / missing harmed account? No — explicit outer tx rollback after partial mutation!)
        await using (var rbDb = CreateFinDb(tempConn))
        {
            var beforeW = await rbDb.Wallets.AsNoTracking().SingleAsync(x => x.OwnerAccountId == partnerId && x.CurrencyCode == "SAR", ct);
            var beforeCommits = await rbDb.LedgerCommits.AsNoTracking().CountAsync(c => c.CurrencyCode == "SAR", ct);
            await using var tx = await rbDb.Database.BeginTransactionAsync(ct);
            var runner = new PostgresFinanceTransactionRunner(rbDb);
            var ledger = new DoubleEntryLedgerService(rbDb, new PostgresLedgerSequenceGenerator(rbDb), runner, time);
            var svc = new SecurityDepositService(rbDb, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(rbDb), ledger, runner, time);
            var openC = (await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(partnerId, harmedId, null, "LD-RB", "SAR", 5_000m, "Rollback test", null, "TransportPartner"), ct)).Value!;
            Assert.True((await svc.AdjudicateCaseAsync(openC.CaseId, new AdjudicateSecurityDepositCaseRequest(openC.ConcurrencyVersion, "PlatformPenalty", 0m, 5_000m, null, "Will roll back", null), ct)).IsSuccess);
            await tx.RollbackAsync(ct);

            var afterW = await rbDb.Wallets.AsNoTracking().SingleAsync(x => x.OwnerAccountId == partnerId && x.CurrencyCode == "SAR", ct);
            var afterCommits = await rbDb.LedgerCommits.AsNoTracking().CountAsync(c => c.CurrencyCode == "SAR", ct);
            Assert.Equal(beforeW.SecurityDepositBalance, afterW.SecurityDepositBalance);
            Assert.Equal(beforeW.SecurityDepositLockedAmount, afterW.SecurityDepositLockedAmount);
            Assert.Equal(beforeCommits, afterCommits);
            Assert.False(await rbDb.SecurityDepositCases.AsNoTracking().AnyAsync(c => c.CaseId == openC.CaseId, ct));
        }
    }

    [Fact]
    public async Task SplitScenario2_70kComp_10kPenalty_Over50k_ReviewExpiryAllowsRefund_AndOverridePreserved()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = CreateFinDb(dbFixture.BaseConnectionString);
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        try
        {
            var adminId = Guid.CreateVersion7();
            var violatorId = Guid.CreateVersion7();
            var harmedId = Guid.CreateVersion7();
            const string ccy = "YER";
            var time = new MutableTime(BaseUtc);
            var actor = new MutableActor(adminId, HamoolaActorRoles.SuperAdmin);
            var display = new RoleAwareDisplayReader(new()
            {
                [violatorId] = new(violatorId, "Carrier S2", "TRANSPORT_PARTNER", null),
                [harmedId] = new(harmedId, "Shipper S2", "SHIPPER_BUSINESS", null),
            });
            var seq = new PostgresLedgerSequenceGenerator(db);
            var runner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, seq, runner, time);
            var resolver = new SecurityDepositPolicyResolver(db);
            var svc = new SecurityDepositService(db, actor, display, resolver, ledger, runner, time);
            var walletSvc = new WalletsAndLedgerService(db, actor, display, ledger, time);

            await db.Database.ExecuteSqlRawAsync("DELETE FROM finance.security_deposit_user_overrides; DELETE FROM finance.security_deposit_policies;", ct);
            Assert.True((await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                "TransportPartner", ccy, "FixedRequired", 50_000m, null, 72, 0, 0m, BaseUtc.AddDays(-2), null, "S2 base 50k", 14), ct)).IsSuccess);

            // Preserve active user override when global policy changes!
            Assert.True((await svc.UpsertOverrideAsync(new UpsertSecurityDepositOverrideRequest(
                violatorId, ccy, "FixedRequired", 50_000m, null, null, null, null, BaseUtc.AddDays(-1), BaseUtc.AddDays(60), "Custom override preserved"), ct)).IsSuccess);
            Assert.True((await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                "TransportPartner", ccy, "FixedRequired", 90_000m, null, 72, 0, 0m, BaseUtc.AddMinutes(-1), null, "Raise global to 90k", 14), ct)).IsSuccess);

            var resolvedAfterGlobalRaise = await resolver.ResolveAsync(violatorId, "TransportPartner", ccy, BaseUtc, ct);
            Assert.True(resolvedAfterGlobalRaise.Value!.IsOverridden);
            Assert.Equal(50_000m, resolvedAfterGlobalRaise.Value.RequiredAmount);

            await SeedAvailableAsync(ledger, violatorId, ccy, 200_000m, adminId, ct);
            actor.ActorUserId = violatorId; actor.AccountId = violatorId; actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            Assert.True((await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 50_000m, "Init S2", "s2-50k"), ct)).IsSuccess);

            // Scenario 2: 50,000 available, 70,000 comp, 10,000 penalty ->
            // paid comp = 50,000 | uncovered comp = 20,000 | paid penalty = 0 | uncovered penalty = 10,000 | total uncovered = 30,000!
            actor.ActorUserId = adminId; actor.AccountId = adminId; actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            var c = (await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(violatorId, harmedId, null, "LD-S2", ccy, 50_000m, "S2 lock 50k", null, "TransportPartner"), ct)).Value!;
            var s = (await svc.AdjudicateCaseAsync(c.CaseId, new AdjudicateSecurityDepositCaseRequest(
                c.ConcurrencyVersion, "Split", 70_000m, 10_000m, harmedId, "S2 split 70k/10k", null), ct)).Value!;

            Assert.Equal(50_000m, s.PaidCompensationAmount);
            Assert.Equal(20_000m, s.UncoveredCompensationAmount);
            Assert.Equal(0m, s.PaidPenaltyAmount);
            Assert.Equal(10_000m, s.UncoveredPenaltyAmount);
            Assert.Equal(30_000m, s.ShortfallAmount);
            Assert.Equal("PendingReview", s.UncoveredClaimReviewStatus);
            Assert.Equal(BaseUtc.AddDays(14), s.UncoveredClaimReviewDueAtUtc);

            // Harmed receives EXACTLY 50,000 (no penalty included, no uncovered phantom money!)
            var harmedW = await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == harmedId && w.CurrencyCode == ccy, ct);
            Assert.Equal(50_000m, harmedW.AvailableBalance);

            // Replenish 60,000 (50k min + 10k excess): historical 30,000 claim UNTOUCHED, harmed STILL 50,000!
            actor.ActorUserId = violatorId; actor.AccountId = violatorId; actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;
            var rep = (await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 60_000m, "Replenish 60k", "s2-rep-60k"), ct)).Value!;
            Assert.Equal(60_000m, rep.SecurityDepositBalance);
            Assert.Equal(0m, rep.ReplenishmentGapAmount);
            Assert.True(rep.IsEligible);
            Assert.Equal(30_000m, (await db.SecurityDepositCases.AsNoTracking().SingleAsync(x => x.CaseId == c.CaseId, ct)).ShortfallAmount);
            Assert.Equal(50_000m, (await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == harmedId && w.CurrencyCode == ccy, ct)).AvailableBalance);

            // Advance past 14-day review expiry -> refund of 10k excess SUCCEEDS automatically,
            // AND historical claim remains 30,000 (NOT zeroed, NOT marked paid, status remains PendingReview)!
            time.Current = BaseUtc.AddDays(14);
            var refundAfterExpiry = await svc.RefundSelfAsync(new SelfServiceSecurityDepositRequest(ccy, 10_000m, "Refund after expiry", "s2-rfd-exp"), ct);
            Assert.True(refundAfterExpiry.IsSuccess, refundAfterExpiry.Error?.Code);
            Assert.Equal(50_000m, refundAfterExpiry.Value!.SecurityDepositBalance);
            Assert.Equal(0, refundAfterExpiry.Value.PendingUncoveredClaimsCount);

            var caseAfterExpiry = await db.SecurityDepositCases.AsNoTracking().SingleAsync(x => x.CaseId == c.CaseId, ct);
            Assert.Equal(30_000m, caseAfterExpiry.ShortfallAmount);
            Assert.Equal("PendingReview", caseAfterExpiry.UncoveredClaimReviewStatus);

            var vWallet = await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == violatorId && w.CurrencyCode == ccy, ct);
            actor.ActorUserId = adminId; actor.AccountId = adminId; actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            var recon = await walletSvc.ReconcileWalletAsync(vWallet.WalletId, ct);
            Assert.True(recon.Value!.IsBalanced);
            Assert.Equal(0m, recon.Value.SecurityDepositDelta);
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    private sealed class FaultInjectingFinanceTransactionRunner(
        FinanceDbContext db,
        IFinanceTransactionRunner inner) : IFinanceTransactionRunner
    {
        public async Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> action, CancellationToken ct = default)
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            _ = await action(ct);
            throw new InvalidOperationException("Injected pre-commit failure");
        }

        public Task LockWalletsAsync(IReadOnlyCollection<Guid> walletIds, CancellationToken ct = default)
            => inner.LockWalletsAsync(walletIds, ct);

        public Task InsertWalletIfAbsentAsync(Wallet wallet, CancellationToken ct = default)
            => inner.InsertWalletIfAbsentAsync(wallet, ct);

        public Task InsertWalletLedgerAccountIfAbsentAsync(LedgerAccount account, CancellationToken ct = default)
            => inner.InsertWalletLedgerAccountIfAbsentAsync(account, ct);
    }

    private static async Task EnsureSarExemptPolicyAsync(
        string tempConn,
        Guid adminId,
        RoleAwareDisplayReader display,
        MutableTime time,
        CancellationToken ct)
    {
        await using var fDb = CreateFinDb(tempConn);
        var hasSar = await fDb.SecurityDepositPolicies.AnyAsync(
            p => p.ActorRoleCode == "TransportPartner" && p.CurrencyCode == "SAR" && p.IsActive, ct);
        if (!hasSar)
        {
            var runner = new PostgresFinanceTransactionRunner(fDb);
            var ledger = new DoubleEntryLedgerService(fDb, new PostgresLedgerSequenceGenerator(fDb), runner, time);
            var adminSvc = new SecurityDepositService(
                fDb, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display,
                new SecurityDepositPolicyResolver(fDb), ledger, runner, time);
            Assert.True((await adminSvc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                "TransportPartner", "SAR", "Exempt", null, null, 48, 0, 0m, BaseUtc.AddDays(-1), null, "T3 SAR exempt policy"), ct)).IsSuccess);
        }
    }

    [Fact]
    public async Task TwoDifferentCases_SameNewBeneficiary_ConcurrentAdjudication_CreatesSingleWalletAndSumsBothCompensations()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempConn = dbFixture.ConnectionString;
        await EnsureFinanceSchemaAsync(tempConn, ct);

        var adminId = Guid.CreateVersion7();
        var violatorA = Guid.CreateVersion7();
        var violatorB = Guid.CreateVersion7();
        var sharedBeneficiary = Guid.CreateVersion7();
        var time = new MutableTime(BaseUtc);
        var display = new RoleAwareDisplayReader(new()
        {
            [violatorA] = new(violatorA, "Violator A", "TRANSPORT_PARTNER", null),
            [violatorB] = new(violatorB, "Violator B", "TRANSPORT_PARTNER", null),
            [sharedBeneficiary] = new(sharedBeneficiary, "Shared Beneficiary", "SHIPPER_BUSINESS", null),
        });

        await EnsureSarExemptPolicyAsync(tempConn, adminId, display, time, ct);

        Guid case1Id, case2Id;
        int case1Ver, case2Ver;
        await using (var setup = CreateFinDb(tempConn))
        {
            var runner = new PostgresFinanceTransactionRunner(setup);
            var ledger = new DoubleEntryLedgerService(setup, new PostgresLedgerSequenceGenerator(setup), runner, time);
            var resolver = new SecurityDepositPolicyResolver(setup);

            await SeedAvailableAsync(ledger, violatorA, "SAR", 50_000m, adminId, ct);
            await SeedAvailableAsync(ledger, violatorB, "SAR", 60_000m, adminId, ct);

            var depA = new SecurityDepositService(setup, new MutableActor(violatorA, HamoolaActorRoles.PartnerDispatcher), display, resolver, ledger, runner, time);
            Assert.True((await depA.DepositSelfAsync(new SelfServiceSecurityDepositRequest("SAR", 20_000m, "Init A", "sb-a-20k"), ct)).IsSuccess);
            var depB = new SecurityDepositService(setup, new MutableActor(violatorB, HamoolaActorRoles.PartnerDispatcher), display, resolver, ledger, runner, time);
            Assert.True((await depB.DepositSelfAsync(new SelfServiceSecurityDepositRequest("SAR", 30_000m, "Init B", "sb-b-30k"), ct)).IsSuccess);

            var adminSvc = new SecurityDepositService(setup, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, resolver, ledger, runner, time);
            var c1 = (await adminSvc.LockCaseAsync(new LockSecurityDepositCaseRequest(violatorA, sharedBeneficiary, null, "LD-SB1", "SAR", 15_000m, "Case 1 lock", null, "TransportPartner"), ct)).Value!;
            var c2 = (await adminSvc.LockCaseAsync(new LockSecurityDepositCaseRequest(violatorB, sharedBeneficiary, null, "LD-SB2", "SAR", 22_000m, "Case 2 lock", null, "TransportPartner"), ct)).Value!;
            case1Id = c1.CaseId; case1Ver = c1.ConcurrencyVersion;
            case2Id = c2.CaseId; case2Ver = c2.ConcurrencyVersion;

            Assert.Equal(0, await setup.Wallets.AsNoTracking().CountAsync(w => w.OwnerAccountId == sharedBeneficiary && w.CurrencyCode == "SAR", ct));
        }

        var t1 = Task.Run(async () =>
        {
            await using var db = CreateFinDb(tempConn);
            var runner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), runner, time);
            var svc = new SecurityDepositService(db, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(db), ledger, runner, time);
            return await svc.AdjudicateCaseAsync(case1Id, new AdjudicateSecurityDepositCaseRequest(case1Ver, "Split", 12_000m, 1_000m, sharedBeneficiary, "Settle case 1", null), ct);
        }, ct);

        var t2 = Task.Run(async () =>
        {
            await using var db = CreateFinDb(tempConn);
            var runner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), runner, time);
            var svc = new SecurityDepositService(db, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(db), ledger, runner, time);
            return await svc.AdjudicateCaseAsync(case2Id, new AdjudicateSecurityDepositCaseRequest(case2Ver, "Split", 18_000m, 2_000m, sharedBeneficiary, "Settle case 2", null), ct);
        }, ct);

        var results = await Task.WhenAll(t1, t2);
        Assert.All(results, r => Assert.True(r.IsSuccess, r.Error?.Code));

        await using var chk = CreateFinDb(tempConn);
        var benWallets = await chk.Wallets.AsNoTracking().Where(w => w.OwnerAccountId == sharedBeneficiary && w.CurrencyCode == "SAR").ToListAsync(ct);
        Assert.Single(benWallets);
        var benW = benWallets[0];
        Assert.Equal(30_000m, benW.AvailableBalance); // 12,000 + 18,000
        Assert.Equal(1, await chk.LedgerAccounts.AsNoTracking().CountAsync(a => a.WalletId == benW.WalletId, ct));
        Assert.Equal(0, await chk.LedgerAccounts.AsNoTracking().CountAsync(a => a.AccountType == "Wallet" && (a.WalletId == null || !chk.Wallets.Any(w => w.WalletId == a.WalletId)), ct));

        var wA = await chk.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == violatorA && w.CurrencyCode == "SAR", ct);
        var wB = await chk.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == violatorB && w.CurrencyCode == "SAR", ct);
        Assert.Equal(7_000m, wA.SecurityDepositBalance);  // 20k - 13k
        Assert.Equal(10_000m, wB.SecurityDepositBalance); // 30k - 20k
        Assert.Equal(0m, wA.SecurityDepositLockedAmount);
        Assert.Equal(0m, wB.SecurityDepositLockedAmount);
        Assert.Equal(2, await chk.LedgerCommits.AsNoTracking().CountAsync(c => c.IdempotencyScope == "SecurityDepositSlash" && (c.SourceOperationId == case1Id || c.SourceOperationId == case2Id), ct));

        var walletSvc = new WalletsAndLedgerService(chk, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new DoubleEntryLedgerService(chk, new PostgresLedgerSequenceGenerator(chk), new PostgresFinanceTransactionRunner(chk), time), time);
        foreach (var id in new[] { wA.WalletId, wB.WalletId, benW.WalletId })
        {
            var recon = await walletSvc.ReconcileWalletAsync(id, ct);
            Assert.True(recon.Value!.IsBalanced);
            Assert.Equal(0m, recon.Value.AvailableDelta);
            Assert.Equal(0m, recon.Value.HeldDelta);
            Assert.Equal(0m, recon.Value.SecurityDepositDelta);
        }
    }

    [Fact]
    public async Task ReversedCounterparties_ConcurrentAdjudication_AToB_And_BToA_NoDeadlockAndExactBalances()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempConn = dbFixture.ConnectionString;
        await EnsureFinanceSchemaAsync(tempConn, ct);

        var adminId = Guid.CreateVersion7();
        var accountA = Guid.CreateVersion7();
        var accountB = Guid.CreateVersion7();
        var time = new MutableTime(BaseUtc);
        var display = new RoleAwareDisplayReader(new()
        {
            [accountA] = new(accountA, "Counterparty A", "TRANSPORT_PARTNER", null),
            [accountB] = new(accountB, "Counterparty B", "TRANSPORT_PARTNER", null),
        });

        await EnsureSarExemptPolicyAsync(tempConn, adminId, display, time, ct);

        Guid caseAToBId, caseBToAId;
        int caseAToBVer, caseBToAVer;
        await using (var setup = CreateFinDb(tempConn))
        {
            var runner = new PostgresFinanceTransactionRunner(setup);
            var ledger = new DoubleEntryLedgerService(setup, new PostgresLedgerSequenceGenerator(setup), runner, time);
            var resolver = new SecurityDepositPolicyResolver(setup);

            await SeedAvailableAsync(ledger, accountA, "SAR", 100_000m, adminId, ct);
            await SeedAvailableAsync(ledger, accountB, "SAR", 100_000m, adminId, ct);

            var depA = new SecurityDepositService(setup, new MutableActor(accountA, HamoolaActorRoles.PartnerDispatcher), display, resolver, ledger, runner, time);
            Assert.True((await depA.DepositSelfAsync(new SelfServiceSecurityDepositRequest("SAR", 50_000m, "Init A 50k", "rev-a-50k"), ct)).IsSuccess);
            var depB = new SecurityDepositService(setup, new MutableActor(accountB, HamoolaActorRoles.PartnerDispatcher), display, resolver, ledger, runner, time);
            Assert.True((await depB.DepositSelfAsync(new SelfServiceSecurityDepositRequest("SAR", 50_000m, "Init B 50k", "rev-b-50k"), ct)).IsSuccess);

            var adminSvc = new SecurityDepositService(setup, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, resolver, ledger, runner, time);
            var cAB = (await adminSvc.LockCaseAsync(new LockSecurityDepositCaseRequest(accountA, accountB, null, "LD-AB", "SAR", 20_000m, "A -> B lock", null, "TransportPartner"), ct)).Value!;
            var cBA = (await adminSvc.LockCaseAsync(new LockSecurityDepositCaseRequest(accountB, accountA, null, "LD-BA", "SAR", 20_000m, "B -> A lock", null, "TransportPartner"), ct)).Value!;
            caseAToBId = cAB.CaseId; caseAToBVer = cAB.ConcurrencyVersion;
            caseBToAId = cBA.CaseId; caseBToAVer = cBA.ConcurrencyVersion;
        }

        var tAB = Task.Run(async () =>
        {
            await using var db = CreateFinDb(tempConn);
            var runner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), runner, time);
            var svc = new SecurityDepositService(db, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(db), ledger, runner, time);
            return await svc.AdjudicateCaseAsync(caseAToBId, new AdjudicateSecurityDepositCaseRequest(caseAToBVer, "Split", 15_000m, 2_000m, accountB, "A -> B settle", null), ct);
        }, ct);

        var tBA = Task.Run(async () =>
        {
            await using var db = CreateFinDb(tempConn);
            var runner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), runner, time);
            var svc = new SecurityDepositService(db, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(db), ledger, runner, time);
            return await svc.AdjudicateCaseAsync(caseBToAId, new AdjudicateSecurityDepositCaseRequest(caseBToAVer, "Split", 10_000m, 3_000m, accountA, "B -> A settle", null), ct);
        }, ct);

        var results = await Task.WhenAll(tAB, tBA);
        Assert.All(results, r => Assert.True(r.IsSuccess, r.Error?.Code));

        await using var chk = CreateFinDb(tempConn);
        var wA = await chk.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == accountA && w.CurrencyCode == "SAR", ct);
        var wB = await chk.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == accountB && w.CurrencyCode == "SAR", ct);
        Assert.Equal(60_000m, wA.AvailableBalance);       // 50k + 10k from B
        Assert.Equal(33_000m, wA.SecurityDepositBalance); // 50k - 17k
        Assert.Equal(0m, wA.SecurityDepositLockedAmount);
        Assert.Equal(65_000m, wB.AvailableBalance);       // 50k + 15k from A
        Assert.Equal(37_000m, wB.SecurityDepositBalance); // 50k - 13k
        Assert.Equal(0m, wB.SecurityDepositLockedAmount);
        Assert.Equal(2, await chk.LedgerCommits.AsNoTracking().CountAsync(c => c.IdempotencyScope == "SecurityDepositSlash" && (c.SourceOperationId == caseAToBId || c.SourceOperationId == caseBToAId), ct));

        var walletSvc = new WalletsAndLedgerService(chk, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new DoubleEntryLedgerService(chk, new PostgresLedgerSequenceGenerator(chk), new PostgresFinanceTransactionRunner(chk), time), time);
        foreach (var id in new[] { wA.WalletId, wB.WalletId })
        {
            var recon = await walletSvc.ReconcileWalletAsync(id, ct);
            Assert.True(recon.Value!.IsBalanced);
            Assert.Equal(0m, recon.Value.AvailableDelta);
            Assert.Equal(0m, recon.Value.HeldDelta);
            Assert.Equal(0m, recon.Value.SecurityDepositDelta);
        }
    }

    [Fact]
    public async Task InjectedPreCommitFailure_RollsBackAllFinancialChanges_ZeroOrphans_AndSafeRetrySucceeds()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempConn = dbFixture.ConnectionString;
        await EnsureFinanceSchemaAsync(tempConn, ct);

        var adminId = Guid.CreateVersion7();
        var violatorId = Guid.CreateVersion7();
        var harmedId = Guid.CreateVersion7();
        var time = new MutableTime(BaseUtc);
        var display = new RoleAwareDisplayReader(new()
        {
            [violatorId] = new(violatorId, "RB Violator", "TRANSPORT_PARTNER", null),
            [harmedId] = new(harmedId, "RB Harmed", "SHIPPER_BUSINESS", null),
        });

        await EnsureSarExemptPolicyAsync(tempConn, adminId, display, time, ct);

        SecurityDepositCaseDto openCase;
        await using (var setup = CreateFinDb(tempConn))
        {
            var runner = new PostgresFinanceTransactionRunner(setup);
            var ledger = new DoubleEntryLedgerService(setup, new PostgresLedgerSequenceGenerator(setup), runner, time);
            var resolver = new SecurityDepositPolicyResolver(setup);
            var adminSvc = new SecurityDepositService(setup, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, resolver, ledger, runner, time);

            // Use per-account FixedRequired override so grace-window rollback is also verified without altering global SAR policy.
            Assert.True((await adminSvc.UpsertOverrideAsync(new UpsertSecurityDepositOverrideRequest(
                violatorId, "SAR", "FixedRequired", 50_000m, null, 48, 0, null, BaseUtc.AddDays(-1), BaseUtc.AddDays(30), "Rollback grace override"), ct)).IsSuccess);

            await SeedAvailableAsync(ledger, violatorId, "SAR", 100_000m, adminId, ct);
            var depSvc = new SecurityDepositService(setup, new MutableActor(violatorId, HamoolaActorRoles.PartnerDispatcher), display, resolver, ledger, runner, time);
            Assert.True((await depSvc.DepositSelfAsync(new SelfServiceSecurityDepositRequest("SAR", 50_000m, "Init RB 50k", "rb-init-50k"), ct)).IsSuccess);

            openCase = (await adminSvc.LockCaseAsync(new LockSecurityDepositCaseRequest(violatorId, harmedId, null, "LD-RB-INJ", "SAR", 30_000m, "RB lock 30k", null, "TransportPartner"), ct)).Value!;
        }

        // Trigger full production adjudication pipeline, then throw right before PostgreSQL CommitAsync.
        await using (var failDb = CreateFinDb(tempConn))
        {
            var baseRunner = new PostgresFinanceTransactionRunner(failDb);
            var faultRunner = new FaultInjectingFinanceTransactionRunner(failDb, baseRunner);
            var ledger = new DoubleEntryLedgerService(failDb, new PostgresLedgerSequenceGenerator(failDb), faultRunner, time);
            var svc = new SecurityDepositService(failDb, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(failDb), ledger, faultRunner, time);

            await Assert.ThrowsAsync<InvalidOperationException>(() => svc.AdjudicateCaseAsync(
                openCase.CaseId,
                new AdjudicateSecurityDepositCaseRequest(openCase.ConcurrencyVersion, "Split", 45_000m, 10_000m, harmedId, "Should roll back completely", null),
                ct));
        }

        // Verify EVERYTHING rolled back completely on a fresh DbContext!
        await using (var verifyRb = CreateFinDb(tempConn))
        {
            var vW = await verifyRb.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == violatorId && w.CurrencyCode == "SAR", ct);
            Assert.Equal(50_000m, vW.AvailableBalance);
            Assert.Equal(50_000m, vW.SecurityDepositBalance);
            Assert.Equal(30_000m, vW.SecurityDepositLockedAmount);
            Assert.Null(vW.ReplenishmentStartedAtUtc);
            Assert.Null(vW.ReplenishmentDueAtUtc);

            Assert.Equal(0, await verifyRb.Wallets.AsNoTracking().CountAsync(w => w.OwnerAccountId == harmedId && w.CurrencyCode == "SAR", ct));
            Assert.Equal(0, await verifyRb.LedgerAccounts.AsNoTracking().CountAsync(a => a.AccountType == "Wallet" && (a.WalletId == null || !verifyRb.Wallets.Any(w => w.WalletId == a.WalletId)), ct));

            var c = await verifyRb.SecurityDepositCases.AsNoTracking().SingleAsync(x => x.CaseId == openCase.CaseId, ct);
            Assert.Equal("LockedForReview", c.CaseStatus);
            Assert.Equal(openCase.ConcurrencyVersion, c.ConcurrencyVersion);
            Assert.Equal(0m, c.ShortfallAmount);
            Assert.Null(c.ResolvedAtUtc);
            Assert.Null(c.UncoveredClaimReviewStatus);
            Assert.Equal(0, await verifyRb.LedgerCommits.AsNoTracking().CountAsync(x => x.SourceOperationId == openCase.CaseId, ct));
            Assert.Equal(0, await verifyRb.LedgerEntries.AsNoTracking().CountAsync(e => verifyRb.LedgerCommits.Any(x => x.LedgerCommitId == e.LedgerCommitId && x.SourceOperationId == openCase.CaseId), ct));
        }

        // Retry with normal transaction runner -> succeeds cleanly once!
        await using (var retryDb = CreateFinDb(tempConn))
        {
            var runner = new PostgresFinanceTransactionRunner(retryDb);
            var ledger = new DoubleEntryLedgerService(retryDb, new PostgresLedgerSequenceGenerator(retryDb), runner, time);
            var svc = new SecurityDepositService(retryDb, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new SecurityDepositPolicyResolver(retryDb), ledger, runner, time);

            var retryRes = await svc.AdjudicateCaseAsync(
                openCase.CaseId,
                new AdjudicateSecurityDepositCaseRequest(openCase.ConcurrencyVersion, "Split", 45_000m, 10_000m, harmedId, "Safe retry after rollback", null),
                ct);
            Assert.True(retryRes.IsSuccess, retryRes.Error?.Code);
            Assert.Equal(45_000m, retryRes.Value!.PaidCompensationAmount);
            Assert.Equal(5_000m, retryRes.Value.PaidPenaltyAmount);
            Assert.Equal(5_000m, retryRes.Value.UncoveredPenaltyAmount);
            Assert.Equal(5_000m, retryRes.Value.ShortfallAmount);
            Assert.Equal("PendingReview", retryRes.Value.UncoveredClaimReviewStatus);
        }

        await using (var finalChk = CreateFinDb(tempConn))
        {
            var vW = await finalChk.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == violatorId && w.CurrencyCode == "SAR", ct);
            var hW = await finalChk.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == harmedId && w.CurrencyCode == "SAR", ct);
            Assert.Equal(50_000m, vW.AvailableBalance);
            Assert.Equal(0m, vW.SecurityDepositBalance);
            Assert.Equal(0m, vW.SecurityDepositLockedAmount);
            Assert.Equal(BaseUtc, vW.ReplenishmentStartedAtUtc);
            Assert.Equal(BaseUtc.AddHours(48), vW.ReplenishmentDueAtUtc);
            Assert.Equal(45_000m, hW.AvailableBalance);
            Assert.Equal(1, await finalChk.Wallets.AsNoTracking().CountAsync(w => w.OwnerAccountId == harmedId && w.CurrencyCode == "SAR", ct));
            Assert.Equal(1, await finalChk.LedgerAccounts.AsNoTracking().CountAsync(a => a.WalletId == hW.WalletId, ct));
            Assert.Equal(1, await finalChk.LedgerCommits.AsNoTracking().CountAsync(x => x.SourceOperationId == openCase.CaseId && x.IdempotencyScope == "SecurityDepositSlash", ct));

            var walletSvc = new WalletsAndLedgerService(finalChk, new MutableActor(adminId, HamoolaActorRoles.SuperAdmin), display, new DoubleEntryLedgerService(finalChk, new PostgresLedgerSequenceGenerator(finalChk), new PostgresFinanceTransactionRunner(finalChk), time), time);
            foreach (var id in new[] { vW.WalletId, hW.WalletId })
            {
                var recon = await walletSvc.ReconcileWalletAsync(id, ct);
                Assert.True(recon.Value!.IsBalanced);
                Assert.Equal(0m, recon.Value.AvailableDelta);
                Assert.Equal(0m, recon.Value.HeldDelta);
                Assert.Equal(0m, recon.Value.SecurityDepositDelta);
            }
        }
    }

    [Fact]
    public async Task ExecuteAsync_WhenActionReturnsFailureWithoutThrowing_RollsBackWritesAndClearsTracker()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempConn = dbFixture.ConnectionString;
        await EnsureFinanceSchemaAsync(tempConn, ct);

        var ownerFail = Guid.CreateVersion7();
        var ownerOk = Guid.CreateVersion7();

        // 1. Write inside ExecuteAsync followed by Result.Failure (no exception) MUST roll back completely.
        await using (var db = CreateFinDb(tempConn))
        {
            var runner = new PostgresFinanceTransactionRunner(db);
            var failRes = await runner.ExecuteAsync<Result<Guid>>(async innerCt =>
            {
                var wallet = Wallet.CreateActive(ownerFail, "YER", BaseUtc).Value!;
                await runner.InsertWalletIfAbsentAsync(wallet, innerCt);
                var tracked = await db.Wallets.SingleAsync(w => w.OwnerAccountId == ownerFail && w.CurrencyCode == "YER", innerCt);
                db.Entry(tracked).Property(w => w.AvailableBalance).CurrentValue = 99_000m;
                await db.SaveChangesAsync(innerCt);
                return Result<Guid>.Failure(new DomainError("Finance.Test.SimulatedFailure", ErrorKind.Conflict));
            }, ct);

            Assert.True(failRes.IsFailure);
            Assert.Equal("Finance.Test.SimulatedFailure", failRes.Error.Code);
            Assert.Empty(db.ChangeTracker.Entries());
        }

        // Verify from a fresh DbContext that zero row or partial balance survived.
        await using (var verifyDb = CreateFinDb(tempConn))
        {
            Assert.Equal(0, await verifyDb.Wallets.AsNoTracking()
                .CountAsync(w => w.OwnerAccountId == ownerFail && w.CurrencyCode == "YER", ct));
        }

        // 2. Write inside ExecuteAsync followed by Result.Success MUST commit normally.
        await using (var db = CreateFinDb(tempConn))
        {
            var runner = new PostgresFinanceTransactionRunner(db);
            var okRes = await runner.ExecuteAsync<Result<Guid>>(async innerCt =>
            {
                var wallet = Wallet.CreateActive(ownerOk, "YER", BaseUtc).Value!;
                await runner.InsertWalletIfAbsentAsync(wallet, innerCt);
                return Result<Guid>.Success(wallet.WalletId);
            }, ct);

            Assert.True(okRes.IsSuccess);
        }

        await using (var verifyDb = CreateFinDb(tempConn))
        {
            Assert.Equal(1, await verifyDb.Wallets.AsNoTracking()
                .CountAsync(w => w.OwnerAccountId == ownerOk && w.CurrencyCode == "YER", ct));
        }
    }
}
