using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Application.Features.SecurityDeposits;
using Hamoola.Modules.Finance.Application.Features.Wallets;
using Hamoola.Modules.Finance.Domain.SecurityDeposits;
using Hamoola.Modules.Finance.Domain.Wallets;
using Hamoola.Modules.Finance.Infrastructure.Identity;
using Hamoola.Modules.Finance.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Finance;

public sealed class SecurityDepositTests
{
    private static readonly string ConnStr =
        Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
        ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 26, 10, 0, 0, TimeSpan.Zero);

    private sealed class MutableActor(Guid userId, string role, Guid? accountId = null) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId { get; set; } = userId;
        public Guid? AccountId { get; set; } = accountId ?? userId;
        public string ActorRole { get; set; } = role;
        public bool IsInAnyRole(params string[] allowedRoles)
            => allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class FixedTime(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    [Fact]
    public void Wallet_SecurityDeposit_BlocksDebitBelowLockedAmount()
    {
        var wallet = Wallet.CreateActive(Guid.CreateVersion7(), "YER", FixedNowUtc).Value!;
        Assert.True(wallet.ApplyLedgerDelta("SecurityDeposit", "Credit", 50_000m, 1, FixedNowUtc).IsSuccess);
        Assert.True(wallet.LockSecurityDepositForCase(30_000m, FixedNowUtc).IsSuccess);

        var badDebit = wallet.ApplyLedgerDelta("SecurityDeposit", "Debit", 25_000m, 2, FixedNowUtc);
        Assert.False(badDebit.IsSuccess);
        Assert.Equal("Finance.Wallets.SecurityDepositLocked", badDebit.Error!.Code);

        var okDebit = wallet.ApplyLedgerDelta("SecurityDeposit", "Debit", 20_000m, 2, FixedNowUtc);
        Assert.True(okDebit.IsSuccess);
        Assert.Equal(30_000m, wallet.SecurityDepositBalance);
        Assert.Equal(30_000m, wallet.SecurityDepositLockedAmount);
        Assert.Equal(0m, wallet.SecurityDepositFreeBalance);
    }

    [Fact]
    public void Wallet_Close_BlocksWithNonZeroSecurityDepositOrShortfall()
    {
        var wallet = Wallet.CreateActive(Guid.CreateVersion7(), "YER", FixedNowUtc).Value!;
        Assert.True(wallet.RecordSecurityDepositShortfall(5_000m, FixedNowUtc).IsSuccess);

        var closeRes = wallet.Close(wallet.ConcurrencyVersion, Guid.CreateVersion7(), "Attempt close", FixedNowUtc);
        Assert.False(closeRes.IsSuccess);
        Assert.Equal("Finance.Wallets.CannotCloseWithNonZeroBalance", closeRes.Error!.Code);
    }

    [Fact]
    public void SecurityDepositPolicy_RequiresExplicitAmountForFixedMode()
    {
        var res = SecurityDepositPolicy.Create(
            actorRoleCode: "CommercialShipper",
            currencyCode: "YER",
            enforcementMode: "FixedRequired",
            requiredAmount: null,
            reserveRatePerSettlement: null,
            replenishGraceHours: 72,
            cooldownReleaseHours: 48,
            slashMakerCheckerThreshold: 0m,
            policyVersion: 1,
            effectiveFromUtc: FixedNowUtc,
            effectiveToUtc: null,
            auditReason: "Initial policy validation",
            actorUserId: Guid.CreateVersion7(),
            nowUtc: FixedNowUtc);

        Assert.False(res.IsSuccess);
        Assert.Equal("Finance.SecurityDeposit.RequiredAmountMissing", res.Error!.Code);
    }

    [Fact]
    public async Task PostgreSql_SecurityDeposit_Inheritance_MakerChecker_SelfActionBan_Shortfall_EdgeAlert_AndReconcile_Rollback()
    {
        var options = new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(ConnStr)
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new FinanceDbContext(options);
        await using var tx = await db.Database.BeginTransactionAsync();

        try
        {
            var superAdminId = Guid.CreateVersion7();
            var financeAdminId = Guid.CreateVersion7();
            var violatorId = Guid.CreateVersion7();
            var harmedId = Guid.CreateVersion7();
            var time = new FixedTime(FixedNowUtc);
            var seqGen = new PostgresLedgerSequenceGenerator(db);
            var txRunner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, seqGen, txRunner, time);
            var resolver = new SecurityDepositPolicyResolver(db);
            var reader = new FallbackFinanceAccountDisplayReader();

            // Use an approved catalog currency ("USD") inside the rolled-back transaction.
            const string testCcy = "USD";
            var existingActiveUsd = await db.SecurityDepositPolicies
                .Where(p => p.ActorRoleCode == "CommercialShipper" && p.CurrencyCode == testCcy && p.IsActive)
                .ToListAsync();
            foreach (var p in existingActiveUsd)
            {
                var safeDeactivateAt = p.EffectiveFromUtc >= FixedNowUtc.AddMinutes(-10)
                    ? p.EffectiveFromUtc.AddMinutes(1)
                    : FixedNowUtc.AddMinutes(-10);
                p.Deactivate(p.ConcurrencyVersion, "Temporarily disabled inside test tx", superAdminId, safeDeactivateAt);
            }
            if (existingActiveUsd.Count > 0) await db.SaveChangesAsync();

            // 1. Zero hardcoded defaults: missing policy must fail explicitly.
            var missingPolicy = await resolver.ResolveAsync(violatorId, "CommercialShipper", testCcy, FixedNowUtc);
            Assert.False(missingPolicy.IsSuccess);
            Assert.Equal("Finance.SecurityDeposit.NoActivePolicy", missingPolicy.Error!.Code);

            // 2. SuperAdmin publishes global policy for CommercialShipper / XTS.
            var actor = new MutableActor(superAdminId, HamoolaActorRoles.SuperAdmin);
            var svc = new SecurityDepositService(db, actor, reader, resolver, ledger, txRunner, time);
            var walletSvc = new WalletsAndLedgerService(db, actor, reader, ledger, time);

            var pubRes = await svc.PublishPolicyAsync(new PublishSecurityDepositPolicyRequest(
                ActorRoleCode: "CommercialShipper",
                CurrencyCode: testCcy,
                EnforcementMode: "FixedRequired",
                RequiredAmount: 50_000m,
                ReserveRatePerSettlement: null,
                ReplenishGraceHours: 72,
                CooldownReleaseHours: 48,
                SlashMakerCheckerThreshold: 10_000m,
                EffectiveFromUtc: FixedNowUtc.AddMinutes(-5),
                EffectiveToUtc: null,
                AuditReason: "Test global commercial shipper deposit policy"));
            Assert.True(pubRes.IsSuccess, pubRes.Error?.Code);

            // 3. Field-level override inherits unspecified fields from global policy.
            var ovRes = await svc.UpsertOverrideAsync(new UpsertSecurityDepositOverrideRequest(
                OwnerAccountId: violatorId,
                CurrencyCode: testCcy,
                EnforcementMode: null, // inherit FixedRequired
                RequiredAmount: 60_000m, // override
                ReserveRatePerSettlement: null,
                ReplenishGraceHours: null, // inherit 72
                CooldownReleaseHours: null, // inherit 48
                SlashMakerCheckerThreshold: null, // inherit 10,000
                EffectiveFromUtc: FixedNowUtc.AddMinutes(-1),
                EffectiveToUtc: null,
                Reason: "Higher collateral due to repeat late cancellations"));
            Assert.True(ovRes.IsSuccess, ovRes.Error?.Code);

            var resolved = await resolver.ResolveAsync(violatorId, "CommercialShipper", testCcy, FixedNowUtc);
            Assert.True(resolved.IsSuccess);
            Assert.True(resolved.Value!.IsOverridden);
            Assert.Equal("FixedRequired", resolved.Value.EnforcementMode);
            Assert.Equal(60_000m, resolved.Value.RequiredAmount);
            Assert.Equal(72, resolved.Value.ReplenishGraceHours);
            Assert.Equal(48, resolved.Value.CooldownReleaseHours);
            Assert.Equal(10_000m, resolved.Value.SlashMakerCheckerThreshold);

            // 4. Seed violator wallet with 200,000 XTS available balance via double-entry TopUp.
            var vWalletPair = await ledger.EnsureWalletWithLedgerAccountAsync(violatorId, testCcy, superAdminId);
            var clearing = await ledger.EnsureSystemLedgerAccountAsync(
                DoubleEntryLedgerService.TopUpClearingCode, "TopUp Clearing XTS", testCcy, "Debit", superAdminId);
            var seedCommit = await ledger.PostBalancedCommitAsync(new PostLedgerCommitCommand(
                "WalletTopUp", $"test-seed:{violatorId:N}", "WalletTopUpRequest", Guid.CreateVersion7(),
                "WalletTopUp", testCcy, superAdminId, "Test seed",
                [
                    new PostLedgerLineCommand(clearing.Value!.LedgerAccountId, "NotApplicable", "Debit", 200_000m),
                    new PostLedgerLineCommand(vWalletPair.Value.LedgerAccount.LedgerAccountId, "Available", "Credit", 200_000m),
                ]));
            Assert.True(seedCommit.IsSuccess, seedCommit.Error?.Code);

            // 5. Customer deposits 50,000 from Available -> SecurityDeposit.
            actor.ActorUserId = violatorId;
            actor.AccountId = violatorId;
            actor.ActorRole = HamoolaActorRoles.ShipperOwner;

            var depRes = await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(testCcy, 50_000m, "Initial bond"));
            Assert.True(depRes.IsSuccess, depRes.Error?.Code);
            Assert.Equal(150_000m, depRes.Value!.AvailableBalance);
            Assert.Equal(50_000m, depRes.Value.SecurityDepositBalance);
            Assert.Equal(10_000m, depRes.Value.ReplenishmentGapAmount); // 60k override - 50k deposited

            // 6. Self-refund blocked because FixedRequired minimum (60k override).
            var refundBlockedMin = await svc.RefundSelfAsync(new SelfServiceSecurityDepositRequest(testCcy, 1_000m));
            Assert.False(refundBlockedMin.IsSuccess);
            Assert.Equal("Finance.SecurityDeposit.BelowRequiredMinimum", refundBlockedMin.Error!.Code);

            // 7. Self-action ban: user cannot lock own collateral case.
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;
            var selfLock = await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(
                violatorId, harmedId, null, "LD-9001", testCcy, 30_000m, "Self lock attempt", null));
            Assert.False(selfLock.IsSuccess);
            Assert.Equal("Finance.SecurityDeposit.SelfActionForbidden", selfLock.Error!.Code);

            // 8. FinanceAdmin locks 30,000 for dispute case.
            actor.ActorUserId = financeAdminId;
            actor.AccountId = financeAdminId;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;

            var lockRes = await svc.LockCaseAsync(new LockSecurityDepositCaseRequest(
                violatorId, harmedId, null, "LD-9001", testCcy, 30_000m, "Confirmed late cancellation damage", "evidence://doc-1", "CommercialShipper"));
            Assert.True(lockRes.IsSuccess, lockRes.Error?.Code);
            var openedCase = lockRes.Value!;
            Assert.Equal("LockedForReview", openedCase.CaseStatus);

            // 9. Maker-Checker: FinanceAdmin proposing Split of 60,000 (> 10,000 threshold) goes to PendingSuperAdminApproval.
            var propRes = await svc.AdjudicateCaseAsync(openedCase.CaseId, new AdjudicateSecurityDepositCaseRequest(
                openedCase.ConcurrencyVersion,
                "Split",
                CompensationAmount: 40_000m,
                PenaltyAmount: 20_000m,
                HarmedOwnerAccountId: harmedId,
                DecisionReason: "Compensate carrier and apply penalty",
                EvidenceRef: "evidence://doc-2"));
            Assert.True(propRes.IsSuccess, propRes.Error?.Code);
            Assert.Equal("PendingSuperAdminApproval", propRes.Value!.CaseStatus);

            // 10. Proposer cannot self-approve own proposal even as SuperAdmin.
            actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            var selfApprove = await svc.AdjudicateCaseAsync(openedCase.CaseId, new AdjudicateSecurityDepositCaseRequest(
                propRes.Value.ConcurrencyVersion, "Split", 40_000m, 20_000m, harmedId, "Self approve attempt", null));
            Assert.False(selfApprove.IsSuccess);
            Assert.Equal("Finance.SecurityDeposit.SelfApprovalForbidden", selfApprove.Error!.Code);

            // 11. Distinct SuperAdmin approves Split (60k total vs 50k balance -> 40k comp, 10k penalty, 10k shortfall, edge alert set).
            actor.ActorUserId = superAdminId;
            actor.AccountId = superAdminId;
            actor.ActorRole = HamoolaActorRoles.SuperAdmin;

            var settleRes = await svc.AdjudicateCaseAsync(openedCase.CaseId, new AdjudicateSecurityDepositCaseRequest(
                propRes.Value.ConcurrencyVersion, "Split", 40_000m, 20_000m, harmedId, "Approved after evidence review", "evidence://doc-2"));
            Assert.True(settleRes.IsSuccess, settleRes.Error?.Code);
            var settled = settleRes.Value!;
            Assert.Equal("Settled", settled.CaseStatus);
            Assert.Equal(10_000m, settled.ShortfallAmount);
            Assert.NotNull(settled.LedgerCommitId);
            Assert.NotNull(settled.EdgeAlertSentAtUtc);
            Assert.Equal(FixedNowUtc.AddHours(72), settled.ReplenishDueAtUtc);

            // Verify balances: never negative, harmed paid first, penalty revenue separated.
            // Option C: legacy wallets.security_deposit_shortfall_amount MUST stay 0;
            // uncovered claim (10,000) lives ONLY on security_deposit_cases.shortfall_amount with PendingReview + due date!
            var violatorWalletAfter = await db.Wallets.AsNoTracking()
                .FirstAsync(w => w.OwnerAccountId == violatorId && w.CurrencyCode == testCcy);
            Assert.Equal(0m, violatorWalletAfter.SecurityDepositBalance);
            Assert.Equal(0m, violatorWalletAfter.SecurityDepositLockedAmount);
            Assert.Equal(0m, violatorWalletAfter.SecurityDepositShortfallAmount);
            Assert.Equal(FixedNowUtc, violatorWalletAfter.ReplenishmentStartedAtUtc);
            Assert.Equal(FixedNowUtc.AddHours(72), violatorWalletAfter.ReplenishmentDueAtUtc);
            Assert.Equal(40_000m, settled.PaidCompensationAmount);
            Assert.Equal(0m, settled.UncoveredCompensationAmount);
            Assert.Equal(10_000m, settled.PaidPenaltyAmount);
            Assert.Equal(10_000m, settled.UncoveredPenaltyAmount);
            Assert.Equal("PendingReview", settled.UncoveredClaimReviewStatus);
            Assert.Equal(FixedNowUtc.AddDays(14), settled.UncoveredClaimReviewDueAtUtc);

            var harmedWalletAfter = await db.Wallets.AsNoTracking()
                .FirstAsync(w => w.OwnerAccountId == harmedId && w.CurrencyCode == testCcy);
            Assert.Equal(40_000m, harmedWalletAfter.AvailableBalance);

            // Verify reconciliation across ALL 3 buckets.
            var recon = await walletSvc.ReconcileWalletAsync(violatorWalletAfter.WalletId);
            Assert.True(recon.IsSuccess, recon.Error?.Code);
            Assert.True(recon.Value!.IsBalanced);
            Assert.Equal(0m, recon.Value.SecurityDepositDelta);
            Assert.Equal(0m, recon.Value.AvailableDelta);
            Assert.Equal(0m, recon.Value.HeldDelta);

            // Verify re-adjudication is blocked (prevents double slash & duplicate edge alert).
            var dupSettle = await svc.AdjudicateCaseAsync(openedCase.CaseId, new AdjudicateSecurityDepositCaseRequest(
                settled.ConcurrencyVersion, "Release", 0m, 0m, null, "Duplicate attempt", null));
            Assert.False(dupSettle.IsSuccess);
            Assert.Equal("Finance.SecurityDeposit.InvalidCaseStatus", dupSettle.Error!.Code);

            // 12. Option C Replenishment & eligibility restoration:
            //     - Partial deposit MUST NOT extend grace deadline and MUST NOT reduce case.ShortfallAmount (10,000)!
            //     - Idempotent replay MUST NOT duplicate ledger entries.
            //     - Full deposit (60,000 override) clears replenishment window and restores eligibility,
            //       while historical uncovered claim (10,000) stays untouched and harmed receives NO extra money!
            var ct = TestContext.Current.CancellationToken;
            actor.ActorUserId = violatorId;
            actor.AccountId = violatorId;
            actor.ActorRole = HamoolaActorRoles.ShipperOwner;
            var eligibilityReader = new SecurityDepositEligibilityReader(db, resolver);

            // Strictly inside grace -> InGracePeriod (eligible); at/after grace -> ReplenishmentOverdue (blocked)
            var inGraceDecision = await eligibilityReader.EvaluateEligibilityAsync(violatorId, "CommercialShipper", testCcy, FixedNowUtc.AddHours(71), ct);
            Assert.True(inGraceDecision.IsEligible);
            Assert.Equal("InGracePeriod", inGraceDecision.EligibilityStatus);
            var blockedBefore = await eligibilityReader.EvaluateEligibilityAsync(violatorId, "CommercialShipper", testCcy, FixedNowUtc.AddHours(72), ct);
            Assert.False(blockedBefore.IsEligible);
            Assert.Equal("ReplenishmentOverdue", blockedBefore.EligibilityStatus);

            // Partial self-deposit of 4,000 -> balance 4,000, gap 56,000, deadline UNCHANGED, case shortfall STILL 10,000!
            var partialDeposit = await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(testCcy, 4_000m, "Partial replenish", "rep-partial-1"), ct);
            Assert.True(partialDeposit.IsSuccess, partialDeposit.Error?.Code);
            Assert.Equal(4_000m, partialDeposit.Value!.SecurityDepositBalance);
            Assert.Equal(56_000m, partialDeposit.Value.ReplenishmentGapAmount);
            Assert.Equal(0m, partialDeposit.Value.SecurityDepositShortfallAmount);
            Assert.Equal(FixedNowUtc.AddHours(72), partialDeposit.Value.ReplenishDueAtUtc);
            Assert.Equal(1, partialDeposit.Value.PendingUncoveredClaimsCount);
            Assert.Equal(10_000m, partialDeposit.Value.PendingUncoveredClaimsTotal);
            Assert.False((await eligibilityReader.EvaluateEligibilityAsync(violatorId, "CommercialShipper", testCcy, FixedNowUtc.AddHours(72), ct)).IsEligible);

            // Idempotent replay of the exact same 4,000 deposit -> balance MUST stay 4,000!
            var replayDeposit = await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(testCcy, 4_000m, "Partial replenish", "rep-partial-1"), ct);
            Assert.True(replayDeposit.IsSuccess, replayDeposit.Error?.Code);
            Assert.Equal(4_000m, replayDeposit.Value!.SecurityDepositBalance);
            Assert.Equal(56_000m, replayDeposit.Value.ReplenishmentGapAmount);

            // Mismatched amount under same idempotency key MUST still fail with payload mismatch!
            var mismatchedReplay = await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(testCcy, 5_000m, "Tampered replay", "rep-partial-1"), ct);
            Assert.False(mismatchedReplay.IsSuccess);
            Assert.Equal("Finance.Ledger.IdempotencyKeyPayloadMismatch", mismatchedReplay.Error!.Code);

            // Completing self-deposit of 56,000 (total 60,000 = override minimum) -> window cleared, eligibility RESTORED!
            var fullDeposit = await svc.DepositSelfAsync(new SelfServiceSecurityDepositRequest(testCcy, 56_000m, "Complete replenish", "rep-complete-2"), ct);
            Assert.True(fullDeposit.IsSuccess, fullDeposit.Error?.Code);
            Assert.Equal(60_000m, fullDeposit.Value!.SecurityDepositBalance);
            Assert.Equal(0m, fullDeposit.Value.ReplenishmentGapAmount);
            Assert.Null(fullDeposit.Value.ReplenishDueAtUtc);
            Assert.Null(fullDeposit.Value.ReplenishmentStartedAtUtc);
            Assert.True(fullDeposit.Value.IsEligible);
            Assert.Equal("Eligible", fullDeposit.Value.EligibilityStatus);

            var restoredDecision = await eligibilityReader.EvaluateEligibilityAsync(violatorId, "CommercialShipper", testCcy, FixedNowUtc.AddHours(72), ct);
            Assert.True(restoredDecision.IsEligible);
            Assert.Equal("Eligible", restoredDecision.EligibilityStatus);

            // Uncovered claim MUST remain 10,000 unchanged, and harmed wallet MUST NOT receive any extra transfer!
            var caseAfterReplenish = await db.SecurityDepositCases.AsNoTracking().SingleAsync(c => c.CaseId == openedCase.CaseId, ct);
            Assert.Equal(10_000m, caseAfterReplenish.ShortfallAmount);
            Assert.Equal("PendingReview", caseAfterReplenish.UncoveredClaimReviewStatus);
            var harmedAfterReplenish = await db.Wallets.AsNoTracking().SingleAsync(w => w.OwnerAccountId == harmedId && w.CurrencyCode == testCcy, ct);
            Assert.Equal(40_000m, harmedAfterReplenish.AvailableBalance);

            // Verify 3-bucket ledger reconciliation remains perfectly balanced after replenishment.
            actor.ActorUserId = superAdminId;
            actor.AccountId = superAdminId;
            actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            var reconAfterRep = await walletSvc.ReconcileWalletAsync(violatorWalletAfter.WalletId, ct);
            Assert.True(reconAfterRep.IsSuccess, reconAfterRep.Error?.Code);
            Assert.True(reconAfterRep.Value!.IsBalanced);
            Assert.Equal(0m, reconAfterRep.Value.SecurityDepositDelta);
            Assert.Equal(0m, reconAfterRep.Value.AvailableDelta);
            Assert.Equal(0m, reconAfterRep.Value.HeldDelta);
        }
        finally
        {
            await tx.RollbackAsync();
        }
    }
}
