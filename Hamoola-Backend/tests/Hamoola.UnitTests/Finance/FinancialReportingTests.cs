using System.Text;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Features.Reporting;
using Hamoola.Modules.Finance.Infrastructure.Identity;
using Hamoola.Modules.Finance.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Finance;

public sealed class FinancialReportingTests
{
    private static readonly string ConnStr =
        Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
        ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private static readonly DateTimeOffset FixedNow = new(2026, 12, 25, 18, 0, 0, TimeSpan.Zero);

    private sealed class TestActor(Guid userId, string role, Guid? accountId = null) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => accountId ?? userId;
        public string ActorRole => role;
        public bool IsInAnyRole(params string[] allowedRoles) =>
            allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class FixedTime(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private static FinanceDbContext CreateDb()
    {
        var opts = new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(ConnStr)
            .UseSnakeCaseNamingConvention()
            .Options;
        return new FinanceDbContext(opts);
    }

    [Fact]
    public async Task UserStatement_RunningBalanceMatchesWalletAvailable_WithoutDoubleSubtractingSettledPayouts()
    {
        await using var db = CreateDb();
        var partnerId = Guid.Parse("20000000-0000-0000-0000-000000000102");
        var wallet = await db.Wallets.AsNoTracking()
            .FirstOrDefaultAsync(w => w.OwnerAccountId == partnerId && w.CurrencyCode == "YER", TestContext.Current.CancellationToken);
        if (wallet is null) return; // Skip cleanly if test DB does not contain seeded partner

        var admin = new TestActor(Guid.CreateVersion7(), HamoolaActorRoles.FinanceAdmin);
        var svc = new FinancialReportingService(db, admin, new FallbackFinanceAccountDisplayReader(), new FixedTime(FixedNow));

        var res = await svc.GetUserStatementAsync(new UserStatementQuery(partnerId, "YER"), allowSelfAccess: false, TestContext.Current.CancellationToken);
        Assert.True(res.IsSuccess);
        var stmt = res.Value!;
        Assert.Equal(wallet.AvailableBalance, stmt.ClosingAvailableBalance);
        Assert.Equal(stmt.OpeningBalanceBeforePeriod + stmt.PeriodInflowTotal - stmt.PeriodOutflowTotal, stmt.ClosingAvailableBalance);
        if (stmt.Lines.Count > 0)
        {
            Assert.Equal(stmt.ClosingAvailableBalance, stmt.Lines[0].RunningBalance);
        }
    }

    [Fact]
    public async Task TrialBalance_ReturnsIndependentBalancedCurrencies()
    {
        await using var db = CreateDb();
        var admin = new TestActor(Guid.CreateVersion7(), HamoolaActorRoles.FinanceAdmin);
        var svc = new FinancialReportingService(db, admin, new FallbackFinanceAccountDisplayReader(), new FixedTime(FixedNow));

        var res = await svc.GetMultiCurrencyTrialBalanceAsync();
        Assert.True(res.IsSuccess);
        var report = res.Value!;
        Assert.Equal(3, report.Currencies.Count);
        Assert.Contains(report.Currencies, c => c.CurrencyCode == "YER");
        Assert.Contains(report.Currencies, c => c.CurrencyCode == "SAR");
        Assert.Contains(report.Currencies, c => c.CurrencyCode == "USD");

        foreach (var cur in report.Currencies)
        {
            Assert.Equal(cur.TotalDebits, cur.TotalCredits);
            Assert.True(cur.IsBalanced);
            Assert.Equal(0m, cur.Variance);
        }
    }

    [Fact]
    public async Task UserStatement_BlocksFleetDriver_AndBlocksCrossUserSelfAccess()
    {
        await using var db = CreateDb();
        var ownerA = Guid.CreateVersion7();
        var ownerB = Guid.CreateVersion7();

        var fleetDriver = new TestActor(ownerA, HamoolaActorRoles.FleetDriver);
        var svcDriver = new FinancialReportingService(db, fleetDriver, new FallbackFinanceAccountDisplayReader(), new FixedTime(FixedNow));
        var driverRes = await svcDriver.GetUserStatementAsync(new UserStatementQuery(ownerA, "YER"), allowSelfAccess: true);
        Assert.False(driverRes.IsSuccess);
        Assert.Equal(ErrorKind.Forbidden, driverRes.Error!.Kind);

        var otherUser = new TestActor(ownerB, HamoolaActorRoles.ShipperOwner, ownerB);
        var svcOther = new FinancialReportingService(db, otherUser, new FallbackFinanceAccountDisplayReader(), new FixedTime(FixedNow));
        var crossRes = await svcOther.GetUserStatementAsync(new UserStatementQuery(ownerA, "YER"), allowSelfAccess: true);
        Assert.False(crossRes.IsSuccess);
        Assert.Equal(ErrorKind.Forbidden, crossRes.Error!.Kind);
    }

    [Fact]
    public async Task UserStatement_RejectsInvalidDateRange()
    {
        await using var db = CreateDb();
        var admin = new TestActor(Guid.CreateVersion7(), HamoolaActorRoles.SuperAdmin);
        var svc = new FinancialReportingService(db, admin, new FallbackFinanceAccountDisplayReader(), new FixedTime(FixedNow));

        var res = await svc.GetUserStatementAsync(
            new UserStatementQuery(
                OwnerAccountId: Guid.CreateVersion7(),
                CurrencyCode: "YER",
                FromUtc: FixedNow,
                ToUtc: FixedNow.AddDays(-5)),
            allowSelfAccess: false);

        Assert.False(res.IsSuccess);
        Assert.Equal("Finance.Reports.InvalidDateRange", res.Error!.Code);
    }

    [Fact]
    public void Helpers_ShortenTreasuryName_AndMaskIdentifiers_AndHashIntegrity()
    {
        Assert.Equal("بنك الكريمي", FinancialReportingService.ShortenTreasuryName("حساب خزينة حمولة — بنك الكريمي (ريال يمني)", "بنك الكريمي"));
        Assert.Equal("جيب", FinancialReportingService.ShortenTreasuryName("محفظة خزينة حمولة — جيب (ريال يمني)", "محفظة جيب"));
        Assert.Equal("771****567", FinancialReportingService.FormatIdentifier("771234567", full: false));
        Assert.Equal("771234567", FinancialReportingService.FormatIdentifier("771234567", full: true));
        Assert.Equal(16, FinancialReportingService.ComputeIntegrityHash("sample-payload").Length);
    }

    [Fact]
    public void PdfRenderer_GeneratesValidArabicRtlPdf_WithEmbeddedCairoFont()
    {
        var renderer = new HamoolaPdfStatementRenderer();
        var sampleStmt = new UserAccountStatementDto(
            StatementReference: "STMT-20261225-A1B2C3",
            IntegrityHash: "0123456789ABCDEF",
            GeneratedAtUtc: FixedNow,
            OwnerAccountId: Guid.CreateVersion7(),
            OwnerDisplayName: "سالم عبدالله حسين اليافعي",
            OwnerRoleLabel: "TRANSPORT_PARTNER",
            CurrencyCode: "YER",
            FromUtc: FixedNow.AddDays(-30),
            ToUtc: FixedNow,
            FilterScope: "AllAccounts",
            SelectedAccount: null,
            SelectedProviderCode: null,
            SelectedProviderNameAr: null,
            SelectedProviderNameEn: null,
            OpeningBalanceBeforePeriod: 250000m,
            PeriodInflowTotal: 80000m,
            PeriodOutflowTotal: 25000m,
            ClosingAvailableBalance: 305000m,
            ClosingHeldBalance: 0m,
            ChannelTopUpTotal: 80000m,
            ChannelPayoutTotal: 25000m,
            ChannelNetFlow: 55000m,
            TotalLinesCount: 2,
            Lines:
            [
                new UserStatementLineDto(
                    LedgerEntryId: Guid.CreateVersion7(),
                    LedgerCommitId: Guid.CreateVersion7(),
                    CommitReference: "LC-261225-0000156",
                    FriendlyOperationCode: "TOP-9A8B7C",
                    MovementKind: "TopUp",
                    Direction: "Inflow",
                    TitleAr: "شحن محفظة معتمد",
                    TitleEn: "Approved Wallet Top-Up",
                    UserAccountDisplayName: "جيب",
                    UserAccountIdentifier: "771****567",
                    ProviderCode: "JAIB_WALLET",
                    ProviderNameAr: "محفظة جيب",
                    ProviderNameEn: "Jaib Wallet",
                    TreasuryAccountShortNameAr: "بنك الكريمي",
                    TreasuryAccountShortNameEn: "Kuraimi Bank",
                    ExternalReference: "EXT-1002",
                    Amount: 80000m,
                    RunningBalance: 330000m,
                    CurrencyCode: "YER",
                    StatusLabelAr: "مرحّل",
                    StatusLabelEn: "Posted",
                    Memo: null,
                    PostedAtUtc: FixedNow.AddDays(-2)),
                new UserStatementLineDto(
                    LedgerEntryId: Guid.CreateVersion7(),
                    LedgerCommitId: Guid.CreateVersion7(),
                    CommitReference: "LC-261225-0000159",
                    FriendlyOperationCode: "PAY-3D4E5F",
                    MovementKind: "Payout",
                    Direction: "Outflow",
                    TitleAr: "إتمام صرف طلب سحب",
                    TitleEn: "Payout Disbursed",
                    UserAccountDisplayName: "شبكة النجم",
                    UserAccountIdentifier: "772****890",
                    ProviderCode: "AL_NAJM_EXPRESS",
                    ProviderNameAr: "شبكة النجم",
                    ProviderNameEn: "Al-Najm Express",
                    TreasuryAccountShortNameAr: "شبكة النجم",
                    TreasuryAccountShortNameEn: "Al-Najm",
                    ExternalReference: "PAY-REF-9",
                    Amount: 25000m,
                    RunningBalance: 305000m,
                    CurrencyCode: "YER",
                    StatusLabelAr: "مصروف",
                    StatusLabelEn: "Disbursed",
                    Memo: null,
                    PostedAtUtc: FixedNow.AddDays(-1)),
            ],
            PendingOrRejectedRequests: [],
            AvailableAccounts: []);

        var pdfBytes = renderer.RenderUserStatementPdf(sampleStmt, isArabic: true, generatedByLabel: "SuperAdmin");
        Assert.NotNull(pdfBytes);
        Assert.True(pdfBytes.Length > 5_000, $"Expected PDF > 5KB, got {pdfBytes.Length} bytes");
        var header = Encoding.ASCII.GetString(pdfBytes, 0, 5);
        Assert.Equal("%PDF-", header);
    }

    [Fact]
    public async Task SettlementsAndEscrowAging_ReturnValidScopedReports()
    {
        await using var db = CreateDb();
        var admin = new TestActor(Guid.CreateVersion7(), HamoolaActorRoles.FinanceAdmin);
        var svc = new FinancialReportingService(db, admin, new FallbackFinanceAccountDisplayReader(), new FixedTime(FixedNow));

        var setRes = await svc.GetSettlementsReportAsync("YER", FixedNow.AddDays(-60), FixedNow, "All", "All", null);
        Assert.True(setRes.IsSuccess);
        Assert.Equal("YER", setRes.Value!.CurrencyCode);

        var agingRes = await svc.GetEscrowAgingReportAsync("YER");
        Assert.True(agingRes.IsSuccess);
        Assert.Equal(4, agingRes.Value!.Buckets.Count);

        var renderer = new HamoolaPdfStatementRenderer();
        var agingPdf = renderer.RenderEscrowAgingPdf(agingRes.Value!, isArabic: true);
        Assert.Equal("%PDF-", Encoding.ASCII.GetString(agingPdf, 0, 5));

        var settlementsPdf = renderer.RenderSettlementsReportPdf(setRes.Value!, isArabic: true);
        Assert.Equal("%PDF-", Encoding.ASCII.GetString(settlementsPdf, 0, 5));
    }
}
