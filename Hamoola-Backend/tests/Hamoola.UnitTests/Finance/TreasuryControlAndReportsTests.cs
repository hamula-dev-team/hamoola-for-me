using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Features.Ledger;
using Hamoola.Modules.Finance.Application.Features.Providers;
using Hamoola.Modules.Finance.Application.Features.Transfers;
using Hamoola.Modules.Finance.Application.Features.Treasury;
using Hamoola.Modules.Finance.Infrastructure.Identity;
using Hamoola.Modules.Finance.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Xunit;

namespace Hamoola.UnitTests.Finance;

public sealed class TreasuryControlAndReportsTests
{
    private static readonly string ConnStr =
        Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
        ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 25, 12, 0, 0, TimeSpan.Zero);

    private static readonly byte[] MinimalPngBytes =
        Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==");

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

    private sealed class TempHostEnv : IWebHostEnvironment, IDisposable
    {
        public TempHostEnv()
        {
            ContentRootPath = Path.Combine(Path.GetTempPath(), $"hamoola-tr-test-{Guid.CreateVersion7():N}");
            Directory.CreateDirectory(ContentRootPath);
            ContentRootFileProvider = new PhysicalFileProvider(ContentRootPath);
        }
        public string EnvironmentName { get; set; } = "Development";
        public string ApplicationName { get; set; } = "Hamoola.UnitTests";
        public string WebRootPath { get; set; } = string.Empty;
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string ContentRootPath { get; set; }
        public IFileProvider ContentRootFileProvider { get; set; }
        public void Dispose()
        {
            try { Directory.Delete(ContentRootPath, recursive: true); } catch { }
        }
    }

    [Fact]
    public async Task PostgreSql_TreasuryFunding_InterAccountTransfer_Reconciliation_CashflowReport_AndPayoutOverdraftGuard_WorkWithRollback()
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
            var customerId = Guid.CreateVersion7();

            var time = new FixedTime(FixedNowUtc);
            var txRunner = new PostgresFinanceTransactionRunner(db);
            var ledger = new DoubleEntryLedgerService(db, new PostgresLedgerSequenceGenerator(db), txRunner, time);
            var reader = new FallbackFinanceAccountDisplayReader();
            var actor = new MutableActor(financeAdminId, HamoolaActorRoles.FinanceAdmin);
            using var env = new TempHostEnv();
            var proofStorage = new AccountProofStorageService(env);
            var receiptStorage = new TransferReceiptStorageService(env);

            var providersSvc = new FinanceProvidersService(db, actor, ledger, time);
            var treasurySvc = new TreasuryControlAndReportsService(db, actor, reader, ledger, txRunner, time, receiptStorage);
            var transfersSvc = new TopUpsPayoutsService(db, actor, reader, ledger, proofStorage, time, txRunner, receiptStorage);

            var providers = (await providersSvc.ListProvidersAsync()).Value!;
            var kuraimi = providers.Single(p => p.ProviderCode == "AL_KURAIMI_BANK");
            var jaib = providers.Single(p => p.ProviderCode == "JAIB_WALLET");

            var sourceAcc = (await providersSvc.CreatePlatformAccountAsync(
                new CreatePlatformFinancialAccountRequest(
                    kuraimi.ProviderId, "YER", "BankAccountNumber",
                    "خزينة الكريمي اختبار", "Kuraimi Treasury Test", "Hamoola LLC",
                    $"TR-KUR-{Guid.CreateVersion7():N}"[..16], null, 5000000m,
                    true, true, 1, true))).Value!;

            var destAcc = (await providersSvc.CreatePlatformAccountAsync(
                new CreatePlatformFinancialAccountRequest(
                    jaib.ProviderId, "YER", "WalletMobileNumber",
                    "خزينة جيب اختبار", "Jaib Treasury Test", "Hamoola LLC",
                    $"{Random.Shared.Next(700000000, 799999999)}", null, 5000000m,
                    true, true, 2, true))).Value!;

            // 1. FinanceAdmin blocked from capital funding (SuperAdmin-only)
            var deniedFunding = await treasurySvc.PostTreasuryFundingAsync(
                new CreateTreasuryFundingRequest(sourceAcc.PlatformAccountId, 200000m, "CAP-TEST-01", "Unauthorized funding attempt"));
            Assert.False(deniedFunding.IsSuccess);
            Assert.Equal("Finance.Access.SuperAdminRequired", deniedFunding.Error!.Code);

            // 2. SuperAdmin funds Kuraimi treasury account with 200,000 YER
            actor.ActorUserId = superAdminId;
            actor.AccountId = superAdminId;
            actor.ActorRole = HamoolaActorRoles.SuperAdmin;

            var fundingRes = await treasurySvc.PostTreasuryFundingAsync(
                new CreateTreasuryFundingRequest(sourceAcc.PlatformAccountId, 200000m, "CAP-TEST-01", "إيداع رأس مال تشغيلي افتتاحي للاختبار"));
            Assert.True(fundingRes.IsSuccess);

            // 3. FinanceAdmin transfers 50,000 YER (+ 500 YER fee) from Kuraimi to Jaib
            actor.ActorUserId = financeAdminId;
            actor.AccountId = financeAdminId;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;

            var overdraftTrf = await treasurySvc.PostInternalTransferAsync(
                new CreateTreasuryTransferRequest(sourceAcc.PlatformAccountId, destAcc.PlatformAccountId, 300000m, 0m, "TRF-OVER", "Should fail insufficient source"));
            Assert.False(overdraftTrf.IsSuccess);
            Assert.Equal("Finance.Treasury.InsufficientSourceBalance", overdraftTrf.Error!.Code);

            var validTrf = await treasurySvc.PostInternalTransferAsync(
                new CreateTreasuryTransferRequest(sourceAcc.PlatformAccountId, destAcc.PlatformAccountId, 50000m, 500m, "TRF-OK-01", "نقل رصيد لتغطية سحوبات جيب"));
            Assert.True(validTrf.IsSuccess);

            // 4. Verify Running-Balance Statement for Kuraimi (200,000 - 50,500 = 149,500)
            var kuraimiStmt = (await treasurySvc.GetAccountStatementAsync(sourceAcc.PlatformAccountId, null, null, null)).Value!;
            Assert.Equal(149500m, kuraimiStmt.ClosingLedgerBalance);
            Assert.Equal(2, kuraimiStmt.Lines.Count);
            Assert.Equal(149500m, kuraimiStmt.Lines[0].RunningBalance);

            // 5. Record bank statement reconciliation (Matched 100%)
            var snapRes = await treasurySvc.RecordReconciliationSnapshotAsync(
                new RecordBankReconciliationRequest(destAcc.PlatformAccountId, 50000m, "STMT-JAIB-01", "مطابقة يومية دقيقة"));
            Assert.True(snapRes.IsSuccess);
            Assert.Equal("Matched", snapRes.Value!.ReconciliationStatus);
            Assert.Equal(0m, snapRes.Value.VarianceAmount);

            // 6. Overview reflects live balances and cashflow report computes transfer volume & expenses
            var ov = (await treasurySvc.GetTreasuryOverviewAsync("YER")).Value!;
            Assert.Contains(ov.Accounts, a => a.PlatformAccountId == sourceAcc.PlatformAccountId && a.CurrentLedgerBalance == 149500m);
            Assert.Contains(ov.Accounts, a => a.PlatformAccountId == destAcc.PlatformAccountId && a.CurrentLedgerBalance == 50000m && a.LastReconciliationStatus == "Matched");

            var report = (await treasurySvc.GetCashflowAndRevenueReportAsync("YER", FixedNowUtc.AddDays(-7), FixedNowUtc.AddDays(1))).Value!;
            Assert.True(report.TotalCapitalFundingInflow >= 200000m);
            Assert.True(report.TotalInternalTransfersVolume >= 50000m);
            Assert.True(report.TransferFeeExpenses >= 500m);

            // 7. Strict overdraft guard blocks payout disbursement exceeding treasury account balance (Jaib has 50,000 YER)
            actor.ActorUserId = customerId;
            actor.AccountId = customerId;
            actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;

            var receipt = (await transfersSvc.UploadMyTopUpReceiptAsync(new MemoryStream(MinimalPngBytes), "r.png", MinimalPngBytes.Length)).Value!;
            var topUp = (await transfersSvc.SubmitMyTopUpAsync(new SubmitTopUpRequest(
                sourceAcc.PlatformAccountId, null, "BankTransfer", 80000m,
                $"REF-OVG-{Guid.CreateVersion7():N}"[..16], receipt.ReceiptAttachmentKey, null, null,
                $"idem-ovg-{Guid.CreateVersion7():N}"))).Value!;

            actor.ActorUserId = financeAdminId;
            actor.AccountId = financeAdminId;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;
            Assert.True((await transfersSvc.ApproveTopUpAsync(
                topUp.TopupRequestId,
                new ApproveTopUpRequest(topUp.RequestVersion, "OK", true, true, true))).IsSuccess);

            actor.ActorUserId = customerId;
            actor.AccountId = customerId;
            actor.ActorRole = HamoolaActorRoles.PartnerDispatcher;

            var proof = (await proofStorage.SaveProofAsync(new MemoryStream(MinimalPngBytes), "p.png", MinimalPngBytes.Length)).Value!;
            var uAcc = (await transfersSvc.CreateMyFinancialAccountAsync(new CreateUserFinancialAccountRequest(
                jaib.ProviderId, "YER", "WalletMobileNumber", null,
                "سالم اليافعي", $"{Random.Shared.Next(700000000, 799999999)}",
                true, true, true, "RegisteredOwner", proof.ProofAttachmentKey, "BankAppScreenshot"))).Value!;
            (await db.UserFinancialAccounts.SingleAsync(u => u.UserFinancialAccountId == uAcc.UserFinancialAccountId))
                .Verify(financeAdminId, FixedNowUtc);
            await db.SaveChangesAsync();

            var payout = (await transfersSvc.SubmitMyPayoutAsync(new SubmitPayoutRequest(
                uAcc.UserFinancialAccountId, "WalletTransfer", 60000m, $"idem-ovg-p-{Guid.CreateVersion7():N}"))).Value!;

            actor.ActorUserId = financeAdminId;
            actor.AccountId = financeAdminId;
            actor.ActorRole = HamoolaActorRoles.FinanceAdmin;

            var blockedDisburse = await transfersSvc.DisbursePayoutAsync(
                payout.PayoutRequestId,
                new DisbursePayoutRequest(payout.RequestVersion, destAcc.PlatformAccountId, "OUT-OVER-01", null, "Trying overdraft"));
            Assert.False(blockedDisburse.IsSuccess);
            Assert.Equal("Finance.Payouts.InsufficientTreasuryBalance", blockedDisburse.Error!.Code);
        }
        finally
        {
            await tx.RollbackAsync();
        }
    }
}
