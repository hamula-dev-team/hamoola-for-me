using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Governance;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Finance.Application.Features.SecurityDeposits;
using Hamoola.Modules.Finance.Domain.SecurityDeposits;
using Hamoola.Modules.Finance.Domain.Wallets;
using Hamoola.Modules.Finance.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Features.Awarding;
using Hamoola.Modules.Marketplace.Application.Features.Bidding;
using Hamoola.Modules.Marketplace.Application.Features.Eligibility;
using Hamoola.Modules.Marketplace.Domain.Awarding;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Identity;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Npgsql;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

/// <summary>
/// Comprehensive P0-1B tests covering unified Fail-Closed operational security deposit eligibility,
/// UTC grace-window boundary enforcement, 3-state MaxPendingBids policy, role defaults, cap reduction,
/// historical migration compatibility, and real multi-connection PostgreSQL advisory-lock concurrency.
/// </summary>
public sealed class P01BTempDbFixture : IAsyncLifetime
{
    public string BaseConnectionString { get; private set; } = string.Empty;
    public string ConnectionString { get; private set; } = string.Empty;
    private string _adminConnectionString = string.Empty;
    private string _tempDbName = string.Empty;

    public async ValueTask InitializeAsync()
    {
        BaseConnectionString = ResolveBaseConnectionString();
        var baseConn = BaseConnectionString;
        var adminBuilder = new NpgsqlConnectionStringBuilder(baseConn) { Database = "postgres" };
        _adminConnectionString = adminBuilder.ConnectionString;
        _tempDbName = $"hamoola_p01b_tmp_{Guid.NewGuid():N}"[..24];

        await using (var adminConn = new NpgsqlConnection(_adminConnectionString))
        {
            await adminConn.OpenAsync();
            await using var createCmd = new NpgsqlCommand($"CREATE DATABASE \"{_tempDbName}\";", adminConn);
            await createCmd.ExecuteNonQueryAsync();
        }

        var tmpBuilder = new NpgsqlConnectionStringBuilder(baseConn) { Database = _tempDbName, Pooling = true };
        ConnectionString = tmpBuilder.ConnectionString;

        await using var tmpConn = new NpgsqlConnection(ConnectionString);
        await tmpConn.OpenAsync();
        await using (var extCmd = new NpgsqlCommand(
            "CREATE EXTENSION IF NOT EXISTS postgis; CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS btree_gist;",
            tmpConn))
        {
            await extCmd.ExecuteNonQueryAsync();
        }

        var sqlDir = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "database", "sql"));
        foreach (var file in Directory.GetFiles(sqlDir, "*.sql").OrderBy(f => f, StringComparer.OrdinalIgnoreCase))
        {
            var raw = await File.ReadAllTextAsync(file);
            var cleaned = string.Join(
                '\n',
                raw.Split('\n').Where(line => !line.TrimStart().StartsWith('\\')));
            if (string.IsNullOrWhiteSpace(cleaned))
            {
                continue;
            }

            await using (var spCmd = new NpgsqlCommand("SET search_path TO public;", tmpConn))
            {
                await spCmd.ExecuteNonQueryAsync();
            }

            await using var cmd = new NpgsqlCommand(cleaned, tmpConn) { CommandTimeout = 120 };
            await cmd.ExecuteNonQueryAsync();
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (string.IsNullOrWhiteSpace(_tempDbName) || string.IsNullOrWhiteSpace(_adminConnectionString))
        {
            return;
        }

        NpgsqlConnection.ClearAllPools();
        await using var adminConn = new NpgsqlConnection(_adminConnectionString);
        await adminConn.OpenAsync();
        await using (var termCmd = new NpgsqlCommand(
            $"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = @db AND pid <> pg_backend_pid();",
            adminConn))
        {
            termCmd.Parameters.AddWithValue("db", _tempDbName);
            await termCmd.ExecuteNonQueryAsync();
        }

        await using var dropCmd = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{_tempDbName}\";", adminConn);
        await dropCmd.ExecuteNonQueryAsync();
    }

    private static string ResolveBaseConnectionString()
    {
        var env = Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION");
        if (!string.IsNullOrWhiteSpace(env))
        {
            return env;
        }

        var cfg = new ConfigurationBuilder()
            .AddUserSecrets("6c2d97f1-99f5-4f72-90bf-3ad42c1a8ad9")
            .AddUserSecrets("hamoola-api-dev-secrets")
            .Build();
        var secretConn = cfg["Database:ConnectionString"];
        if (!string.IsNullOrWhiteSpace(secretConn))
        {
            return secretConn;
        }

        Assert.Fail("PostgreSQL test connection string not configured (set HAMOOLA_TEST_CONNECTION or API UserSecrets).");
        return string.Empty;
    }
}

public sealed class MarketplaceEligibilityAndBidCapP01BTests(P01BTempDbFixture dbFixture)
    : IClassFixture<P01BTempDbFixture>
{
    private static readonly DateTimeOffset FixedNowUtc = new(2026, 12, 28, 12, 0, 0, TimeSpan.Zero);

    private string ResolveConnectionString() => dbFixture.ConnectionString;

    private sealed class MutableActor : ICurrentActorContext
    {
        public MutableActor(Guid userId, Guid accountId, string role)
        {
            ActorUserId = userId;
            AccountId = accountId;
            ActorRole = role;
        }

        public bool IsAuthenticated => true;
        public Guid? ActorUserId { get; set; }
        public Guid? AccountId { get; set; }
        public string? ActorRole { get; set; }
        public string? AccountType => ActorRole;
        public bool IsInAnyRole(params string[] allowedRoles)
            => allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class StubTime(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset Current { get; set; } = now;
        public override DateTimeOffset GetUtcNow() => Current;
    }

    private sealed class StubStandingReader(
        Func<Guid, string, SecurityDepositStandingDto?> resolver) : ISecurityDepositEligibilityReader
    {
        public Task<SecurityDepositEligibilityDecisionDto> EvaluateEligibilityAsync(
            Guid ownerAccountId,
            string? actorRoleCode,
            string currencyCode,
            DateTimeOffset asOfUtc,
            CancellationToken ct = default)
        {
            var res = resolver(ownerAccountId, currencyCode);
            if (res is null)
            {
                throw new InvalidOperationException("Simulated finance dependency failure.");
            }

            if (res.ShortfallAmount <= 0m)
            {
                return Task.FromResult(new SecurityDepositEligibilityDecisionDto(
                    true, SecurityDepositEligibilityStatuses.Eligible, SecurityDepositEligibilityBlockReasons.None));
            }

            if (res.ReplenishDueAtUtc.HasValue && res.ReplenishDueAtUtc.Value > asOfUtc)
            {
                return Task.FromResult(new SecurityDepositEligibilityDecisionDto(
                    true, SecurityDepositEligibilityStatuses.InGracePeriod, SecurityDepositEligibilityBlockReasons.None, res.ReplenishDueAtUtc));
            }

            return Task.FromResult(new SecurityDepositEligibilityDecisionDto(
                false, SecurityDepositEligibilityStatuses.ReplenishmentOverdue, SecurityDepositEligibilityBlockReasons.ReplenishmentOverdue, res.ReplenishDueAtUtc));
        }

        public Task<SecurityDepositStandingDto> GetStandingAsync(
            Guid ownerAccountId,
            string currencyCode,
            CancellationToken ct = default)
        {
            var res = resolver(ownerAccountId, currencyCode);
            if (res is null)
            {
                throw new InvalidOperationException("Simulated finance dependency failure.");
            }

            return Task.FromResult(res);
        }
    }

    private sealed class NullReturningStandingReader : ISecurityDepositEligibilityReader
    {
        public Task<SecurityDepositEligibilityDecisionDto> EvaluateEligibilityAsync(
            Guid ownerAccountId,
            string? actorRoleCode,
            string currencyCode,
            DateTimeOffset asOfUtc,
            CancellationToken ct = default)
            => Task.FromResult<SecurityDepositEligibilityDecisionDto>(null!);

        public Task<SecurityDepositStandingDto> GetStandingAsync(
            Guid ownerAccountId,
            string currencyCode,
            CancellationToken ct = default)
            => Task.FromResult<SecurityDepositStandingDto>(null!);
    }

    private sealed class StubGovernanceReader(
        string partnerMode = MaxPendingBidsModes.InheritDefault,
        int? partnerOverride = null,
        int partnerDefault = 50,
        string driverMode = MaxPendingBidsModes.CustomLimit,
        int? driverOverride = 5,
        int driverDefault = 5) : IGovernancePolicyReader
    {
        public string PartnerMode { get; set; } = partnerMode;
        public int? PartnerOverride { get; set; } = partnerOverride;
        public int PartnerDefault { get; set; } = partnerDefault;
        public string DriverMode { get; set; } = driverMode;
        public int? DriverOverride { get; set; } = driverOverride;
        public int DriverDefault { get; set; } = driverDefault;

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
                MaxPendingBidsPerIndependentDriver: DriverDefault,
                BiddingAntiSnipingThresholdMinutes: 0,
                BiddingAntiSnipingExtendMinutes: 0,
                BiddingAntiSnipingMaxExtensions: 0,
                MaxPendingBidsPerTransportPartner: PartnerDefault);

            IReadOnlyList<GovernanceActorPolicyDto> actors =
            [
                new("TransportPartner", 0m, 0m, true, true, true, true, 100, PartnerOverride, true, true, true, true, PartnerMode),
                new("IndependentDriver", 0m, 0m, false, false, true, true, null, DriverOverride, true, true, true, true, DriverMode),
            ];

            return Task.FromResult(new GovernancePublishingContextDto(settings, [], [], [], actors));
        }
    }

    private sealed class CountingEscrowGateway : IFinanceEscrowGateway
    {
        public int HoldCalls { get; private set; }
        public int CompensationCalls { get; private set; }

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
        {
            CompensationCalls++;
            return Task.FromResult(Result.Success());
        }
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

    private static MarketplaceDbContext CreateMktDb(string connStr) => new(
        new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options);

    private static FinanceDbContext CreateFinanceDb(string connStr) => new(
        new DbContextOptionsBuilder<FinanceDbContext>()
            .UseNpgsql(connStr)
            .UseSnakeCaseNamingConvention()
            .Options);

    private static AdministrationDbContext CreateAdminDb(string connStr) => new(
        new DbContextOptionsBuilder<AdministrationDbContext>()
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

    private static (LoadPublishingCycle Cycle, LoadPublishingSnapshot Snapshot) CreateOpenBiddingFixture(
        Guid ownerAccountId,
        DateTimeOffset nowUtc,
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
            biddingDeadlineUtc: pricingMode == "OpenBidding" ? nowUtc.AddDays(1) : null,
            preHoldOperationId: null,
            idempotencyKey: null,
            nowUtc: nowUtc);

        var snapshot = LoadPublishingSnapshot.Create(
            cycle.PublishingCycleId, loadId, "HML-P01B-" + loadId.ToString("N")[..6], "ShipperLoad", "Spot",
            cargoCategoryId, null, 5000m, null, "Standard", null, null, null, null,
            null, null, null, false, fixedPrice, currency,
            regionId, cityId, null, null, 12.78m, 45.01m,
            regionId, cityId, null, null, 2,
            nowUtc.AddDays(2), nowUtc.AddDays(3), null, 300m, null, "{}", nowUtc);

        return (cycle, snapshot);
    }

    private static Task CleanupCyclesAsync(string connStr, IEnumerable<Guid> cycleIds, CancellationToken ct)
        => Task.CompletedTask;

    [Fact]
    public async Task SecurityDepositEligibility_UnitMatrix_EnforcesGraceBoundaries_OpenLock_AndFailClosed()
    {
        var ct = TestContext.Current.CancellationToken;
        var providerId = Guid.CreateVersion7();

        // 1. Clean standing -> allowed
        var clean = new SecurityDepositStandingDto("YER", 0m, false);
        Assert.False(clean.IsBlockedByShortfallAt(FixedNowUtc));
        Assert.False(clean.IsInGracePeriodAt(FixedNowUtc));

        // 2. Open dispute lock with zero shortfall -> allowed
        var openLockNoShortfall = new SecurityDepositStandingDto("YER", 0m, true);
        Assert.False(openLockNoShortfall.IsBlockedByShortfallAt(FixedNowUtc));
        Assert.Null(await SecurityDepositEligibilityGuard.CheckProviderEligibilityAsync(
            new StubStandingReader((_, c) => new SecurityDepositStandingDto(c, 0m, true)),
            providerId, "TransportPartner", "YER", FixedNowUtc, isShipperFacingAction: false, logger: null, ct));

        // 3. Shortfall strictly inside UTC grace window -> allowed
        var grace = new SecurityDepositStandingDto("YER", 5000m, false, FixedNowUtc.AddSeconds(1));
        Assert.True(grace.IsInGracePeriodAt(FixedNowUtc));
        Assert.False(grace.IsBlockedByShortfallAt(FixedNowUtc));

        // 4. Exact grace boundary (ReplenishDueAtUtc == nowUtc) -> BLOCKED
        var exactBoundary = new SecurityDepositStandingDto("YER", 5000m, false, FixedNowUtc);
        Assert.False(exactBoundary.IsInGracePeriodAt(FixedNowUtc));
        Assert.True(exactBoundary.IsBlockedByShortfallAt(FixedNowUtc));

        // 5. After grace expiry -> BLOCKED
        var expired = new SecurityDepositStandingDto("YER", 5000m, false, FixedNowUtc.AddSeconds(-1));
        Assert.True(expired.IsBlockedByShortfallAt(FixedNowUtc));

        // 6. Shortfall with NULL ReplenishDueAtUtc -> FAIL-CLOSED BLOCKED (K2)
        var nullDue = new SecurityDepositStandingDto("YER", 5000m, false, null);
        Assert.True(nullDue.IsBlockedByShortfallAt(FixedNowUtc));
        var nullDueErr = await SecurityDepositEligibilityGuard.CheckProviderEligibilityAsync(
            new StubStandingReader((_, c) => new SecurityDepositStandingDto(c, 5000m, false, null)),
            providerId, "TransportPartner", "YER", FixedNowUtc, isShipperFacingAction: false, logger: null, ct);
        Assert.NotNull(nullDueErr);
        Assert.Equal("Marketplace.Eligibility.SecurityDepositShortfall", nullDueErr!.Code);

        // 7. Dependency throws -> Fail-Closed (503 for provider, neutral 409 for shipper)
        var providerDepErr = await SecurityDepositEligibilityGuard.CheckProviderEligibilityAsync(
            new StubStandingReader((_, _) => null),
            providerId, "TransportPartner", "YER", FixedNowUtc, isShipperFacingAction: false, logger: null, ct);
        Assert.Equal("Marketplace.Eligibility.SecurityDepositCheckUnavailable", providerDepErr!.Code);
        Assert.Equal(ErrorKind.ServiceUnavailable, providerDepErr.Kind);

        var shipperDepErr = await SecurityDepositEligibilityGuard.CheckProviderEligibilityAsync(
            new StubStandingReader((_, _) => null),
            providerId, "TransportPartner", "YER", FixedNowUtc, isShipperFacingAction: true, logger: null, ct);
        Assert.Equal("Marketplace.Awards.ProviderTemporarilyUnavailable", shipperDepErr!.Code);
        Assert.Equal(ErrorKind.Conflict, shipperDepErr.Kind);

        // 8. Null DTO returned -> Fail-Closed
        var nullStandingErr = await SecurityDepositEligibilityGuard.CheckProviderEligibilityAsync(
            new NullReturningStandingReader(),
            providerId, "TransportPartner", "YER", FixedNowUtc, isShipperFacingAction: true, logger: null, ct);
        Assert.Equal("Marketplace.Awards.ProviderTemporarilyUnavailable", nullStandingErr!.Code);
    }

    [Fact]
    public void MaxPendingBidsModes_ResolveEffectiveLimit_FollowsThreeStateContract()
    {
        Assert.Equal(50, MaxPendingBidsModes.ResolveEffectiveLimit(MaxPendingBidsModes.InheritDefault, null, 50));
        Assert.Equal(5, MaxPendingBidsModes.ResolveEffectiveLimit(MaxPendingBidsModes.InheritDefault, null, 5));
        Assert.Equal(12, MaxPendingBidsModes.ResolveEffectiveLimit(MaxPendingBidsModes.CustomLimit, 12, 50));
        Assert.Null(MaxPendingBidsModes.ResolveEffectiveLimit(MaxPendingBidsModes.Unlimited, null, 50));
        Assert.True(MaxPendingBidsModes.IsValid("InheritDefault"));
        Assert.True(MaxPendingBidsModes.IsValid("CustomLimit"));
        Assert.True(MaxPendingBidsModes.IsValid("Unlimited"));
        Assert.False(MaxPendingBidsModes.IsValid("Auto"));
    }

    [Fact]
    public async Task PostgreSql_SecurityDepositEligibilityReader_HandlesOpenLock_Grace_NullDue_AndEarliestDeadline()
    {
        var ct = TestContext.Current.CancellationToken;
        // finance.security_deposit_cases is provisioned by EF migration 20261226001329_AddSecurityDepositCollateralSystem
        // (applied to hamoola_db_test; documented as a separate clean-DB alignment item in P0-1B report).
        var connStr = dbFixture.BaseConnectionString;
        var accountId = Guid.CreateVersion7();
        var adminUserId = Guid.CreateVersion7();

        try
        {
            await using var finDb = CreateFinanceDb(connStr);
            var reader = new SecurityDepositEligibilityReader(finDb);

            // Clean account with no wallet
            var empty = await reader.GetStandingAsync(accountId, "YER", ct);
            Assert.False(empty.HasShortfall);
            Assert.False(empty.HasOpenDisputeLock);
            Assert.False(empty.IsBlockedByShortfallAt(FixedNowUtc));

            // Wallet with 0 shortfall + open LockedForReview case -> allowed
            var wallet = Wallet.CreateActive(accountId, "YER", FixedNowUtc).Value!;
            var openCase = SecurityDepositCase.OpenLock(
                "SDC-P01B-OPEN-" + accountId.ToString("N")[..6],
                accountId, null, null, null, "YER", "{}", 1000m,
                "Open review without shortfall", null, adminUserId, FixedNowUtc).Value!;
            finDb.Wallets.Add(wallet);
            finDb.SecurityDepositCases.Add(openCase);
            await finDb.SaveChangesAsync(ct);

            var openStanding = await reader.GetStandingAsync(accountId, "YER", ct);
            Assert.True(openStanding.HasOpenDisputeLock);
            Assert.False(openStanding.IsBlockedByShortfallAt(FixedNowUtc));

            // Wallet with shortfall + Settled case inside grace window -> allowed until exact boundary
            wallet.RecordSecurityDepositShortfall(2500m, FixedNowUtc);
            var graceCase = SecurityDepositCase.OpenLock(
                "SDC-P01B-GRACE-" + accountId.ToString("N")[..6],
                accountId, null, null, null, "YER", "{}", 1000m,
                "Shortfall with grace", null, adminUserId, FixedNowUtc).Value!;
            Assert.True(graceCase.MarkSettled(
                1, "PlatformPenalty", 0m, 3500m, 2500m, null, "Settled penalty", null,
                adminUserId, null, FixedNowUtc.AddHours(2), true, FixedNowUtc, FixedNowUtc.AddDays(14)).IsSuccess);
            finDb.SecurityDepositCases.Add(graceCase);
            await finDb.SaveChangesAsync(ct);

            var graceStanding = await reader.GetStandingAsync(accountId, "YER", ct);
            Assert.True(graceStanding.IsInGracePeriodAt(FixedNowUtc));
            Assert.False(graceStanding.IsBlockedByShortfallAt(FixedNowUtc));
            Assert.True(graceStanding.IsBlockedByShortfallAt(FixedNowUtc.AddHours(2)));

            // Add an earlier expired shortfall case -> earliest deadline wins -> BLOCKED immediately
            var expiredCase = SecurityDepositCase.OpenLock(
                "SDC-P01B-EXP-" + accountId.ToString("N")[..6],
                accountId, null, null, null, "YER", "{}", 500m,
                "Earlier expired shortfall", null, adminUserId, FixedNowUtc).Value!;
            Assert.True(expiredCase.MarkSettled(
                1, "PlatformPenalty", 0m, 1000m, 500m, null, "Settled earlier penalty", null,
                adminUserId, null, FixedNowUtc.AddMinutes(-1), true, FixedNowUtc, FixedNowUtc.AddDays(14)).IsSuccess);
            finDb.SecurityDepositCases.Add(expiredCase);
            await finDb.SaveChangesAsync(ct);

            var earliestStanding = await reader.GetStandingAsync(accountId, "YER", ct);
            Assert.Equal(FixedNowUtc.AddMinutes(-1), earliestStanding.ReplenishDueAtUtc);
            Assert.True(earliestStanding.IsBlockedByShortfallAt(FixedNowUtc));

            // Add a shortfall case with NULL ReplenishDueAtUtc -> NULL wins (Fail-Closed)
            var nullCase = SecurityDepositCase.OpenLock(
                "SDC-P01B-NULL-" + accountId.ToString("N")[..6],
                accountId, null, null, null, "YER", "{}", 500m,
                "Shortfall without grace", null, adminUserId, FixedNowUtc).Value!;
            Assert.True(nullCase.MarkSettled(
                1, "PlatformPenalty", 0m, 1000m, 500m, null, "Settled no-grace penalty", null,
                adminUserId, null, null, true, FixedNowUtc, FixedNowUtc.AddDays(14)).IsSuccess);
            finDb.SecurityDepositCases.Add(nullCase);
            await finDb.SaveChangesAsync(ct);

            var nullStanding = await reader.GetStandingAsync(accountId, "YER", ct);
            Assert.Null(nullStanding.ReplenishDueAtUtc);
            Assert.True(nullStanding.IsBlockedByShortfallAt(FixedNowUtc));
        }
        finally
        {
            await using var cleanDb = CreateFinanceDb(connStr);
            await cleanDb.Database.ExecuteSqlAsync($"DELETE FROM finance.security_deposit_cases WHERE violator_owner_account_id = {accountId};", ct);
            await cleanDb.Database.ExecuteSqlAsync($"DELETE FROM finance.wallets WHERE owner_account_id = {accountId};", ct);
        }
    }

    [Fact]
    public async Task PostgreSql_Migration17_PreservesLegacyPolicies_AndEnforcesCouplingConstraint()
    {
        var ct = TestContext.Current.CancellationToken;
        var connStr = ResolveConnectionString();

        await using var adminDb = CreateAdminDb(connStr);
        var policies = await adminDb.ActorOperationPolicies.AsNoTracking().ToListAsync(ct);
        Assert.Equal(4, policies.Count);
        Assert.DoesNotContain(policies, p => p.MaxPendingBidsMode == "Unlimited");

        var partner = policies.Single(p => p.ActorRoleCode == "TransportPartner");
        Assert.Equal("InheritDefault", partner.MaxPendingBidsMode);
        Assert.Null(partner.MaxPendingBidsOverride);

        // Untouched IndependentDriver baseline seed (5 == system default, updated_by_admin_user_id IS NULL)
        // MUST migrate to InheritDefault (NULL) so it tracks system_settings changes!
        var driver = policies.Single(p => p.ActorRoleCode == "IndependentDriver");
        Assert.Equal("InheritDefault", driver.MaxPendingBidsMode);
        Assert.Null(driver.MaxPendingBidsOverride);

        // Verify InheritDefault / CustomLimit / Unlimited behavior when system default changes (5 -> 8)
        Assert.Equal(8, MaxPendingBidsModes.ResolveEffectiveLimit(MaxPendingBidsModes.InheritDefault, null, 8));
        Assert.Equal(3, MaxPendingBidsModes.ResolveEffectiveLimit(MaxPendingBidsModes.CustomLimit, 3, 8));
        Assert.Null(MaxPendingBidsModes.ResolveEffectiveLimit(MaxPendingBidsModes.Unlimited, null, 8));

        var currentSettings = await adminDb.SystemSettings.AsNoTracking().SingleAsync(s => s.IsCurrent, ct);
        Assert.Equal(50, currentSettings.MaxPendingBidsPerTransportPartner);
        Assert.Equal(5, currentSettings.MaxPendingBidsPerIndependentDriver);

        // CHECK constraint MUST reject invalid mode/override coupling in PostgreSQL
        var exUnlimited = await Assert.ThrowsAsync<PostgresException>(() =>
            adminDb.Database.ExecuteSqlAsync(
                $"UPDATE administration.actor_operation_policies SET max_pending_bids_mode = 'Unlimited', max_pending_bids_override = 10 WHERE actor_role_code = 'TransportPartner';",
                ct));
        Assert.Equal(PostgresErrorCodes.CheckViolation, exUnlimited.SqlState);
        Assert.Equal("chk_aop_max_pending_bids_coupling", exUnlimited.ConstraintName);

        var exCustomNull = await Assert.ThrowsAsync<PostgresException>(() =>
            adminDb.Database.ExecuteSqlAsync(
                $"UPDATE administration.actor_operation_policies SET max_pending_bids_mode = 'CustomLimit', max_pending_bids_override = NULL WHERE actor_role_code = 'TransportPartner';",
                ct));
        Assert.Equal(PostgresErrorCodes.CheckViolation, exCustomNull.SqlState);
        Assert.Equal("chk_aop_max_pending_bids_coupling", exCustomNull.ConstraintName);

        // API validation: mismatched mode/override rejected cleanly
        var actor = new MutableActor(Guid.CreateVersion7(), Guid.CreateVersion7(), HamoolaActorRoles.SuperAdmin);
        var svc = new GovernancePoliciesService(
            adminDb, actor, new GovernanceAccessGuard(actor), new CatalogMutationSupport(adminDb, actor), new StubTime(FixedNowUtc));

        var badInherit = await svc.UpdateActorAsync(
            "TransportPartner",
            new UpdateActorPolicyRequest(
                "شريك النقل", "Transport Partner", null, null,
                true, true, true, true, true, true, true, 100, 10, true,
                AuditReason: "Invalid inherit test", RowVersion: null, MaxPendingBidsMode: "InheritDefault"),
            ct);
        Assert.False(badInherit.IsSuccess);
        Assert.Equal("Administration.Governance.InvalidMaxPendingBidsPolicy", badInherit.Error!.Code);

        var badUnlimited = await svc.UpdateActorAsync(
            "TransportPartner",
            new UpdateActorPolicyRequest(
                "شريك النقل", "Transport Partner", null, null,
                true, true, true, true, true, true, true, 100, 10, true,
                AuditReason: "Invalid unlimited test", RowVersion: null, MaxPendingBidsMode: "Unlimited"),
            ct);
        Assert.False(badUnlimited.IsSuccess);
        Assert.Equal("Administration.Governance.InvalidMaxPendingBidsPolicy", badUnlimited.Error!.Code);

        // Enabling Unlimited without AuditReason MUST fail
        var unlimitedNoReason = await svc.UpdateActorAsync(
            "TransportPartner",
            new UpdateActorPolicyRequest(
                "شريك النقل", "Transport Partner", null, null,
                true, true, true, true, true, true, true, 100, null, true,
                AuditReason: "ok", RowVersion: null, MaxPendingBidsMode: "Unlimited"),
            ct);
        Assert.False(unlimitedNoReason.IsSuccess);
        Assert.Equal("Administration.Governance.AuditReasonRequired", unlimitedNoReason.Error!.Code);

        // Enabling Unlimited WITH AuditReason succeeds, AND legacy client sending (mode: null, override: null)
        // preserves Unlimited instead of silently stripping it!
        var setUnlimited = await svc.UpdateActorAsync(
            "TransportPartner",
            new UpdateActorPolicyRequest(
                "شريك النقل", "Transport Partner", null, null,
                true, true, true, true, true, true, true, 100, null, true,
                AuditReason: "Approved strategic unlimited partner cap", RowVersion: null, MaxPendingBidsMode: "Unlimited"),
            ct);
        Assert.True(setUnlimited.IsSuccess, setUnlimited.Error?.Code);
        Assert.Equal("Unlimited", setUnlimited.Value!.MaxPendingBidsMode);

        var legacyUpdate = await svc.UpdateActorAsync(
            "TransportPartner",
            new UpdateActorPolicyRequest(
                "شريك النقل", "Transport Partner", null, null,
                true, true, true, true, true, true, true, 100, null, true,
                AuditReason: "Legacy UI save without mode field", RowVersion: setUnlimited.Value.RowVersion, MaxPendingBidsMode: null),
            ct);
        Assert.True(legacyUpdate.IsSuccess, legacyUpdate.Error?.Code);
        Assert.Equal("Unlimited", legacyUpdate.Value!.MaxPendingBidsMode);
        Assert.Null(legacyUpdate.Value.MaxPendingBidsOverride);

        // Disabling Unlimited without AuditReason MUST fail
        var disableUnlimitedNoReason = await svc.UpdateActorAsync(
            "TransportPartner",
            new UpdateActorPolicyRequest(
                "شريك النقل", "Transport Partner", null, null,
                true, true, true, true, true, true, true, 100, null, true,
                AuditReason: null, RowVersion: legacyUpdate.Value.RowVersion, MaxPendingBidsMode: "InheritDefault"),
            ct);
        Assert.False(disableUnlimitedNoReason.IsSuccess);
        Assert.Equal("Administration.Governance.AuditReasonRequired", disableUnlimitedNoReason.Error!.Code);

        // Restore TransportPartner back to InheritDefault cleanly with audit reason
        var restoreInherit = await svc.UpdateActorAsync(
            "TransportPartner",
            new UpdateActorPolicyRequest(
                "شريك النقل", "Transport Partner", null, null,
                true, true, true, true, true, true, true, 100, null, true,
                AuditReason: "Restore default policy after test", RowVersion: legacyUpdate.Value.RowVersion, MaxPendingBidsMode: "InheritDefault"),
            ct);
        Assert.True(restoreInherit.IsSuccess, restoreInherit.Error?.Code);
        Assert.Equal("InheritDefault", restoreInherit.Value!.MaxPendingBidsMode);
        Assert.Null(restoreInherit.Value.MaxPendingBidsOverride);
    }

    [Fact]
    public async Task PostgreSql_DepositEnforcement_BlocksSubmitReviseAcceptInstantBook_AllowsWithdrawAndExistingAward()
    {
        var ct = TestContext.Current.CancellationToken;
        var connStr = ResolveConnectionString();
        var ownerId = Guid.CreateVersion7();
        var partnerId = Guid.CreateVersion7();
        var createdCycles = new List<Guid>();

        try
        {
            var (cargoId, regionId, cityId) = await LoadSeededCatalogRefsAsync(connStr, ct);
            var (bidCycle, bidSnap) = CreateOpenBiddingFixture(ownerId, FixedNowUtc, cargoId, regionId, cityId);
            var (bookCycle, bookSnap) = CreateOpenBiddingFixture(ownerId, FixedNowUtc, cargoId, regionId, cityId, "FixedPriceInstantBook", 150000m);
            var (existingAwardCycle, existingAwardSnap) = CreateOpenBiddingFixture(ownerId, FixedNowUtc, cargoId, regionId, cityId, "FixedPriceInstantBook", 100000m);
            createdCycles.AddRange([bidCycle.PublishingCycleId, bookCycle.PublishingCycleId, existingAwardCycle.PublishingCycleId]);

            var existingAward = LoadAward.CreateActiveFunded(
                Guid.CreateVersion7(), existingAwardCycle.LoadId, existingAwardCycle.PublishingCycleId,
                "InstantBook", null, ownerId, partnerId, partnerId, "TransportPartner", null,
                100000m, "YER", 1, 0m, 0m, Guid.CreateVersion7(), FixedNowUtc, "{}",
                "existing-award-" + existingAwardCycle.PublishingCycleId.ToString("N")[..8], FixedNowUtc).Value!;

            await using (var seedDb = CreateMktDb(connStr))
            {
                seedDb.LoadPublishingCycles.AddRange(bidCycle, bookCycle, existingAwardCycle);
                seedDb.LoadPublishingSnapshots.AddRange(bidSnap, bookSnap, existingAwardSnap);
                await seedDb.SaveChangesAsync(ct);

                seedDb.LoadAwards.Add(existingAward);
                await seedDb.SaveChangesAsync(ct);
            }

            // Start inside grace window -> SubmitBid succeeds!
            var time = new StubTime(FixedNowUtc);
            var standing = new SecurityDepositStandingDto("YER", 5000m, false, FixedNowUtc.AddHours(1));
            var standingReader = new StubStandingReader((_, _) => standing);
            var govReader = new StubGovernanceReader();
            var escrow = new CountingEscrowGateway();
            var partnerActor = new MutableActor(partnerId, partnerId, HamoolaActorRoles.PartnerDispatcher);

            await using var adminDb = CreateAdminDb(connStr);
            await using var mktDb = CreateMktDb(connStr);
            var bidSvc = new BiddingService(
                mktDb, partnerActor, new PermissiveProviderEligibilityGate(new FailClosedNetworkMembershipReader()),
                govReader, new GeographyReferenceReader(adminDb), time, standingReader);

            var submitInGrace = await bidSvc.SubmitBidAsync(
                bidCycle.PublishingCycleId, new SubmitBidRequest(120000m), ct);
            Assert.True(submitInGrace.IsSuccess);
            var bid = submitInGrace.Value!;

            // Advance time to exact grace expiry boundary -> Submit & Revise & InstantBook & AcceptBid MUST FAIL!
            time.Current = FixedNowUtc.AddHours(1);

            var reviseBlocked = await bidSvc.ReviseBidAsync(
                bid.BidId, new ReviseBidRequest(bid.BidVersion, 115000m), ct);
            Assert.False(reviseBlocked.IsSuccess);
            Assert.Equal("Marketplace.Eligibility.SecurityDepositShortfall", reviseBlocked.Error!.Code);

            var ownerActor = new MutableActor(ownerId, ownerId, HamoolaActorRoles.ShipperOwner);
            var awardSvcAsOwner = new AwardingService(
                mktDb, ownerActor, escrow, new NoOpTransportGateway(),
                new PermissiveProviderEligibilityGate(new FailClosedNetworkMembershipReader()),
                new FailClosedNetworkMembershipReader(), time, standingReader, govReader);

            // AcceptBid MUST return neutral non-leaking error and MUST NOT mutate cycle/bid or call escrow!
            var acceptBlocked = await awardSvcAsOwner.AcceptBidAsync(
                bidCycle.PublishingCycleId, bid.BidId, new AcceptBidRequest(bidCycle.CycleVersion, bid.BidVersion, null), ct);
            Assert.False(acceptBlocked.IsSuccess);
            Assert.Equal("Marketplace.Awards.ProviderTemporarilyUnavailable", acceptBlocked.Error!.Code);
            Assert.Equal(0, escrow.HoldCalls);

            // InstantBook MUST fail before escrow hold!
            var awardSvcAsPartner = new AwardingService(
                mktDb, partnerActor, escrow, new NoOpTransportGateway(),
                new PermissiveProviderEligibilityGate(new FailClosedNetworkMembershipReader()),
                new FailClosedNetworkMembershipReader(), time, standingReader, govReader);

            var bookBlocked = await awardSvcAsPartner.InstantBookAsync(
                bookCycle.PublishingCycleId, new InstantBookRequest(bookCycle.CycleVersion, null, null, false, null), ct);
            Assert.False(bookBlocked.IsSuccess);
            Assert.Equal("Marketplace.Eligibility.SecurityDepositShortfall", bookBlocked.Error!.Code);
            Assert.Equal(0, escrow.HoldCalls);

            // WithdrawBid MUST still be ALLOWED despite expired shortfall!
            var withdrawAllowed = await bidSvc.WithdrawBidAsync(
                bid.BidId, new WithdrawBidRequest(bid.BidVersion, "Withdrawing during shortfall"), ct);
            Assert.True(withdrawAllowed.IsSuccess);
            Assert.Equal("Withdrawn", withdrawAllowed.Value!.BidStatus);

            // Existing funded award MUST remain ActiveEscrowFunded untouched!
            var persistedAward = await mktDb.LoadAwards.AsNoTracking()
                .SingleAsync(a => a.AwardId == existingAward.AwardId, ct);
            Assert.Equal("ActiveEscrowFunded", persistedAward.AwardStatus);
        }
        finally
        {
            await CleanupCyclesAsync(connStr, createdCycles, ct);
        }
    }

    [Fact]
    public async Task PostgreSql_MaxPendingBids_CountsPendingOnly_AllowsCapReductionAndReviseWithdraw_AndUnlimited()
    {
        var ct = TestContext.Current.CancellationToken;
        var connStr = ResolveConnectionString();
        var ownerId = Guid.CreateVersion7();
        var partnerId = Guid.CreateVersion7();
        var createdCycles = new List<Guid>();

        try
        {
            var (cargoId, regionId, cityId) = await LoadSeededCatalogRefsAsync(connStr, ct);
            var fixtures = Enumerable.Range(0, 4)
                .Select(_ => CreateOpenBiddingFixture(ownerId, FixedNowUtc, cargoId, regionId, cityId))
                .ToList();
            createdCycles.AddRange(fixtures.Select(f => f.Cycle.PublishingCycleId));

            await using (var seedDb = CreateMktDb(connStr))
            {
                seedDb.LoadPublishingCycles.AddRange(fixtures.Select(f => f.Cycle));
                seedDb.LoadPublishingSnapshots.AddRange(fixtures.Select(f => f.Snapshot));
                await seedDb.SaveChangesAsync(ct);
            }

            var gov = new StubGovernanceReader(partnerMode: MaxPendingBidsModes.CustomLimit, partnerOverride: 2);
            var standingReader = new StubStandingReader((_, c) => new SecurityDepositStandingDto(c, 0m, false));
            var partnerActor = new MutableActor(partnerId, partnerId, HamoolaActorRoles.PartnerDispatcher);

            await using var adminDb = CreateAdminDb(connStr);
            await using var mktDb = CreateMktDb(connStr);
            var bidSvc = new BiddingService(
                mktDb, partnerActor, new PermissiveProviderEligibilityGate(new FailClosedNetworkMembershipReader()),
                gov, new GeographyReferenceReader(adminDb), new StubTime(FixedNowUtc), standingReader);

            var b1 = (await bidSvc.SubmitBidAsync(fixtures[0].Cycle.PublishingCycleId, new SubmitBidRequest(100000m), ct)).Value!;
            var b2 = (await bidSvc.SubmitBidAsync(fixtures[1].Cycle.PublishingCycleId, new SubmitBidRequest(101000m), ct)).Value!;

            // 3rd bid rejected at cap=2
            var b3Blocked = await bidSvc.SubmitBidAsync(fixtures[2].Cycle.PublishingCycleId, new SubmitBidRequest(102000m), ct);
            Assert.False(b3Blocked.IsSuccess);
            Assert.Equal("Marketplace.Bids.MaxPendingBidsReached", b3Blocked.Error!.Code);

            // Admin lowers cap to 1: existing 2 Pending bids remain intact!
            gov.PartnerOverride = 1;
            var pendingAfterLower = await mktDb.Bids.AsNoTracking()
                .CountAsync(b => b.BidderAccountId == partnerId && b.BidStatus == "Pending", ct);
            Assert.Equal(2, pendingAfterLower);

            // Revise existing Pending bid MUST still succeed even when over lowered cap!
            var revised = await bidSvc.ReviseBidAsync(b1.BidId, new ReviseBidRequest(b1.BidVersion, 98000m), ct);
            Assert.True(revised.IsSuccess);

            // Withdraw one -> count drops to 1 (still at lowered cap=1, so new bid blocked)
            Assert.True((await bidSvc.WithdrawBidAsync(b2.BidId, new WithdrawBidRequest(b2.BidVersion), ct)).IsSuccess);
            var stillAtLoweredCap = await bidSvc.SubmitBidAsync(fixtures[2].Cycle.PublishingCycleId, new SubmitBidRequest(102000m), ct);
            Assert.False(stillAtLoweredCap.IsSuccess);
            Assert.Equal("Marketplace.Bids.MaxPendingBidsReached", stillAtLoweredCap.Error!.Code);

            // Withdraw the other -> Withdrawn bids do NOT count -> new bid succeeds!
            Assert.True((await bidSvc.WithdrawBidAsync(b1.BidId, new WithdrawBidRequest(revised.Value!.BidVersion), ct)).IsSuccess);
            var afterWithdraw = await bidSvc.SubmitBidAsync(fixtures[2].Cycle.PublishingCycleId, new SubmitBidRequest(102000m), ct);
            Assert.True(afterWithdraw.IsSuccess);

            // Explicit Unlimited mode allows bidding past cap=1
            gov.PartnerMode = MaxPendingBidsModes.Unlimited;
            gov.PartnerOverride = null;
            var unlimitedBid = await bidSvc.SubmitBidAsync(fixtures[3].Cycle.PublishingCycleId, new SubmitBidRequest(103000m), ct);
            Assert.True(unlimitedBid.IsSuccess);
        }
        finally
        {
            await CleanupCyclesAsync(connStr, createdCycles, ct);
        }
    }

    [Fact]
    public async Task PostgreSql_AdvisoryLock_PreventsConcurrentBidCapBypass_AndIsolatesProviders_AndRollsBackCleanly()
    {
        var ct = TestContext.Current.CancellationToken;
        var connStr = ResolveConnectionString();
        var ownerId = Guid.CreateVersion7();
        var partnerA = Guid.CreateVersion7();
        var partnerB = Guid.CreateVersion7();
        var createdCycles = new List<Guid>();

        try
        {
            // 10 distinct OpenBidding cycles for simultaneous cross-cycle contention
            var (cargoId, regionId, cityId) = await LoadSeededCatalogRefsAsync(connStr, ct);
            var fixtures = Enumerable.Range(0, 10)
                .Select(_ => CreateOpenBiddingFixture(ownerId, FixedNowUtc, cargoId, regionId, cityId))
                .ToList();
            createdCycles.AddRange(fixtures.Select(f => f.Cycle.PublishingCycleId));

            await using (var seedDb = CreateMktDb(connStr))
            {
                seedDb.LoadPublishingCycles.AddRange(fixtures.Select(f => f.Cycle));
                seedDb.LoadPublishingSnapshots.AddRange(fixtures.Select(f => f.Snapshot));
                await seedDb.SaveChangesAsync(ct);
            }

            var gov = new StubGovernanceReader(partnerMode: MaxPendingBidsModes.CustomLimit, partnerOverride: 2);
            var clearStanding = new StubStandingReader((_, c) => new SecurityDepositStandingDto(c, 0m, false));
            var gate = new PermissiveProviderEligibilityGate(new FailClosedNetworkMembershipReader());
            var time = new StubTime(FixedNowUtc);

            // Launch 10 concurrent SubmitBidAsync requests from Partner A across 10 different cycles,
            // plus 1 simultaneous request from independent Partner B.
            var partnerATasks = fixtures.Select((f, idx) => Task.Run(async () =>
            {
                await using var adminDb = CreateAdminDb(connStr);
                await using var db = CreateMktDb(connStr);
                var svc = new BiddingService(db, new MutableActor(partnerA, partnerA, HamoolaActorRoles.PartnerDispatcher), gate, gov, new GeographyReferenceReader(adminDb), time, clearStanding);
                return await svc.SubmitBidAsync(f.Cycle.PublishingCycleId, new SubmitBidRequest(100000m + idx), ct);
            }, ct)).ToList();

            var partnerBTask = Task.Run(async () =>
            {
                await using var adminDb = CreateAdminDb(connStr);
                await using var db = CreateMktDb(connStr);
                var svc = new BiddingService(db, new MutableActor(partnerB, partnerB, HamoolaActorRoles.PartnerDispatcher), gate, gov, new GeographyReferenceReader(adminDb), time, clearStanding);
                return await svc.SubmitBidAsync(fixtures[0].Cycle.PublishingCycleId, new SubmitBidRequest(99000m), ct);
            }, ct);

            var aResults = await Task.WhenAll(partnerATasks);
            var partnerBResult = await partnerBTask;
            Assert.Equal(2, aResults.Count(r => r.IsSuccess));
            Assert.Equal(8, aResults.Count(r => !r.IsSuccess && r.Error!.Code == "Marketplace.Bids.MaxPendingBidsReached"));
            Assert.True(partnerBResult.IsSuccess);

            await using var verifyDb = CreateMktDb(connStr);
            var finalPendingA = await verifyDb.Bids.AsNoTracking()
                .CountAsync(b => b.BidderAccountId == partnerA && b.BidStatus == "Pending", ct);
            Assert.Equal(2, finalPendingA);

            // Rollback safety test: Partner C fails inside lock (expired shortfall), inserts 0 rows,
            // and lock is immediately released so eligible retry succeeds.
            var partnerC = Guid.CreateVersion7();
            var expiredStanding = new StubStandingReader((_, c) => new SecurityDepositStandingDto(c, 1000m, false, FixedNowUtc.AddMinutes(-5)));
            await using (var failAdminDb = CreateAdminDb(connStr))
            await using (var failDb = CreateMktDb(connStr))
            {
                var failSvc = new BiddingService(failDb, new MutableActor(partnerC, partnerC, HamoolaActorRoles.PartnerDispatcher), gate, gov, new GeographyReferenceReader(failAdminDb), time, expiredStanding);
                var failRes = await failSvc.SubmitBidAsync(fixtures[0].Cycle.PublishingCycleId, new SubmitBidRequest(105000m), ct);
                Assert.False(failRes.IsSuccess);
                Assert.Equal("Marketplace.Eligibility.SecurityDepositShortfall", failRes.Error!.Code);
            }

            await using (var retryAdminDb = CreateAdminDb(connStr))
            await using (var retryDb = CreateMktDb(connStr))
            {
                var okSvc = new BiddingService(retryDb, new MutableActor(partnerC, partnerC, HamoolaActorRoles.PartnerDispatcher), gate, gov, new GeographyReferenceReader(retryAdminDb), time, clearStanding);
                var okRes = await okSvc.SubmitBidAsync(fixtures[0].Cycle.PublishingCycleId, new SubmitBidRequest(105000m), ct);
                Assert.True(okRes.IsSuccess);
            }
        }
        finally
        {
            await CleanupCyclesAsync(connStr, createdCycles, ct);
        }
    }

    private sealed class SequenceProviderEligibilityGate(
        Func<int, Result<ProviderBidEligibilityDto>> handler) : IProviderEligibilityGate
    {
        private int _calls;

        public Task<Result<ProviderBidEligibilityDto>> EnsureCanSubmitBidAsync(
            Guid actorUserId,
            Guid bidderAccountId,
            string bidderType,
            Guid? proposedVehicleId,
            string distributionScope,
            string currentDistributionPhase,
            Guid? networkOwnerAccountId,
            CancellationToken ct = default)
        {
            var idx = Interlocked.Increment(ref _calls);
            return Task.FromResult(handler(idx));
        }
    }

    private sealed class AntiSnipingGovernanceReader : IGovernancePolicyReader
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
                BiddingAntiSnipingThresholdMinutes: 15,
                BiddingAntiSnipingExtendMinutes: 10,
                BiddingAntiSnipingMaxExtensions: 3,
                MaxPendingBidsPerTransportPartner: 50);

            IReadOnlyList<GovernanceActorPolicyDto> actors =
            [
                new("TransportPartner", 0m, 0m, true, true, true, true, 100, null, true, true, true, true, MaxPendingBidsModes.InheritDefault),
                new("IndependentDriver", 0m, 0m, false, false, true, true, null, null, true, true, true, true, MaxPendingBidsModes.InheritDefault),
            ];

            return Task.FromResult(new GovernancePublishingContextDto(settings, [], [], [], actors));
        }
    }

    [Fact]
    public async Task PostgreSql_SubmitBid_Idempotency_EnforcesPayloadMatch_CrossCycle_Revision_Withdraw_Expiry_AndConcurrency()
    {
        var ct = TestContext.Current.CancellationToken;
        var connStr = ResolveConnectionString();
        var ownerId = Guid.CreateVersion7();
        var partnerId = Guid.CreateVersion7();

        var (cargoId, regionId, cityId) = await LoadSeededCatalogRefsAsync(connStr, ct);
        // Set deadline 5 minutes from now so anti-sniping (threshold=15m, extend=10m) fires ONCE on initial submit.
        var (cycle1, snap1) = CreateOpenBiddingFixture(ownerId, FixedNowUtc, cargoId, regionId, cityId);
        cycle1 = LoadPublishingCycle.CreateOpenMarket(
            cycle1.LoadId, ownerId, ownerId, 1, "OpenBidding", "AllProviders", "OpenMarketplaceOnly",
            FixedNowUtc.AddMinutes(5), null, null, FixedNowUtc);
        snap1 = LoadPublishingSnapshot.Create(
            cycle1.PublishingCycleId, cycle1.LoadId, "HML-IDEM-" + cycle1.LoadId.ToString("N")[..6], "ShipperLoad", "Spot",
            cargoId, null, 5000m, null, "Standard", null, null, null, null,
            null, null, null, false, null, "YER",
            regionId, cityId, null, null, 12.78m, 45.01m,
            regionId, cityId, null, null, 2,
            FixedNowUtc.AddDays(2), FixedNowUtc.AddDays(3), null, 300m, null, "{}", FixedNowUtc);

        var (cycle2, snap2) = CreateOpenBiddingFixture(ownerId, FixedNowUtc, cargoId, regionId, cityId);

        await using (var seedDb = CreateMktDb(connStr))
        {
            seedDb.LoadPublishingCycles.AddRange(cycle1, cycle2);
            seedDb.LoadPublishingSnapshots.AddRange(snap1, snap2);
            await seedDb.SaveChangesAsync(ct);
        }

        var time = new StubTime(FixedNowUtc);
        var standing = new SecurityDepositStandingDto("YER", 0m, false);
        var standingReader = new StubStandingReader((_, _) => standing);
        var gate = new PermissiveProviderEligibilityGate(new FailClosedNetworkMembershipReader());
        var gov = new AntiSnipingGovernanceReader();
        var partnerActor = new MutableActor(partnerId, partnerId, HamoolaActorRoles.PartnerDispatcher);

        var idemKey = "bid-idem-" + Guid.NewGuid().ToString("N")[..12];
        var originalReq = new SubmitBidRequest(
            OfferedAmount: 100_000m,
            ProposedVehicleSummary: "Flatbed 40ft",
            DriverNotes: "Available morning",
            IdempotencyKey: idemKey);

        // 1. Concurrent 5 identical requests -> all return same BidId, 1 row, anti-sniping extended ONCE.
        var concurrentTasks = Enumerable.Range(0, 5).Select(_ => Task.Run(async () =>
        {
            await using var aDb = CreateAdminDb(connStr);
            await using var mDb = CreateMktDb(connStr);
            var svc = new BiddingService(mDb, new MutableActor(partnerId, partnerId, HamoolaActorRoles.PartnerDispatcher), gate, gov, new GeographyReferenceReader(aDb), time, standingReader);
            return await svc.SubmitBidAsync(cycle1.PublishingCycleId, originalReq, ct);
        }, ct)).ToList();

        var concurrentResults = await Task.WhenAll(concurrentTasks);
        Assert.All(concurrentResults, r => Assert.True(r.IsSuccess, r.Error?.Code));
        var createdBidId = concurrentResults[0].Value!.BidId;
        Assert.All(concurrentResults, r => Assert.Equal(createdBidId, r.Value!.BidId));

        await using var adminDb = CreateAdminDb(connStr);
        await using var mktDb = CreateMktDb(connStr);
        var persistedCycle = await mktDb.LoadPublishingCycles.AsNoTracking()
            .SingleAsync(c => c.PublishingCycleId == cycle1.PublishingCycleId, ct);
        Assert.Equal(1, persistedCycle.BiddingExtensionCount);
        Assert.Equal(FixedNowUtc.AddMinutes(15), persistedCycle.BiddingDeadlineUtc);
        Assert.Equal(1, await mktDb.Bids.AsNoTracking().CountAsync(b => b.BidderAccountId == partnerId && b.IdempotencyKey == idemKey, ct));

        var bidSvc = new BiddingService(mktDb, partnerActor, gate, gov, new GeographyReferenceReader(adminDb), time, standingReader);

        // 2. Payload mismatch checks (amount, cross-cycle, summary, notes, disclosure)
        var diffAmount = await bidSvc.SubmitBidAsync(cycle1.PublishingCycleId, originalReq with { OfferedAmount = 99_000m }, ct);
        Assert.False(diffAmount.IsSuccess);
        Assert.Equal("Marketplace.Bids.IdempotencyKeyPayloadMismatch", diffAmount.Error!.Code);
        Assert.Equal(ErrorKind.Conflict, diffAmount.Error.Kind);

        var diffCycle = await bidSvc.SubmitBidAsync(cycle2.PublishingCycleId, originalReq, ct);
        Assert.False(diffCycle.IsSuccess);
        Assert.Equal("Marketplace.Bids.IdempotencyKeyPayloadMismatch", diffCycle.Error!.Code);

        var diffSummary = await bidSvc.SubmitBidAsync(cycle1.PublishingCycleId, originalReq with { ProposedVehicleSummary = "Tipper" }, ct);
        Assert.False(diffSummary.IsSuccess);
        Assert.Equal("Marketplace.Bids.IdempotencyKeyPayloadMismatch", diffSummary.Error!.Code);

        var diffNotes = await bidSvc.SubmitBidAsync(cycle1.PublishingCycleId, originalReq with { DriverNotes = "Afternoon" }, ct);
        Assert.False(diffNotes.IsSuccess);
        Assert.Equal("Marketplace.Bids.IdempotencyKeyPayloadMismatch", diffNotes.Error!.Code);

        var diffDisclosure = await bidSvc.SubmitBidAsync(cycle1.PublishingCycleId, originalReq with { DisclosureAcknowledged = true, DisclosureSnapshotHash = "abc123" }, ct);
        Assert.False(diffDisclosure.IsSuccess);
        Assert.Equal("Marketplace.Bids.IdempotencyKeyPayloadMismatch", diffDisclosure.Error!.Code);

        // 3. Revise bid -> retry with ORIGINAL payload still succeeds; retry with REVISED amount fails!
        var reviseRes = await bidSvc.ReviseBidAsync(createdBidId, new ReviseBidRequest(1, 95_000m, null, null, null, "Flatbed 40ft", "Available morning", "Discount"), ct);
        Assert.True(reviseRes.IsSuccess, reviseRes.Error?.Code);

        var replayAfterRevise = await bidSvc.SubmitBidAsync(cycle1.PublishingCycleId, originalReq, ct);
        Assert.True(replayAfterRevise.IsSuccess, replayAfterRevise.Error?.Code);
        Assert.Equal(createdBidId, replayAfterRevise.Value!.BidId);
        Assert.Equal(95_000m, replayAfterRevise.Value.OfferedAmount);
        Assert.Single(replayAfterRevise.Value.Revisions);

        var replayWithRevisedAmount = await bidSvc.SubmitBidAsync(cycle1.PublishingCycleId, originalReq with { OfferedAmount = 95_000m }, ct);
        Assert.False(replayWithRevisedAmount.IsSuccess);
        Assert.Equal("Marketplace.Bids.IdempotencyKeyPayloadMismatch", replayWithRevisedAmount.Error!.Code);

        // 4. Withdraw bid -> retry with ORIGINAL payload still returns the withdrawn bid!
        var withdrawRes = await bidSvc.WithdrawBidAsync(createdBidId, new WithdrawBidRequest(reviseRes.Value!.BidVersion, "Changed mind"), ct);
        Assert.True(withdrawRes.IsSuccess, withdrawRes.Error?.Code);

        var replayAfterWithdraw = await bidSvc.SubmitBidAsync(cycle1.PublishingCycleId, originalReq, ct);
        Assert.True(replayAfterWithdraw.IsSuccess, replayAfterWithdraw.Error?.Code);
        Assert.Equal("Withdrawn", replayAfterWithdraw.Value!.BidStatus);

        // 5. After cycle expiry AND deposit shortfall expiry -> idempotent replay of ORIGINAL request STILL succeeds!
        time.Current = FixedNowUtc.AddHours(2);
        standing = new SecurityDepositStandingDto("YER", 5_000m, false, FixedNowUtc.AddMinutes(-5));
        var replayAfterExpiry = await bidSvc.SubmitBidAsync(cycle1.PublishingCycleId, originalReq, ct);
        Assert.True(replayAfterExpiry.IsSuccess, replayAfterExpiry.Error?.Code);
        Assert.Equal(createdBidId, replayAfterExpiry.Value!.BidId);
    }

    [Fact]
    public async Task PostgreSql_SubmitBid_RevalidatesInsideLock_MultiEmployee_CycleSuspend_EligibilityAndNetwork()
    {
        var ct = TestContext.Current.CancellationToken;
        var connStr = ResolveConnectionString();
        var ownerId = Guid.CreateVersion7();
        var partnerAccountId = Guid.CreateVersion7();
        var emp1UserId = Guid.CreateVersion7();
        var emp2UserId = Guid.CreateVersion7();

        var (cargoId, regionId, cityId) = await LoadSeededCatalogRefsAsync(connStr, ct);
        var (c1, s1) = CreateOpenBiddingFixture(ownerId, FixedNowUtc, cargoId, regionId, cityId);
        var (c2, s2) = CreateOpenBiddingFixture(ownerId, FixedNowUtc, cargoId, regionId, cityId);
        var (cSuspend, sSuspend) = CreateOpenBiddingFixture(ownerId, FixedNowUtc, cargoId, regionId, cityId);
        var (cElig, sElig) = CreateOpenBiddingFixture(ownerId, FixedNowUtc, cargoId, regionId, cityId);

        var cNet = LoadPublishingCycle.CreateOpenMarket(
            Guid.CreateVersion7(), ownerId, ownerId, 1, "OpenBidding", "AllProviders",
            "NetworkThenMarketplace", FixedNowUtc.AddDays(1), null, null, FixedNowUtc,
            defaultNetworkPhaseMinutes: 60);
        var sNet = LoadPublishingSnapshot.Create(
            cNet.PublishingCycleId, cNet.LoadId, "HML-NET-" + cNet.LoadId.ToString("N")[..6], "ShipperLoad", "Spot",
            cargoId, null, 5000m, null, "Standard", null, null, null, null,
            null, null, null, false, null, "YER",
            regionId, cityId, null, null, 12.78m, 45.01m,
            regionId, cityId, null, null, 2,
            FixedNowUtc.AddDays(2), FixedNowUtc.AddDays(3), null, 300m, null, "{}", FixedNowUtc);

        await using (var seedDb = CreateMktDb(connStr))
        {
            seedDb.LoadPublishingCycles.AddRange(c1, c2, cSuspend, cElig, cNet);
            seedDb.LoadPublishingSnapshots.AddRange(s1, s2, sSuspend, sElig, sNet);
            await seedDb.SaveChangesAsync(ct);
        }

        var govCap1 = new StubGovernanceReader(partnerMode: MaxPendingBidsModes.CustomLimit, partnerOverride: 1);
        var clearStanding = new StubStandingReader((_, c) => new SecurityDepositStandingDto(c, 0m, false));
        var permissiveGate = new PermissiveProviderEligibilityGate(new FailClosedNetworkMembershipReader());
        var time = new StubTime(FixedNowUtc);

        // 1. Two distinct employees of the same TransportPartner race against cap = 1 -> strictly 1 wins, 1 blocked.
        var t1 = Task.Run(async () =>
        {
            await using var aDb = CreateAdminDb(connStr);
            await using var mDb = CreateMktDb(connStr);
            var svc = new BiddingService(mDb, new MutableActor(emp1UserId, partnerAccountId, HamoolaActorRoles.PartnerDispatcher), permissiveGate, govCap1, new GeographyReferenceReader(aDb), time, clearStanding);
            return await svc.SubmitBidAsync(c1.PublishingCycleId, new SubmitBidRequest(100_000m), ct);
        }, ct);
        var t2 = Task.Run(async () =>
        {
            await using var aDb = CreateAdminDb(connStr);
            await using var mDb = CreateMktDb(connStr);
            var svc = new BiddingService(mDb, new MutableActor(emp2UserId, partnerAccountId, HamoolaActorRoles.PartnerDispatcher), permissiveGate, govCap1, new GeographyReferenceReader(aDb), time, clearStanding);
            return await svc.SubmitBidAsync(c2.PublishingCycleId, new SubmitBidRequest(101_000m), ct);
        }, ct);

        var empResults = await Task.WhenAll(t1, t2);
        Assert.Equal(1, empResults.Count(r => r.IsSuccess));
        Assert.Equal(1, empResults.Count(r => !r.IsSuccess && r.Error!.Code == "Marketplace.Bids.MaxPendingBidsReached"));

        var govOpen = new StubGovernanceReader(partnerMode: MaxPendingBidsModes.CustomLimit, partnerOverride: 10);

        // 2. Cycle gets Suspended while request waits for advisory lock -> rejected cleanly inside lock!
        var lockKey = $"marketplace:bid-cap:{partnerAccountId:N}";
        await using (var blockerConn = new NpgsqlConnection(connStr))
        {
            await blockerConn.OpenAsync(ct);
            await using var blockerTx = await blockerConn.BeginTransactionAsync(ct);
            await using (var lockCmd = new NpgsqlCommand("SELECT pg_advisory_xact_lock(hashtextextended(@k, 0));", blockerConn, blockerTx))
            {
                lockCmd.Parameters.AddWithValue("k", lockKey);
                await lockCmd.ExecuteNonQueryAsync(ct);
            }

            var waitingTask = Task.Run(async () =>
            {
                await using var aDb = CreateAdminDb(connStr);
                await using var mDb = CreateMktDb(connStr);
                var svc = new BiddingService(mDb, new MutableActor(emp1UserId, partnerAccountId, HamoolaActorRoles.PartnerDispatcher), permissiveGate, govOpen, new GeographyReferenceReader(aDb), time, clearStanding);
                return await svc.SubmitBidAsync(cSuspend.PublishingCycleId, new SubmitBidRequest(105_000m), ct);
            }, ct);

            // Give waiting task time to pass pre-check and block on advisory lock, then suspend cycle & commit.
            await Task.Delay(250, ct);
            await using (var mutDb = CreateMktDb(connStr))
            {
                await mutDb.Database.ExecuteSqlAsync(
                    $"UPDATE marketplace.load_publishing_cycles SET cycle_status = 'Suspended', suspended_at_utc = now(), suspension_reason_code = 'AdminHold' WHERE publishing_cycle_id = {cSuspend.PublishingCycleId};",
                    ct);
            }

            await blockerTx.CommitAsync(ct);
            var suspendedRes = await waitingTask;
            Assert.False(suspendedRes.IsSuccess);
            Assert.Equal("Marketplace.Bids.CycleSuspended", suspendedRes.Error!.Code);
        }

        // 3. Eligibility revoked between pre-check and locked check -> rejected cleanly inside lock!
        var revokingGate = new SequenceProviderEligibilityGate(call =>
            call == 1
                ? Result<ProviderBidEligibilityDto>.Success(new ProviderBidEligibilityDto(false))
                : Result<ProviderBidEligibilityDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden)));

        await using (var aDb = CreateAdminDb(connStr))
        await using (var mDb = CreateMktDb(connStr))
        {
            var svc = new BiddingService(mDb, new MutableActor(emp1UserId, partnerAccountId, HamoolaActorRoles.PartnerDispatcher), revokingGate, govOpen, new GeographyReferenceReader(aDb), time, clearStanding);
            var revokedRes = await svc.SubmitBidAsync(cElig.PublishingCycleId, new SubmitBidRequest(106_000m), ct);
            Assert.False(revokedRes.IsSuccess);
            Assert.Equal("Common.Auth.Forbidden", revokedRes.Error!.Code);
        }

        // 4. Private network membership revoked between pre-check and locked check -> rejected cleanly inside lock!
        var revokingNetGate = new SequenceProviderEligibilityGate(call =>
            Result<ProviderBidEligibilityDto>.Success(new ProviderBidEligibilityDto(IsNetworkMemberAtSubmission: call == 1)));

        await using (var aDb = CreateAdminDb(connStr))
        await using (var mDb = CreateMktDb(connStr))
        {
            var svc = new BiddingService(mDb, new MutableActor(emp1UserId, partnerAccountId, HamoolaActorRoles.PartnerDispatcher), revokingNetGate, govOpen, new GeographyReferenceReader(aDb), time, clearStanding);
            var netRes = await svc.SubmitBidAsync(cNet.PublishingCycleId, new SubmitBidRequest(107_000m), ct);
            Assert.False(netRes.IsSuccess);
            Assert.Equal("Marketplace.Bids.PrivateNetworkMembersOnly", netRes.Error!.Code);
        }

        await using var checkDb = CreateMktDb(connStr);
        Assert.Equal(0, await checkDb.Bids.AsNoTracking().CountAsync(b => b.PublishingCycleId == cSuspend.PublishingCycleId, ct));
        Assert.Equal(0, await checkDb.Bids.AsNoTracking().CountAsync(b => b.PublishingCycleId == cElig.PublishingCycleId, ct));
        Assert.Equal(0, await checkDb.Bids.AsNoTracking().CountAsync(b => b.PublishingCycleId == cNet.PublishingCycleId, ct));
    }

    [Fact]
    public async Task PostgreSql_Migration17_Matrix_CoversAllLegacyUpgradeAndRerunScenarios()
    {
        var ct = TestContext.Current.CancellationToken;
        var connStr = ResolveConnectionString();
        var sqlPath = Path.GetFullPath(Path.Combine(
            AppContext.BaseDirectory, "..", "..", "..", "..", "..", "database", "sql", "17-migrate-administration-p0-1b-policies.sql"));
        Assert.True(File.Exists(sqlPath), $"Migration 17 SQL file not found at {sqlPath}");
        var migrationSql = await File.ReadAllTextAsync(sqlPath, ct);

        static async Task RunTxScenarioAsync(
            string connStr,
            string migrationSql,
            string setupSql,
            Func<NpgsqlConnection, NpgsqlTransaction, Task> verifyAsync,
            CancellationToken ct)
        {
            await using var conn = new NpgsqlConnection(connStr);
            await conn.OpenAsync(ct);
            await using var tx = await conn.BeginTransactionAsync(ct);
            try
            {
                await using (var resetCmd = new NpgsqlCommand("""
                    ALTER TABLE administration.actor_operation_policies DROP CONSTRAINT IF EXISTS chk_aop_max_pending_bids_coupling;
                    ALTER TABLE administration.actor_operation_policies DROP CONSTRAINT IF EXISTS chk_aop_max_pending_bids_mode;
                    ALTER TABLE administration.actor_operation_policies DROP COLUMN IF EXISTS max_pending_bids_mode;
                    """, conn, tx))
                {
                    await resetCmd.ExecuteNonQueryAsync(ct);
                }

                await using (var setupCmd = new NpgsqlCommand(setupSql, conn, tx))
                {
                    await setupCmd.ExecuteNonQueryAsync(ct);
                }

                await using (var migCmd = new NpgsqlCommand(migrationSql, conn, tx))
                {
                    await migCmd.ExecuteNonQueryAsync(ct);
                }

                await verifyAsync(conn, tx);
            }
            finally
            {
                await tx.RollbackAsync(ct);
            }
        }

        static async Task<(string Mode, int? Override)> ReadPolicyAsync(
            NpgsqlConnection conn, NpgsqlTransaction tx, string role, CancellationToken ct)
        {
            await using var cmd = new NpgsqlCommand(
                "SELECT max_pending_bids_mode, max_pending_bids_override FROM administration.actor_operation_policies WHERE actor_role_code = @r;",
                conn, tx);
            cmd.Parameters.AddWithValue("r", role);
            await using var reader = await cmd.ExecuteReaderAsync(ct);
            Assert.True(await reader.ReadAsync(ct));
            return (reader.GetString(0), reader.IsDBNull(1) ? null : reader.GetInt32(1));
        }

        // Case 1: Untouched baseline seed (5 == default 5, NULL admin, created == updated, no audit) -> InheritDefault / NULL
        await RunTxScenarioAsync(connStr, migrationSql, """
            UPDATE administration.system_settings SET max_pending_bids_per_independent_driver = 5 WHERE is_current = true;
            UPDATE administration.actor_operation_policies
            SET max_pending_bids_override = 5, updated_by_admin_user_id = NULL, updated_at_utc = created_at_utc
            WHERE actor_role_code = 'IndependentDriver';
            """, async (c, tx) =>
        {
            var (mode, ov) = await ReadPolicyAsync(c, tx, "IndependentDriver", ct);
            Assert.Equal("InheritDefault", mode);
            Assert.Null(ov);
        }, ct);

        // Case 2: Seeded value 5 when global default was already changed to 8 -> MUST stay CustomLimit / 5!
        await RunTxScenarioAsync(connStr, migrationSql, """
            UPDATE administration.system_settings SET max_pending_bids_per_independent_driver = 8 WHERE is_current = true;
            UPDATE administration.actor_operation_policies
            SET max_pending_bids_override = 5, updated_by_admin_user_id = NULL, updated_at_utc = created_at_utc
            WHERE actor_role_code = 'IndependentDriver';
            """, async (c, tx) =>
        {
            var (mode, ov) = await ReadPolicyAsync(c, tx, "IndependentDriver", ct);
            Assert.Equal("CustomLimit", mode);
            Assert.Equal(5, ov);
        }, ct);

        // Case 3: Admin customized IndependentDriver to 5 (equal to global 5) -> MUST stay CustomLimit / 5!
        await RunTxScenarioAsync(connStr, migrationSql, """
            UPDATE administration.system_settings SET max_pending_bids_per_independent_driver = 5 WHERE is_current = true;
            UPDATE administration.actor_operation_policies
            SET max_pending_bids_override = 5, updated_by_admin_user_id = '11111111-1111-1111-1111-111111111111', updated_at_utc = created_at_utc + interval '1 hour'
            WHERE actor_role_code = 'IndependentDriver';
            """, async (c, tx) =>
        {
            var (mode, ov) = await ReadPolicyAsync(c, tx, "IndependentDriver", ct);
            Assert.Equal("CustomLimit", mode);
            Assert.Equal(5, ov);
        }, ct);

        // Case 4: Admin customized IndependentDriver to 12 (different from global 5) -> CustomLimit / 12
        await RunTxScenarioAsync(connStr, migrationSql, """
            UPDATE administration.system_settings SET max_pending_bids_per_independent_driver = 5 WHERE is_current = true;
            UPDATE administration.actor_operation_policies
            SET max_pending_bids_override = 12, updated_by_admin_user_id = NULL, updated_at_utc = created_at_utc
            WHERE actor_role_code = 'IndependentDriver';
            """, async (c, tx) =>
        {
            var (mode, ov) = await ReadPolicyAsync(c, tx, "IndependentDriver", ct);
            Assert.Equal("CustomLimit", mode);
            Assert.Equal(12, ov);
        }, ct);

        // Case 5: Ambiguous IndependentDriver=5 with updated_by_admin_user_id IS NULL BUT updated_at_utc != created_at_utc -> CustomLimit / 5
        await RunTxScenarioAsync(connStr, migrationSql, """
            UPDATE administration.system_settings SET max_pending_bids_per_independent_driver = 5 WHERE is_current = true;
            UPDATE administration.actor_operation_policies
            SET max_pending_bids_override = 5, updated_by_admin_user_id = NULL, updated_at_utc = created_at_utc + interval '2 days'
            WHERE actor_role_code = 'IndependentDriver';
            """, async (c, tx) =>
        {
            var (mode, ov) = await ReadPolicyAsync(c, tx, "IndependentDriver", ct);
            Assert.Equal("CustomLimit", mode);
            Assert.Equal(5, ov);
        }, ct);

        // Case 6: Re-running Migration 17 on an already-migrated DB (with Unlimited + ambiguous CustomLimit=5/NULL admin) MUST NOT overwrite either!
        await using (var conn = new NpgsqlConnection(connStr))
        {
            await conn.OpenAsync(ct);
            await using var tx = await conn.BeginTransactionAsync(ct);
            try
            {
                await using (var setupCmd = new NpgsqlCommand("""
                    UPDATE administration.actor_operation_policies
                    SET max_pending_bids_mode = 'Unlimited', max_pending_bids_override = NULL
                    WHERE actor_role_code = 'TransportPartner';
                    UPDATE administration.actor_operation_policies
                    SET max_pending_bids_mode = 'CustomLimit', max_pending_bids_override = 5, updated_by_admin_user_id = NULL
                    WHERE actor_role_code = 'IndependentDriver';
                    """, conn, tx))
                {
                    await setupCmd.ExecuteNonQueryAsync(ct);
                }

                await using (var rerunCmd = new NpgsqlCommand(migrationSql, conn, tx))
                {
                    await rerunCmd.ExecuteNonQueryAsync(ct);
                }

                var (pMode, pOv) = await ReadPolicyAsync(conn, tx, "TransportPartner", ct);
                Assert.Equal("Unlimited", pMode);
                Assert.Null(pOv);

                var (dMode, dOv) = await ReadPolicyAsync(conn, tx, "IndependentDriver", ct);
                Assert.Equal("CustomLimit", dMode);
                Assert.Equal(5, dOv);
            }
            finally
            {
                await tx.RollbackAsync(ct);
            }
        }

        // Case 7: Legacy value < 1 raises P0001 EXCEPTION cleanly!
        await using (var conn = new NpgsqlConnection(connStr))
        {
            await conn.OpenAsync(ct);
            await using var tx = await conn.BeginTransactionAsync(ct);
            try
            {
                await using (var setupCmd = new NpgsqlCommand("""
                    ALTER TABLE administration.actor_operation_policies DROP CONSTRAINT IF EXISTS chk_aop_max_pending_bids_coupling;
                    ALTER TABLE administration.actor_operation_policies DROP CONSTRAINT IF EXISTS chk_aop_max_pending_bids_mode;
                    ALTER TABLE administration.actor_operation_policies DROP CONSTRAINT IF EXISTS chk_aop_overrides_positive;
                    ALTER TABLE administration.actor_operation_policies DROP COLUMN IF EXISTS max_pending_bids_mode;
                    UPDATE administration.actor_operation_policies
                    SET max_pending_bids_override = 0
                    WHERE actor_role_code = 'TransportPartner';
                    """, conn, tx))
                {
                    await setupCmd.ExecuteNonQueryAsync(ct);
                }

                var ex = await Assert.ThrowsAsync<PostgresException>(async () =>
                {
                    await using var migCmd = new NpgsqlCommand(migrationSql, conn, tx);
                    await migCmd.ExecuteNonQueryAsync(ct);
                });
                Assert.Equal("P0001", ex.SqlState);
                Assert.Contains("max_pending_bids_override < 1", ex.MessageText);
            }
            finally
            {
                await tx.RollbackAsync(ct);
            }
        }
    }
}
