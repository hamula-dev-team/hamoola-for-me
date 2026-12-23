using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Application.Features.Providers;
using Hamoola.Modules.Finance.Application.Features.Transfers;
using Hamoola.Modules.Finance.Application.Features.Wallets;
using Hamoola.Modules.Finance.Domain.Providers;
using Hamoola.Modules.Finance.Domain.Transfers;
using Hamoola.Modules.Finance.Infrastructure.Identity;
using Hamoola.Modules.Finance.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Finance;

public sealed class FinanceProvidersAndTransfersTests
{
    private static readonly string ConnStr =
        Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
        ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 22, 14, 0, 0, TimeSpan.Zero);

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
    public void UserFinancialAccount_RemittanceRecipient_RequiresFourWordNameAndMaxNineDigits()
    {
        var shortName = UserFinancialAccount.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            "YER",
            "RemittanceRecipient",
            null,
            "أحمد محمد علي",
            "771234567",
            supportsTopup: false,
            supportsPayout: true,
            isDefaultForTopup: false,
            FixedNowUtc);

        Assert.False(shortName.IsSuccess);
        Assert.Equal("Finance.Accounts.RemittanceFullNameRequired", shortName.Error!.Code);

        var longDigits = UserFinancialAccount.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            "YER",
            "WalletMobileNumber",
            null,
            "أحمد محمد علي حسن",
            "1234567890",
            supportsTopup: true,
            supportsPayout: true,
            isDefaultForTopup: true,
            FixedNowUtc);

        Assert.False(longDigits.IsSuccess);
        Assert.Equal("Finance.Accounts.InvalidNumericIdentifier", longDigits.Error!.Code);
    }

    [Fact]
    public void PlatformFinancialAccount_InvalidIdentifier_FailsValidation()
    {
        var res = PlatformFinancialAccount.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            "YER",
            "AlternativeAlias",
            "حساب اختبار",
            "Test Account",
            "Hamoola LLC",
            "ABC-12345",
            null,
            isAllowedForTopup: true,
            isAllowedForPayoutSource: false,
            dailyCollectionLimit: null,
            sortOrder: 1,
            isActive: true,
            Guid.CreateVersion7(),
            FixedNowUtc);

        Assert.False(res.IsSuccess);
        Assert.Equal("Finance.Accounts.InvalidNumericIdentifier", res.Error!.Code);
    }

    [Fact]
    public async Task PostgreSql_Providers_TopUp_Payout_Disburse_Reject_AndRoleGuards_WorkWithRollback()
    {
        var options = new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(ConnStr)
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new FinanceDbContext(options);
        await using var tx = await db.Database.BeginTransactionAsync();

        try
        {
            var customerAccountId = Guid.CreateVersion7();
            var customerUserId = Guid.CreateVersion7();
            var financeAdminA = Guid.CreateVersion7();
            var financeAdminB = Guid.CreateVersion7();

            var time = new FixedTime(FixedNowUtc);
            var seqGen = new PostgresLedgerSequenceGenerator(db);
            var txRunner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, seqGen, txRunner, time);
            var reader = new FallbackFinanceAccountDisplayReader();

            var actor = new MutableActor(financeAdminA, HamoolaActorRoles.FinanceAdmin);
            var providersSvc = new FinanceProvidersService(db, actor, ledger, time);
            var transfersSvc = new TopUpsPayoutsService(db, actor, reader, ledger, time);
            var walletsSvc = new WalletsAndLedgerService(db, actor, reader, ledger, time);

            // 1. Seeded 16 Yemeni providers load via ListProvidersAsync
            var providersRes = await providersSvc.ListProvidersAsync();
            Assert.True(providersRes.IsSuccess);
            Assert.True(providersRes.Value!.Count >= 16);
            var kuraimi = providersRes.Value.Single(p => p.ProviderCode == "AL_KURAIMI_BANK");

            // 2. Create PlatformFinancialAccount under AL_KURAIMI_BANK (YER) -> auto-creates System LedgerAccount
            var platAccRes = await providersSvc.CreatePlatformAccountAsync(
                new CreatePlatformFinancialAccountRequest(
                    FinancialProviderId: kuraimi.ProviderId,
                    CurrencyCode: "YER",
                    IdentifierType: "BankAccountNumber",
                    AccountDisplayNameAr: "حساب الكريمي الرئيسي - اختبار",
                    AccountDisplayNameEn: "Kuraimi Main Test Account",
                    AccountHolderName: "Hamoola Logistics LLC",
                    AccountNumberOrIdentifier: $"TEST-KR-{Guid.CreateVersion7():N}"[..18],
                    BranchOrRoutingNotes: "Sana'a Main Branch",
                    DailyCollectionLimit: 5000000m,
                    IsAllowedForTopup: true,
                    IsAllowedForPayoutSource: true,
                    SortOrder: 1,
                    IsActive: true));

            Assert.True(platAccRes.IsSuccess);
            var platAcc = platAccRes.Value!;
            Assert.StartsWith("SYS:PLAT:AL_KURAIMI_BANK:", platAcc.LinkedLedgerAccountCode);

            var sysLedgerAcc = await db.LedgerAccounts
                .AsNoTracking()
                .SingleAsync(l => l.LedgerAccountId == platAcc.LinkedLedgerAccountId);
            Assert.Equal("System", sysLedgerAcc.AccountType);
            Assert.Equal("Debit", sysLedgerAcc.NormalBalance);

            // 3. Customer submits TopUpRequest (with idempotency replay + duplicate externalRef 409)
            actor.ActorUserId = customerUserId;
            actor.AccountId = customerAccountId;
            actor.ActorRole = HamoolaActorRoles.ShipperOwner;

            var fundingOptionsRes = await providersSvc.ListFundingOptionsAsync();
            Assert.True(fundingOptionsRes.IsSuccess);
            Assert.Contains(fundingOptionsRes.Value!.PlatformAccounts, a => a.PlatformAccountId == platAcc.PlatformAccountId);

            var extRef = $"REF-{Guid.CreateVersion7():N}"[..16];
            var topUpReq = new SubmitTopUpRequest(
                PlatformFinancialAccountId: platAcc.PlatformAccountId,
                UserFinancialAccountId: null,
                TopupMethod: "BankTransfer",
                Amount: 25000m,
                ExternalReferenceNumber: extRef,
                ReceiptAttachmentKey: "receipts/test-kuraimi-001.jpg",
                SenderReferenceHint: "Sender test hint",
                UserNotes: "Top-up for escrow testing",
                IdempotencyKey: $"idem-topup-{Guid.CreateVersion7():N}");

            var submittedTopUp = await transfersSvc.SubmitMyTopUpAsync(topUpReq);
            Assert.True(submittedTopUp.IsSuccess);
            Assert.Equal("PendingFinanceReview", submittedTopUp.Value!.TopupStatus);

            var replayedTopUp = await transfersSvc.SubmitMyTopUpAsync(topUpReq);
            Assert.True(replayedTopUp.IsSuccess);
            Assert.Equal(submittedTopUp.Value.TopupRequestId, replayedTopUp.Value!.TopupRequestId);

            var dupRefRes = await transfersSvc.SubmitMyTopUpAsync(topUpReq with
            {
                IdempotencyKey = $"idem-topup-dup-{Guid.CreateVersion7():N}",
            });
            Assert.False(dupRefRes.IsSuccess);
            Assert.Equal("Finance.TopUps.DuplicateExternalReference", dupRefRes.Error!.Code);
            Assert.Equal(ErrorKind.Conflict, dupRefRes.Error.Kind);

            // 4. Self-approval blocked (403) even if user held FinanceAdmin role
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;
            var selfApprove = await transfersSvc.ApproveTopUpAsync(
                submittedTopUp.Value.TopupRequestId,
                new ApproveTopUpRequest(submittedTopUp.Value.RequestVersion, "Self-approve attempt"));
            Assert.False(selfApprove.IsSuccess);
            Assert.Equal("Finance.TopUps.SelfReviewForbidden", selfApprove.Error!.Code);
            Assert.Equal(ErrorKind.Forbidden, selfApprove.Error.Kind);

            // 5. Peer FinanceAdmin approves top-up -> Wallet Available increases + balanced ledger
            actor.ActorUserId = financeAdminB;
            actor.AccountId = financeAdminB;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;

            var approved = await transfersSvc.ApproveTopUpAsync(
                submittedTopUp.Value.TopupRequestId,
                new ApproveTopUpRequest(submittedTopUp.Value.RequestVersion, "Verified bank statement"));
            Assert.True(approved.IsSuccess);
            Assert.Equal("ApprovedCredited", approved.Value!.TopupStatus);
            Assert.NotNull(approved.Value.CreditLedgerCommitId);

            var reconcileAfterTopUp = await walletsSvc.ReconcileWalletAsync(submittedTopUp.Value.WalletId);
            Assert.True(reconcileAfterTopUp.IsSuccess);
            Assert.True(reconcileAfterTopUp.Value!.IsBalanced);
            Assert.Equal(25000m, reconcileAfterTopUp.Value.LedgerAvailable);
            Assert.Equal(0m, reconcileAfterTopUp.Value.LedgerHeld);

            // 6. Customer registers UserFinancialAccount, admin verifies it in test
            actor.ActorUserId = customerUserId;
            actor.AccountId = customerAccountId;
            actor.ActorRole = HamoolaActorRoles.ShipperOwner;

            var userAccRes = await transfersSvc.CreateMyFinancialAccountAsync(
                new CreateUserFinancialAccountRequest(
                    FinancialProviderId: kuraimi.ProviderId,
                    CurrencyCode: "YER",
                    IdentifierType: "BankAccountNumber",
                    AccountAliasName: "حساب الشركة الأساسي",
                    AccountHolderName: "شركة حمولة التجريبية للنقل",
                    AccountNumberOrIdentifier: $"300{Random.Shared.Next(100000, 999999)}",
                    SupportsTopup: true,
                    SupportsPayout: true,
                    IsDefaultForTopup: true));
            Assert.True(userAccRes.IsSuccess);
            Assert.Equal("PendingVerification", userAccRes.Value!.VerificationStatus);

            var trackedUserAcc = await db.UserFinancialAccounts
                .SingleAsync(u => u.UserFinancialAccountId == userAccRes.Value.UserFinancialAccountId);
            trackedUserAcc.Verify(financeAdminB, FixedNowUtc);
            await db.SaveChangesAsync();

            // 7. Submit first PayoutRequest (10,000 YER) -> HoldForProcessing -> Disburse
            var payout1Res = await transfersSvc.SubmitMyPayoutAsync(new SubmitPayoutRequest(
                UserFinancialAccountId: trackedUserAcc.UserFinancialAccountId,
                PayoutMethod: "BankTransfer",
                RequestedAmount: 10000m,
                IdempotencyKey: $"idem-pay1-{Guid.CreateVersion7():N}"));
            Assert.True(payout1Res.IsSuccess);
            Assert.Equal("PendingFinanceReview", payout1Res.Value!.PayoutStatus);

            var recAfterHold1 = await walletsSvc.ReconcileWalletAsync(payout1Res.Value.WalletId);
            // Switch to FinanceAdmin for reconciliation & moderation
            actor.ActorUserId = financeAdminB;
            actor.AccountId = financeAdminB;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;
            Assert.False(recAfterHold1.IsSuccess);

            recAfterHold1 = await walletsSvc.ReconcileWalletAsync(payout1Res.Value.WalletId);
            Assert.True(recAfterHold1.IsSuccess);
            Assert.True(recAfterHold1.Value!.IsBalanced);
            Assert.Equal(15000m, recAfterHold1.Value.LedgerAvailable);
            Assert.Equal(10000m, recAfterHold1.Value.LedgerHeld);

            var heldForProc = await transfersSvc.HoldPayoutForProcessingAsync(
                payout1Res.Value.PayoutRequestId,
                new HoldPayoutForProcessingRequest(
                    payout1Res.Value.RequestVersion,
                    platAcc.PlatformAccountId,
                    "Queued for bank batch"));
            Assert.True(heldForProc.IsSuccess);
            Assert.Equal("ApprovedProcessing", heldForProc.Value!.PayoutStatus);

            var disbursed = await transfersSvc.DisbursePayoutAsync(
                payout1Res.Value.PayoutRequestId,
                new DisbursePayoutRequest(
                    heldForProc.Value.RequestVersion,
                    platAcc.PlatformAccountId,
                    "BANK-DISB-001",
                    "receipts/disb-001.pdf",
                    "Transferred via Kuraimi"));
            Assert.True(disbursed.IsSuccess);
            Assert.Equal("Disbursed", disbursed.Value!.PayoutStatus);
            Assert.NotNull(disbursed.Value.SettlementLedgerCommitId);

            var recAfterDisb = await walletsSvc.ReconcileWalletAsync(payout1Res.Value.WalletId);
            Assert.True(recAfterDisb.IsSuccess);
            Assert.True(recAfterDisb.Value!.IsBalanced);
            Assert.Equal(15000m, recAfterDisb.Value.LedgerAvailable);
            Assert.Equal(0m, recAfterDisb.Value.LedgerHeld);

            // 8. Submit second PayoutRequest (6,000 YER) -> Reject -> PayoutReleasedBack returns Held -> Available
            actor.ActorUserId = customerUserId;
            actor.AccountId = customerAccountId;
            actor.ActorRole = HamoolaActorRoles.ShipperOwner;

            var payout2Res = await transfersSvc.SubmitMyPayoutAsync(new SubmitPayoutRequest(
                UserFinancialAccountId: trackedUserAcc.UserFinancialAccountId,
                PayoutMethod: "BankTransfer",
                RequestedAmount: 6000m,
                IdempotencyKey: $"idem-pay2-{Guid.CreateVersion7():N}"));
            Assert.True(payout2Res.IsSuccess);

            actor.ActorUserId = financeAdminB;
            actor.AccountId = financeAdminB;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;

            var rejected = await transfersSvc.RejectPayoutAsync(
                payout2Res.Value!.PayoutRequestId,
                new FailOrRejectPayoutRequest(payout2Res.Value.RequestVersion, "Beneficiary mismatch"));
            Assert.True(rejected.IsSuccess);
            Assert.Equal("Rejected", rejected.Value!.PayoutStatus);
            Assert.NotNull(rejected.Value.ReversalLedgerCommitId);

            var recAfterReject = await walletsSvc.ReconcileWalletAsync(payout2Res.Value.WalletId);
            Assert.True(recAfterReject.IsSuccess);
            Assert.True(recAfterReject.Value!.IsBalanced);
            Assert.Equal(15000m, recAfterReject.Value.LedgerAvailable);
            Assert.Equal(0m, recAfterReject.Value.LedgerHeld);

            // 9. Role guards: FleetDriver blocked on customer endpoints; Admin blocked on FinanceAdmin endpoints
            actor.ActorUserId = Guid.CreateVersion7();
            actor.AccountId = actor.ActorUserId;
            actor.ActorRole = HamoolaActorRoles.FleetDriver;

            Assert.Equal("Finance.Access.FleetDriverForbidden", (await providersSvc.ListFundingOptionsAsync()).Error!.Code);
            Assert.Equal("Finance.Access.FleetDriverForbidden", (await transfersSvc.ListMyFinancialAccountsAsync()).Error!.Code);
            Assert.Equal("Finance.Access.FleetDriverForbidden", (await transfersSvc.ListMyTopUpsAsync()).Error!.Code);
            Assert.Equal("Finance.Access.FleetDriverForbidden", (await transfersSvc.ListMyPayoutsAsync()).Error!.Code);

            actor.ActorRole = HamoolaActorRoles.Admin;
            Assert.Equal(ErrorKind.Forbidden, (await providersSvc.ListProvidersAsync()).Error!.Kind);
            Assert.Equal(ErrorKind.Forbidden, (await transfersSvc.ListTopUpsForAdminAsync()).Error!.Kind);
            Assert.Equal(ErrorKind.Forbidden, (await transfersSvc.ListPayoutsForAdminAsync()).Error!.Kind);
        }
        finally
        {
            await tx.RollbackAsync();
        }
    }
}
