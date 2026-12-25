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
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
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

    private sealed class TempHostEnv : IHostEnvironment, IDisposable
    {
        public TempHostEnv()
        {
            ContentRootPath = Path.Combine(Path.GetTempPath(), $"hamoola-proof-test-{Guid.NewGuid():N}");
            Directory.CreateDirectory(ContentRootPath);
        }
        public string EnvironmentName { get; set; } = "Testing";
        public string ApplicationName { get; set; } = "Hamoola.UnitTests";
        public string ContentRootPath { get; set; }
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public void Dispose()
        {
            if (Directory.Exists(ContentRootPath))
            {
                try { Directory.Delete(ContentRootPath, recursive: true); } catch { }
            }
        }
    }

    private static readonly byte[] MinimalPngBytes = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D];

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
    public void FinancialProviderConfiguration_CalculateFee_And_ValidateBounds_Work()
    {
        var fixedCfg = FinancialProviderConfiguration.CreateVersion(
            Guid.CreateVersion7(), 1, "ManualReceiptOnly", "Fixed", 500m,
            5000m, 100000m, null, false, true, Guid.CreateVersion7(), FixedNowUtc,
            "Initial tariff setup").Value!;

        Assert.Equal(500m, fixedCfg.CalculateFee(50000m));
        Assert.True(fixedCfg.ValidateAmountBounds(5000m).IsSuccess);
        Assert.Equal("Finance.Transfers.AmountBelowMinimum", fixedCfg.ValidateAmountBounds(4999m).Error!.Code);
        Assert.Equal("Finance.Transfers.AmountAboveMaximum", fixedCfg.ValidateAmountBounds(100001m).Error!.Code);

        var pctCfg = FinancialProviderConfiguration.CreateVersion(
            Guid.CreateVersion7(), 1, "ManualReceiptOnly", "Percentage", 1.5m,
            null, null, null, false, true, Guid.CreateVersion7(), FixedNowUtc,
            "Percentage tariff").Value!;

        Assert.Equal(150m, pctCfg.CalculateFee(10000m));
        Assert.True(pctCfg.ValidateAmountBounds(1m).IsSuccess);

        var noneCfg = FinancialProviderConfiguration.CreateVersion(
            Guid.CreateVersion7(), 1, "ManualReceiptOnly", "None", 250m,
            null, null, null, false, true, Guid.CreateVersion7(), FixedNowUtc).Value!;

        Assert.Equal(0m, noneCfg.CalculateFee(10000m));
    }

    [Fact]
    public async Task PostgreSql_ConfigVersioning_EnforcesAuditReason_Bounds_Fees_AndBalancedThreeLineLedger()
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
            using var env = new TempHostEnv();
            var proofStorage = new AccountProofStorageService(env);
            var receiptStorage = new TransferReceiptStorageService(env);
            var providersSvc = new FinanceProvidersService(db, actor, ledger, time);
            var transfersSvc = new TopUpsPayoutsService(db, actor, reader, ledger, proofStorage, time, txRunner, receiptStorage);
            var walletsSvc = new WalletsAndLedgerService(db, actor, reader, ledger, time);

            var kuraimi = (await providersSvc.ListProvidersAsync()).Value!
                .Single(p => p.ProviderCode == "AL_KURAIMI_BANK");

            // Reject missing/short audit reason
            var missingReason = await providersSvc.PublishConfigVersionAsync(
                kuraimi.ProviderId,
                new PublishProviderConfigRequest("ManualReceiptOnly", "Fixed", 500m, 5000m, 100000m, null, false, true, "bad"));
            Assert.False(missingReason.IsSuccess);
            Assert.Equal("Finance.Providers.AuditReasonRequired", missingReason.Error!.Code);

            // Publish valid new version with fixed 500 YER fee & bounds [5000, 100000]
            var published = await providersSvc.PublishConfigVersionAsync(
                kuraimi.ProviderId,
                new PublishProviderConfigRequest("ManualReceiptOnly", "Fixed", 500m, 5000m, 100000m, null, false, true, "تعديل رسوم السحب حسب تعرفة البنك"));
            Assert.True(published.IsSuccess);
            Assert.Equal("تعديل رسوم السحب حسب تعرفة البنك", published.Value!.AuditReason);

            var platAcc = (await providersSvc.CreatePlatformAccountAsync(
                new CreatePlatformFinancialAccountRequest(
                    kuraimi.ProviderId, "YER", "BankAccountNumber",
                    "حساب الكريمي رسوم - اختبار", "Kuraimi Fee Test", "Hamoola LLC",
                    $"TEST-FEE-{Guid.CreateVersion7():N}"[..18], null, null,
                    true, true, 1, true))).Value!;

            actor.ActorUserId = customerUserId;
            actor.AccountId = customerAccountId;
            actor.ActorRole = HamoolaActorRoles.ShipperOwner;

            // FundingOptions returns ActiveConfigs with the new fee & bounds
            var opts = (await providersSvc.ListFundingOptionsAsync()).Value!;
            var activeCfg = opts.ActiveConfigs.Single(c => c.FinancialProviderId == kuraimi.ProviderId);
            Assert.Equal(published.Value.ProviderConfigId, activeCfg.ProviderConfigId);
            Assert.Equal(500m, activeCfg.FeeValue);

            var savedReceipt = (await receiptStorage.SaveReceiptAsync(new MemoryStream(MinimalPngBytes), "receipt.png", MinimalPngBytes.Length)).Value!;

            // Top-up below minimum rejected
            var lowTopUp = await transfersSvc.SubmitMyTopUpAsync(new SubmitTopUpRequest(
                platAcc.PlatformAccountId, null, "BankTransfer", 1000m,
                $"REF-LOW-{Guid.CreateVersion7():N}"[..16], savedReceipt.ReceiptAttachmentKey, null, null,
                $"idem-low-{Guid.CreateVersion7():N}"));
            Assert.False(lowTopUp.IsSuccess);
            Assert.Equal("Finance.Transfers.AmountBelowMinimum", lowTopUp.Error!.Code);

            // Valid top-up 50,000 YER links ProviderConfigId
            var topUp = await transfersSvc.SubmitMyTopUpAsync(new SubmitTopUpRequest(
                platAcc.PlatformAccountId, null, "BankTransfer", 50000m,
                $"REF-FEE-{Guid.CreateVersion7():N}"[..16], savedReceipt.ReceiptAttachmentKey, null, null,
                $"idem-ok-{Guid.CreateVersion7():N}"));
            Assert.True(topUp.IsSuccess);

            actor.ActorUserId = financeAdminB;
            actor.AccountId = financeAdminB;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;
            Assert.True((await transfersSvc.ApproveTopUpAsync(
                topUp.Value!.TopupRequestId,
                new ApproveTopUpRequest(topUp.Value.RequestVersion, "Verified", true, true, true))).IsSuccess);

            actor.ActorUserId = customerUserId;
            actor.AccountId = customerAccountId;
            actor.ActorRole = HamoolaActorRoles.ShipperOwner;

            var proofUpload = await proofStorage.SaveProofAsync(new MemoryStream(MinimalPngBytes), "bank-proof.png", MinimalPngBytes.Length);
            Assert.True(proofUpload.IsSuccess);

            var userAcc = (await transfersSvc.CreateMyFinancialAccountAsync(
                new CreateUserFinancialAccountRequest(
                    kuraimi.ProviderId, "YER", "BankAccountNumber",
                    "حساب اختبار الرسوم", "شركة حمولة التجريبية للنقل",
                    $"301{Random.Shared.Next(100000, 999999)}", true, true, true,
                    OwnershipRelation: "Company",
                    ProofAttachmentKey: proofUpload.Value!.ProofAttachmentKey,
                    ProofDocumentType: "BankAppScreenshot"))).Value!;
            (await db.UserFinancialAccounts.SingleAsync(u => u.UserFinancialAccountId == userAcc.UserFinancialAccountId))
                .Verify(financeAdminB, FixedNowUtc);
            await db.SaveChangesAsync();

            // Payout 20,000 YER deducts 500 YER fee -> 19,500 YER net
            var payout = await transfersSvc.SubmitMyPayoutAsync(new SubmitPayoutRequest(
                userAcc.UserFinancialAccountId, "BankTransfer", 20000m,
                $"idem-fee-pay-{Guid.CreateVersion7():N}"));
            Assert.True(payout.IsSuccess);
            Assert.Equal(500m, payout.Value!.ProviderFeeAmount);
            Assert.Equal(19500m, payout.Value.NetDisbursementAmount);

            // Disburse posts balanced 3-line ledger commit
            actor.ActorUserId = financeAdminB;
            actor.AccountId = financeAdminB;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;

            var disbursed = await transfersSvc.DisbursePayoutAsync(
                payout.Value.PayoutRequestId,
                new DisbursePayoutRequest(payout.Value.RequestVersion, platAcc.PlatformAccountId, "FEE-DISB-01", null, "Disbursed with fee"));
            Assert.True(disbursed.IsSuccess);

            var lines = await db.LedgerEntries
                .AsNoTracking()
                .Where(e => e.LedgerCommitId == disbursed.Value!.SettlementLedgerCommitId)
                .ToListAsync();
            Assert.Equal(3, lines.Count);
            Assert.Equal(20000m, lines.Where(l => l.EntrySide == "Debit").Sum(l => l.Amount));
            Assert.Equal(20000m, lines.Where(l => l.EntrySide == "Credit").Sum(l => l.Amount));

            var feeAcc = await db.LedgerAccounts
                .AsNoTracking()
                .SingleAsync(a => a.AccountCode == DoubleEntryLedgerService.PlatformFeeRevenueCode && a.CurrencyCode == "YER");
            Assert.Contains(lines, l => l.LedgerAccountId == feeAcc.LedgerAccountId && l.Amount == 500m && l.EntrySide == "Credit");

            var rec = await walletsSvc.ReconcileWalletAsync(payout.Value.WalletId);
            Assert.True(rec.Value!.IsBalanced);
            Assert.Equal(30000m, rec.Value.LedgerAvailable);
            Assert.Equal(0m, rec.Value.LedgerHeld);
        }
        finally
        {
            await tx.RollbackAsync();
        }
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
            using var env = new TempHostEnv();
            var proofStorage = new AccountProofStorageService(env);
            var receiptStorage = new TransferReceiptStorageService(env);
            var providersSvc = new FinanceProvidersService(db, actor, ledger, time);
            var transfersSvc = new TopUpsPayoutsService(db, actor, reader, ledger, proofStorage, time, txRunner, receiptStorage);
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
            var uploadedReceipt = (await transfersSvc.UploadMyTopUpReceiptAsync(new MemoryStream(MinimalPngBytes), "kuraimi-slip.png", MinimalPngBytes.Length)).Value!;
            var topUpReq = new SubmitTopUpRequest(
                PlatformFinancialAccountId: platAcc.PlatformAccountId,
                UserFinancialAccountId: null,
                TopupMethod: "BankTransfer",
                Amount: 25000m,
                ExternalReferenceNumber: extRef,
                ReceiptAttachmentKey: uploadedReceipt.ReceiptAttachmentKey,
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
                new ApproveTopUpRequest(submittedTopUp.Value.RequestVersion, "Verified bank statement", true, true, true));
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

            var proofUpload2 = await proofStorage.SaveProofAsync(new MemoryStream(MinimalPngBytes), "bank-proof2.png", MinimalPngBytes.Length);
            Assert.True(proofUpload2.IsSuccess);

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
                    IsDefaultForTopup: true,
                    OwnershipRelation: "Company",
                    ProofAttachmentKey: proofUpload2.Value!.ProofAttachmentKey,
                    ProofDocumentType: "BankAppScreenshot"));
            Assert.True(userAccRes.IsSuccess);
            Assert.Equal("PendingVerification", userAccRes.Value!.VerificationStatus);

            // MinimumOneRequired: cannot deactivate user's only active financial account
            var deactLast = await transfersSvc.DeactivateMyFinancialAccountAsync(userAccRes.Value.UserFinancialAccountId);
            Assert.False(deactLast.IsSuccess);
            Assert.Equal("Finance.Accounts.MinimumOneRequired", deactLast.Error!.Code);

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
                    null,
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

    [Fact]
    public async Task ProofStorage_NameMatcher_Checklist_Disable_Reopen_AndDuplicateDetection_Work()
    {
        using var env = new TempHostEnv();
        var storage = new AccountProofStorageService(env);

        // Reject fake PNG (invalid magic bytes) and path traversal
        var fakeBytes = "NOT_A_PNG"u8.ToArray();
        var badMagic = await storage.SaveProofAsync(new MemoryStream(fakeBytes), "fake.png", fakeBytes.Length);
        Assert.False(badMagic.IsSuccess);
        Assert.Equal("Finance.Accounts.ProofInvalidFileType", badMagic.Error!.Code);

        var traversal = storage.OpenProof("../appsettings.json");
        Assert.False(traversal.IsSuccess);

        // Arabic name matcher
        Assert.Equal("Exact", ArabicNameMatcher.EvaluateMatch("أحمد محمد علي الشرعبي", "احمد محمد على الشرعبى"));
        Assert.Equal("Partial", ArabicNameMatcher.EvaluateMatch("أحمد محمد علي", "أحمد محمد صالح الحداد"));
        Assert.Equal("Mismatch", ArabicNameMatcher.EvaluateMatch("مؤسسة الأمل للتجارة", "خالد حسين باوزير"));

        var options = new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(ConnStr)
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new FinanceDbContext(options);
        await using var tx = await db.Database.BeginTransactionAsync();
        try
        {
            var userA = Guid.CreateVersion7();
            var userB = Guid.CreateVersion7();
            var adminId = Guid.CreateVersion7();
            var time = new FixedTime(FixedNowUtc);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), new PostgresFinanceTransactionRunner(db), time);
            var actor = new MutableActor(userA, HamoolaActorRoles.PartnerDispatcher);
            var providersSvc = new FinanceProvidersService(db, actor, ledger, time);
            var transfersSvc = new TopUpsPayoutsService(db, actor, new FallbackFinanceAccountDisplayReader(), ledger, storage, time);

            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;
            var kuraimi = (await providersSvc.ListProvidersAsync()).Value!.Single(p => p.ProviderCode == "AL_KURAIMI_BANK");

            var proof = await storage.SaveProofAsync(new MemoryStream(MinimalPngBytes), "app.png", MinimalPngBytes.Length);
            Assert.True(proof.IsSuccess);

            var sharedAccountNum = $"399{Random.Shared.Next(100000, 999999)}";
            actor.ActorUserId = userA;
            actor.AccountId = userA;
            actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;

            var accA = (await transfersSvc.CreateMyFinancialAccountAsync(new CreateUserFinancialAccountRequest(
                kuraimi.ProviderId, "YER", "BankAccountNumber", null,
                "سالم عبدالله حسين اليافعي", sharedAccountNum, true, true, true,
                "RegisteredOwner", proof.Value!.ProofAttachmentKey, "BankAppScreenshot"))).Value!;

            actor.ActorUserId = userB;
            actor.AccountId = userB;
            actor.ActorRole = HamoolaActorRoles.ShipperOwner;

            var accB = (await transfersSvc.CreateMyFinancialAccountAsync(new CreateUserFinancialAccountRequest(
                kuraimi.ProviderId, "YER", "BankAccountNumber", null,
                "خالد محمد علي الحداد", sharedAccountNum, true, true, true,
                "RegisteredOwner", proof.Value!.ProofAttachmentKey, "BankAppScreenshot"))).Value!;

            // Admin checks checklist enforcement & cross-user duplicate flag
            actor.ActorUserId = adminId;
            actor.AccountId = adminId;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;

            var missingChecklist = await transfersSvc.VerifyUserFinancialAccountAsync(
                accA.UserFinancialAccountId,
                new VerifyUserFinancialAccountRequest("DocumentProof", "check", NameMatched: true, IdentifierMatched: false, ProofAuthenticAndUnique: true));
            Assert.False(missingChecklist.IsSuccess);
            Assert.Equal("Finance.Accounts.VerifyChecklistRequired", missingChecklist.Error!.Code);

            var profiles = (await transfersSvc.ListUserFinancialProfilesForAdminAsync(null)).Value!;
            var profA = profiles.Single(p => p.OwnerAccountId == userA);
            Assert.True(profA.HasDuplicateAlert);
            Assert.Equal("PendingOnly", profA.ReadinessStatus);

            var verified = await transfersSvc.VerifyUserFinancialAccountAsync(
                accA.UserFinancialAccountId,
                new VerifyUserFinancialAccountRequest("DocumentProof", "Verified proof", true, true, true));
            Assert.True(verified.IsSuccess);
            Assert.Equal("Verified", verified.Value!.VerificationStatus);

            // Disable then Reopen
            var disabled = await transfersSvc.DisableUserFinancialAccountAsync(
                accA.UserFinancialAccountId,
                new DisableUserFinancialAccountRequest("تجميد مؤقت للاشتباه بتكرار الرقم"));
            Assert.True(disabled.IsSuccess);
            Assert.Equal("Disabled", disabled.Value!.VerificationStatus);

            var reopened = await transfersSvc.ReopenUserFinancialAccountAsync(accA.UserFinancialAccountId);
            Assert.True(reopened.IsSuccess);
            Assert.Equal("PendingVerification", reopened.Value!.VerificationStatus);
            Assert.NotNull(accB);
        }
        finally
        {
            await tx.RollbackAsync();
        }
    }

    [Fact]
    public async Task ReceiptStreaming_TopUpChecklist_DuplicatePayoutRef_FailPayout_AndSuperAdminGuards_WorkWithRollback()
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
            var financeAdminId = Guid.CreateVersion7();
            var superAdminId = Guid.CreateVersion7();

            var time = new FixedTime(FixedNowUtc);
            var txRunner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), txRunner, time);
            var reader = new FallbackFinanceAccountDisplayReader();
            var actor = new MutableActor(financeAdminId, HamoolaActorRoles.FinanceAdmin);

            using var env = new TempHostEnv();
            var proofStorage = new AccountProofStorageService(env);
            var receiptStorage = new TransferReceiptStorageService(env);
            var providersSvc = new FinanceProvidersService(db, actor, ledger, time);
            var transfersSvc = new TopUpsPayoutsService(db, actor, reader, ledger, proofStorage, time, txRunner, receiptStorage);
            var walletsSvc = new WalletsAndLedgerService(db, actor, reader, ledger, time);

            var kuraimi = (await providersSvc.ListProvidersAsync()).Value!
                .Single(p => p.ProviderCode == "AL_KURAIMI_BANK");

            var platAcc = (await providersSvc.CreatePlatformAccountAsync(
                new CreatePlatformFinancialAccountRequest(
                    kuraimi.ProviderId, "YER", "BankAccountNumber",
                    "حساب خزينة اختبار الحوكمة", "Governance Treasury Test", "Hamoola LLC",
                    $"GOV-{Guid.CreateVersion7():N}"[..16], null, null,
                    true, true, 1, true))).Value!;

            // 1. Customer cannot submit fake receipt key that wasn't uploaded
            actor.ActorUserId = customerAccountId;
            actor.AccountId = customerAccountId;
            actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;

            var forgedTopUp = await transfersSvc.SubmitMyTopUpAsync(new SubmitTopUpRequest(
                platAcc.PlatformAccountId, null, "BankTransfer", 40000m,
                $"REF-FORGED-{Guid.CreateVersion7():N}"[..18], "manual-ref/fake", null, null,
                $"idem-forged-{Guid.CreateVersion7():N}"));
            Assert.False(forgedTopUp.IsSuccess);
            Assert.Equal("Finance.Transfers.ReceiptNotFound", forgedTopUp.Error!.Code);

            // 2. Upload real PNG receipt -> ReceiptPreviewUrl populated & streamable
            var receipt = (await transfersSvc.UploadMyTopUpReceiptAsync(
                new MemoryStream(MinimalPngBytes), "topup-receipt.png", MinimalPngBytes.Length)).Value!;

            var validTopUp = (await transfersSvc.SubmitMyTopUpAsync(new SubmitTopUpRequest(
                platAcc.PlatformAccountId, null, "BankTransfer", 40000m,
                $"REF-OK-{Guid.CreateVersion7():N}"[..18], receipt.ReceiptAttachmentKey, "سالم اليافعي", null,
                $"idem-real-{Guid.CreateVersion7():N}"))).Value!;
            Assert.Equal($"/api/v1/finance/topups/{validTopUp.TopupRequestId}/receipt", validTopUp.ReceiptPreviewUrl);

            var streamRes = await transfersSvc.OpenTopUpReceiptAsync(validTopUp.TopupRequestId);
            Assert.True(streamRes.IsSuccess);
            Assert.Equal("image/png", streamRes.Value.ContentType);
            await streamRes.Value.Stream.DisposeAsync();

            // 3. FinanceAdmin cannot approve top-up without completing all 3 checklist items
            actor.ActorUserId = financeAdminId;
            actor.AccountId = financeAdminId;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;

            var incompleteApprove = await transfersSvc.ApproveTopUpAsync(
                validTopUp.TopupRequestId,
                new ApproveTopUpRequest(validTopUp.RequestVersion, "Missing ref check", true, true, false));
            Assert.False(incompleteApprove.IsSuccess);
            Assert.Equal("Finance.TopUps.ChecklistIncomplete", incompleteApprove.Error!.Code);

            var fullApprove = await transfersSvc.ApproveTopUpAsync(
                validTopUp.TopupRequestId,
                new ApproveTopUpRequest(validTopUp.RequestVersion, "Statement verified", true, true, true));
            Assert.True(fullApprove.IsSuccess);

            // 4. Verified payout account + duplicate outbound payout reference protection + FailPayout balance release
            actor.ActorUserId = customerAccountId;
            actor.AccountId = customerAccountId;
            actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;

            var proof = (await proofStorage.SaveProofAsync(new MemoryStream(MinimalPngBytes), "p.png", MinimalPngBytes.Length)).Value!;
            var userAcc = (await transfersSvc.CreateMyFinancialAccountAsync(new CreateUserFinancialAccountRequest(
                kuraimi.ProviderId, "YER", "BankAccountNumber", null,
                "سالم عبدالله حسين اليافعي", $"388{Random.Shared.Next(100000, 999999)}",
                true, true, true, "RegisteredOwner", proof.ProofAttachmentKey, "BankAppScreenshot"))).Value!;
            (await db.UserFinancialAccounts.SingleAsync(u => u.UserFinancialAccountId == userAcc.UserFinancialAccountId))
                .Verify(financeAdminId, FixedNowUtc);
            await db.SaveChangesAsync();

            var payA = (await transfersSvc.SubmitMyPayoutAsync(new SubmitPayoutRequest(
                userAcc.UserFinancialAccountId, "BankTransfer", 10000m, $"idem-pa-{Guid.CreateVersion7():N}"))).Value!;
            var payB = (await transfersSvc.SubmitMyPayoutAsync(new SubmitPayoutRequest(
                userAcc.UserFinancialAccountId, "BankTransfer", 10000m, $"idem-pb-{Guid.CreateVersion7():N}"))).Value!;

            actor.ActorUserId = financeAdminId;
            actor.AccountId = financeAdminId;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;

            var voucher = (await transfersSvc.UploadPayoutVoucherForAdminAsync(
                new MemoryStream(MinimalPngBytes), "bank-out.png", MinimalPngBytes.Length)).Value!;

            var sharedOutRef = $"OUT-BANK-{Guid.CreateVersion7():N}"[..18];
            var disbA = await transfersSvc.DisbursePayoutAsync(
                payA.PayoutRequestId,
                new DisbursePayoutRequest(payA.RequestVersion, platAcc.PlatformAccountId, sharedOutRef, voucher.ReceiptAttachmentKey, "Disbursed A"));
            Assert.True(disbA.IsSuccess);
            Assert.Equal($"/api/v1/finance/payouts/{payA.PayoutRequestId}/receipt", disbA.Value!.PayoutReceiptPreviewUrl);

            // Second payout reusing exact same outbound bank ref on same treasury account -> 409 DuplicateExternalReference
            var dupDisb = await transfersSvc.DisbursePayoutAsync(
                payB.PayoutRequestId,
                new DisbursePayoutRequest(payB.RequestVersion, platAcc.PlatformAccountId, sharedOutRef, null, "Accidental duplicate paste"));
            Assert.False(dupDisb.IsSuccess);
            Assert.Equal("Finance.Payouts.DuplicateExternalReference", dupDisb.Error!.Code);

            // FailPayout releases held 10,000 YER back to Available (30,000 YER Available, 0 Held)
            var failedB = await transfersSvc.FailPayoutAsync(
                payB.PayoutRequestId,
                new FailOrRejectPayoutRequest(payB.RequestVersion, "تعذر التحويل لتجاوز سقف المحفظة لدى البنك"));
            Assert.True(failedB.IsSuccess);
            Assert.Equal("Failed", failedB.Value!.PayoutStatus);

            var rec = (await walletsSvc.ReconcileWalletAsync(payA.WalletId)).Value!;
            Assert.True(rec.IsBalanced);
            Assert.Equal(30000m, rec.LedgerAvailable);
            Assert.Equal(0m, rec.LedgerHeld);

            // 5. SuperAdmin-only guards on PostWalletAdjustmentAsync & CloseWalletAsync
            var walletRow = await db.Wallets.AsNoTracking().SingleAsync(w => w.WalletId == payA.WalletId);
            var finAdminAdj = await walletsSvc.PostWalletAdjustmentAsync(
                walletRow.WalletId,
                new WalletAdjustmentRequest(walletRow.ConcurrencyVersion, "Credit", 1000m, "Unauthorized adjustment"));
            Assert.False(finAdminAdj.IsSuccess);
            Assert.Equal("Finance.Access.SuperAdminRequired", finAdminAdj.Error!.Code);

            var finAdminClose = await walletsSvc.CloseWalletAsync(
                walletRow.WalletId,
                new WalletModerationRequest(walletRow.ConcurrencyVersion, "Unauthorized close"));
            Assert.False(finAdminClose.IsSuccess);
            Assert.Equal("Finance.Access.SuperAdminRequired", finAdminClose.Error!.Code);

            actor.ActorUserId = superAdminId;
            actor.AccountId = superAdminId;
            actor.ActorRole = HamoolaActorRoles.SuperAdmin;

            var superAdj = await walletsSvc.PostWalletAdjustmentAsync(
                walletRow.WalletId,
                new WalletAdjustmentRequest(walletRow.ConcurrencyVersion, "Credit", 1000m, "تسوية معتمدة من المشرف الأعلى"));
            Assert.True(superAdj.IsSuccess);
            Assert.Equal(31000m, superAdj.Value!.AvailableBalance);
        }
        finally
        {
            await tx.RollbackAsync();
        }
    }
}
