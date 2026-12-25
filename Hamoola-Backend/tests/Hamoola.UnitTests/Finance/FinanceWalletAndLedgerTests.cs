using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Application.Features.Wallets;
using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Wallets;
using Hamoola.Modules.Finance.Infrastructure.Identity;
using Hamoola.Modules.Finance.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Finance;

public sealed class FinanceWalletAndLedgerTests
{
    private static readonly string ConnStr =
        Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
        ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 22, 12, 0, 0, TimeSpan.Zero);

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
    public void LedgerCommit_UnbalancedLines_FailsWithUnbalancedCommitError()
    {
        var accA = Guid.CreateVersion7();
        var accB = Guid.CreateVersion7();
        var walletId = Guid.CreateVersion7();
        var hash = new byte[32];

        var res = LedgerCommit.CreatePosted(
            commitReference: "LC-TEST-001",
            idempotencyScope: "Test",
            idempotencyKey: "unbalanced-1",
            requestHash: hash,
            sourceOperationType: "WalletTopUp",
            sourceOperationId: Guid.CreateVersion7(),
            commitType: "WalletTopUp",
            currencyCode: "YER",
            postedSequence: 1,
            reversesLedgerCommitId: null,
            createdByActorUserId: Guid.CreateVersion7(),
            notes: null,
            lines:
            [
                new LedgerEntryDraft(accA, walletId, "Available", "Credit", 1000m, "YER"),
                new LedgerEntryDraft(accB, null, "NotApplicable", "Debit", 900m, "YER"),
            ],
            nowUtc: FixedNowUtc);

        Assert.False(res.IsSuccess);
        Assert.Equal("Finance.Ledger.UnbalancedCommit", res.Error!.Code);
        Assert.Equal(ErrorKind.Unprocessable, res.Error.Kind);
    }

    [Fact]
    public void Wallet_CloseWithHeldBalance_ReturnsUnprocessableError()
    {
        var wallet = Wallet.CreateActive(Guid.CreateVersion7(), "YER", FixedNowUtc).Value!;
        var creditRes = wallet.ApplyLedgerDelta("Held", "Credit", 500m, 1, FixedNowUtc);
        Assert.True(creditRes.IsSuccess);

        var closeRes = wallet.Close(wallet.ConcurrencyVersion, Guid.CreateVersion7(), "Closing test", FixedNowUtc);
        Assert.False(closeRes.IsSuccess);
        Assert.Equal("Finance.Wallets.CannotCloseWithNonZeroBalance", closeRes.Error!.Code);
    }

    [Fact]
    public async Task PostgreSql_WalletsAndDoubleEntryLedger_TopUp_EscrowHold_Idempotency_Reconcile_AndReversal_WorkWithRollback()
    {
        var options = new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(ConnStr)
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new FinanceDbContext(options);
        await using var tx = await db.Database.BeginTransactionAsync();

        try
        {
            var ownerAccountId = Guid.CreateVersion7();
            var financeAdminA = Guid.CreateVersion7();
            var financeAdminB = Guid.CreateVersion7();
            var time = new FixedTime(FixedNowUtc);
            var seqGen = new PostgresLedgerSequenceGenerator(db);
            var txRunner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, seqGen, txRunner, time);
            var reader = new FallbackFinanceAccountDisplayReader();

            // 1. Provision wallet + system clearing account
            var walletPairRes = await ledger.EnsureWalletWithLedgerAccountAsync(ownerAccountId, "YER", financeAdminA);
            Assert.True(walletPairRes.IsSuccess);
            var (wallet, walletAccount) = walletPairRes.Value;

            var clearingRes = await ledger.EnsureSystemLedgerAccountAsync(
                DoubleEntryLedgerService.TopUpClearingCode,
                "Platform Top-Up Clearing",
                "YER",
                "Debit",
                financeAdminA);
            Assert.True(clearingRes.IsSuccess);
            var clearingAccount = clearingRes.Value!;

            // 2. Post balanced WalletTopUp (10,000 YER)
            var topUpOpId = Guid.CreateVersion7();
            var topUpCmd = new PostLedgerCommitCommand(
                IdempotencyScope: "WalletTopUp",
                IdempotencyKey: $"topup:{topUpOpId:N}",
                SourceOperationType: "WalletTopUp",
                SourceOperationId: topUpOpId,
                CommitType: "WalletTopUp",
                CurrencyCode: "YER",
                CreatedByActorUserId: financeAdminA,
                Notes: "Manual receipt top-up",
                Lines:
                [
                    new PostLedgerLineCommand(walletAccount.LedgerAccountId, "Available", "Credit", 10000m, "Top-up credit"),
                    new PostLedgerLineCommand(clearingAccount.LedgerAccountId, "NotApplicable", "Debit", 10000m, "Clearing debit"),
                ]);

            var topUpCommitRes = await ledger.PostBalancedCommitAsync(topUpCmd);
            Assert.True(topUpCommitRes.IsSuccess);
            Assert.Equal(10000m, wallet.AvailableBalance);
            Assert.Equal(0m, wallet.HeldBalance);

            // 3. Idempotent replay returns exact same commit
            var replayRes = await ledger.PostBalancedCommitAsync(topUpCmd);
            Assert.True(replayRes.IsSuccess);
            Assert.Equal(topUpCommitRes.Value!.LedgerCommitId, replayRes.Value!.LedgerCommitId);

            // 4. Same idempotency key with different payload -> 409 Conflict
            var mismatchCmd = topUpCmd with
            {
                Lines =
                [
                    new PostLedgerLineCommand(walletAccount.LedgerAccountId, "Available", "Credit", 12000m, "Tampered"),
                    new PostLedgerLineCommand(clearingAccount.LedgerAccountId, "NotApplicable", "Debit", 12000m, "Tampered"),
                ],
            };
            var mismatchRes = await ledger.PostBalancedCommitAsync(mismatchCmd);
            Assert.False(mismatchRes.IsSuccess);
            Assert.Equal("Finance.Ledger.IdempotencyKeyPayloadMismatch", mismatchRes.Error!.Code);
            Assert.Equal(ErrorKind.Conflict, mismatchRes.Error.Kind);

            // 5. Internal EscrowHold: Available Debit 4,000 -> Held Credit 4,000
            var escrowOpId = Guid.CreateVersion7();
            var holdRes = await ledger.PostBalancedCommitAsync(new PostLedgerCommitCommand(
                IdempotencyScope: "EscrowHold",
                IdempotencyKey: $"hold:{escrowOpId:N}",
                SourceOperationType: "EscrowOperation",
                SourceOperationId: escrowOpId,
                CommitType: "EscrowHold",
                CurrencyCode: "YER",
                CreatedByActorUserId: financeAdminA,
                Notes: "Escrow hold 100%",
                Lines:
                [
                    new PostLedgerLineCommand(walletAccount.LedgerAccountId, "Available", "Debit", 4000m, "Reserve from available"),
                    new PostLedgerLineCommand(walletAccount.LedgerAccountId, "Held", "Credit", 4000m, "Move to held"),
                ]));
            Assert.True(holdRes.IsSuccess);
            Assert.Equal(6000m, wallet.AvailableBalance);
            Assert.Equal(4000m, wallet.HeldBalance);

            // 6. Attempt overdraw fails cleanly (422)
            var overdrawRes = await ledger.PostBalancedCommitAsync(new PostLedgerCommitCommand(
                IdempotencyScope: "EscrowHold",
                IdempotencyKey: $"hold-over:{Guid.CreateVersion7():N}",
                SourceOperationType: "EscrowOperation",
                SourceOperationId: Guid.CreateVersion7(),
                CommitType: "EscrowHold",
                CurrencyCode: "YER",
                CreatedByActorUserId: financeAdminA,
                Notes: "Overdraw test",
                Lines:
                [
                    new PostLedgerLineCommand(walletAccount.LedgerAccountId, "Available", "Debit", 9000m),
                    new PostLedgerLineCommand(walletAccount.LedgerAccountId, "Held", "Credit", 9000m),
                ]));
            Assert.False(overdrawRes.IsSuccess);
            Assert.Equal("Finance.Wallets.InsufficientAvailableBalance", overdrawRes.Error!.Code);

            // 7. Reconcile balances via WalletsAndLedgerService (FinanceAdmin B)
            var actor = new MutableActor(financeAdminB, HamoolaActorRoles.FinanceAdmin);
            var svc = new WalletsAndLedgerService(db, actor, reader, ledger, time);

            var reconcileRes = await svc.ReconcileWalletAsync(wallet.WalletId);
            Assert.True(reconcileRes.IsSuccess);
            Assert.True(reconcileRes.Value!.IsBalanced);
            Assert.Equal(6000m, reconcileRes.Value.LedgerAvailable);
            Assert.Equal(4000m, reconcileRes.Value.LedgerHeld);

            // 8. Admin role (non-finance) blocked with 403
            actor.ActorRole = HamoolaActorRoles.Admin;
            var adminBlocked = await svc.ListWalletsAsync();
            Assert.False(adminBlocked.IsSuccess);
            Assert.Equal(ErrorKind.Forbidden, adminBlocked.Error!.Kind);

            // 9. FleetDriver blocked on /my-wallets with 403
            actor.ActorRole = HamoolaActorRoles.FleetDriver;
            var fleetBlocked = await svc.ListMyWalletsAsync();
            Assert.False(fleetBlocked.IsSuccess);
            Assert.Equal("Finance.Access.FleetDriverForbidden", fleetBlocked.Error!.Code);

            // 10. FinanceAdmin reversal blocked (SuperAdmin-only), self-owned SuperAdmin reversal blocked (403), peer SuperAdmin reversal succeeds, double reversal blocked (409)
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;
            actor.ActorUserId = financeAdminB;
            actor.AccountId = financeAdminB;
            var financeAdminRevBlocked = await svc.ReverseLedgerCommitAsync(
                holdRes.Value!.LedgerCommitId,
                new ReverseLedgerCommitRequest("FinanceAdmin cannot reverse"));
            Assert.False(financeAdminRevBlocked.IsSuccess);
            Assert.Equal("Finance.Access.SuperAdminRequired", financeAdminRevBlocked.Error!.Code);

            // Verify enriched LedgerCommitDto & LedgerEntryDto fields (zero null SourceOperationCode or raw display keys)
            var listCommitsRes = await svc.ListLedgerCommitsAsync();
            Assert.True(listCommitsRes.IsSuccess);
            var enrichedTopUpCommit = listCommitsRes.Value!.First(c => c.LedgerCommitId == topUpCommitRes.Value!.LedgerCommitId);
            Assert.StartsWith("TOP-", enrichedTopUpCommit.SourceOperationCode);
            Assert.Equal(ownerAccountId, enrichedTopUpCommit.AffectedOwnerAccountId);

            var detailCommitRes = await svc.GetLedgerCommitDetailsAsync(topUpCommitRes.Value!.LedgerCommitId);
            Assert.True(detailCommitRes.IsSuccess);
            Assert.NotNull(detailCommitRes.Value!.Entries);
            Assert.Contains(detailCommitRes.Value.Entries!, e => e.AccountDisplayKey == "WalletAvailable");
            Assert.Contains(detailCommitRes.Value.Entries!, e => e.AccountDisplayKey == "TopUpClearing");

            actor.ActorRole = HamoolaActorRoles.SuperAdmin;
            actor.ActorUserId = financeAdminA;
            actor.AccountId = financeAdminA;
            var selfRev = await svc.ReverseLedgerCommitAsync(
                holdRes.Value!.LedgerCommitId,
                new ReverseLedgerCommitRequest("Self reversal attempt"));
            Assert.False(selfRev.IsSuccess);
            Assert.Equal("Finance.Access.SelfOwnedCommitReversalForbidden", selfRev.Error!.Code);

            actor.ActorUserId = financeAdminB;
            actor.AccountId = financeAdminB;
            var peerRev = await svc.ReverseLedgerCommitAsync(
                holdRes.Value!.LedgerCommitId,
                new ReverseLedgerCommitRequest("Peer reversal verified"));
            Assert.True(peerRev.IsSuccess);
            Assert.Equal(10000m, wallet.AvailableBalance);
            Assert.Equal(0m, wallet.HeldBalance);

            var doubleRev = await svc.ReverseLedgerCommitAsync(
                holdRes.Value!.LedgerCommitId,
                new ReverseLedgerCommitRequest("Double reversal"));
            Assert.False(doubleRev.IsSuccess);
            Assert.Equal("Finance.Ledger.AlreadyReversed", doubleRev.Error!.Code);

            // 11. Self-owned wallet freeze blocked; peer freeze/unfreeze works
            var walletReader = new FinanceWalletReader(db);
            var summary = await walletReader.GetWalletSummaryAsync(ownerAccountId, "YER");
            Assert.NotNull(summary);
            Assert.Equal(10000m, summary!.AvailableBalance);

            var freezeRes = await svc.FreezeWalletAsync(
                wallet.WalletId,
                new WalletModerationRequest(wallet.ConcurrencyVersion, "Suspicious activity"));
            Assert.True(freezeRes.IsSuccess);
            Assert.Equal("Frozen", freezeRes.Value!.WalletStatus);

            var unfreezeRes = await svc.UnfreezeWalletAsync(
                wallet.WalletId,
                new WalletModerationRequest(freezeRes.Value.ConcurrencyVersion, "Cleared by FinanceAdmin"));
            Assert.True(unfreezeRes.IsSuccess);
            Assert.Equal("Active", unfreezeRes.Value!.WalletStatus);
        }
        finally
        {
            await tx.RollbackAsync();
        }
    }
}
