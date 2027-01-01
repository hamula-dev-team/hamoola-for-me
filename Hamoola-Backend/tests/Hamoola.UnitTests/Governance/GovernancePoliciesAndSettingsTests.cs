using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Governance;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Governance;

public sealed class GovernancePoliciesAndSettingsTests
{
    private static readonly string ConnStr =
        Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
        ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 19, 6, 30, 0, TimeSpan.Zero);

    private sealed class StubActorContext(string role, string? accountType = null) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => Guid.Parse("11111111-1111-1111-1111-111111111111");
        public Guid? AccountId => Guid.Parse("22222222-2222-2222-2222-222222222222");
        public string ActorRole => role;
        public string? AccountType => accountType;
        public bool IsInAnyRole(params string[] allowedRoles)
            => allowedRoles.Contains(role, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class StubTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }

    private static AdministrationDbContext CreateAdminDb()
    {
        var opts = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(ConnStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        return new AdministrationDbContext(opts);
    }

    private static MarketplaceDbContext CreateMarketplaceDb()
    {
        var opts = new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(ConnStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        return new MarketplaceDbContext(opts);
    }

    [Fact]
    public void GovernanceAccessGuard_AllowsOnlySuperAdmin()
    {
        Assert.Null(new GovernanceAccessGuard(new StubActorContext(HamoolaActorRoles.SuperAdmin)).EnsureSuperAdmin());

        var adminErr = new GovernanceAccessGuard(new StubActorContext(HamoolaActorRoles.Admin)).EnsureSuperAdmin();
        Assert.NotNull(adminErr);
        Assert.Equal(ErrorKind.Forbidden, adminErr!.Kind);

        var finErr = new GovernanceAccessGuard(new StubActorContext(HamoolaActorRoles.FinanceAdmin)).EnsureSuperAdmin();
        Assert.NotNull(finErr);
        Assert.Equal(ErrorKind.Forbidden, finErr!.Kind);
    }

    [Fact]
    public async Task GovernancePolicies_EnforcesSystemLocks_ForDistributionAndActorBoundaries()
    {
        await using var db = CreateAdminDb();
        var actor = new StubActorContext(HamoolaActorRoles.SuperAdmin);
        var svc = new GovernancePoliciesService(
            db,
            actor,
            new GovernanceAccessGuard(actor),
            new CatalogMutationSupport(db, actor),
            new StubTimeProvider(FixedNowUtc));

        var distAttempt = await svc.UpdateMatrixAsync(
            "distribution",
            "PrivateNetworkOnly",
            new UpdateMatrixPolicyRequest(
                "شبكتي الخاصة فقط",
                "Private Network Only",
                null,
                null,
                AllowedForIndividualShipper: true,
                IsDefaultForIndividualShipper: false,
                AllowedForCommercialShipper: false,
                IsDefaultForCommercialShipper: false,
                AllowedForOutboundPartner: true,
                IsDefaultForOutboundPartner: false,
                SortOrder: 2,
                IsActive: true),
            CancellationToken.None);

        Assert.False(distAttempt.IsSuccess);
        Assert.Equal("Administration.Governance.PrivateNetworkPartnersOnly", distAttempt.Error!.Code);

        var driverAttempt = await svc.UpdateActorAsync(
            "IndependentDriver",
            new UpdateActorPolicyRequest(
                "سائق مستقل",
                "Independent Driver",
                0m,
                0m,
                CanCreateAndPublishLoads: true,
                CanUsePrivateNetwork: false,
                CanPlaceBids: true,
                CanInstantBook: true,
                CanRequestReversal: true,
                CanTopupWallet: true,
                CanWithdrawPayout: true,
                MaxPublishedLoadsOverride: null,
                MaxPendingBidsOverride: 5,
                IsActive: true),
            CancellationToken.None);

        Assert.False(driverAttempt.IsSuccess);
        Assert.Equal("Administration.Governance.DriverCapabilityLocked", driverAttempt.Error!.Code);
    }

    [Fact]
    public async Task PostgreSql_GovernanceSeed_AndPublicSync_ReturnExpectedBaselineAndCamelCaseAudit()
    {
        await using var db = CreateAdminDb();
        var actor = new StubActorContext(HamoolaActorRoles.SuperAdmin);
        var settingsSvc = new SystemSettingsService(
            db,
            actor,
            new GovernanceAccessGuard(actor),
            new CatalogMutationSupport(db, actor),
            new StubTimeProvider(FixedNowUtc));

        var currentRes = await settingsSvc.GetCurrentAsync(CancellationToken.None);
        Assert.True(currentRes.IsSuccess);
        Assert.True(currentRes.Value!.SettingsVersion >= 2);
        Assert.True(currentRes.Value.RequirePreHoldOnInstantBookPublish);

        var auditRes = await settingsSvc.ListAuditLogAsync(CancellationToken.None);
        Assert.True(auditRes.IsSuccess);
        Assert.True(auditRes.Value!.Count >= 2);
        var baselineEntry = Assert.Single(auditRes.Value, e => e.SettingsVersion == 1);
        Assert.True(
            baselineEntry.NewSnapshotJson.TryGetProperty("minPickupLeadMinutes", out _)
            || baselineEntry.NewSnapshotJson.TryGetProperty("min_pickup_lead_minutes", out _));
        Assert.True(
            baselineEntry.NewSnapshotJson.TryGetProperty("sagaMaxAutoRetries", out _)
            || baselineEntry.NewSnapshotJson.TryGetProperty("saga_max_auto_retries", out _));
        var task2cEntry = Assert.Single(auditRes.Value, e => e.SettingsVersion == 2);
        Assert.Contains("requirePreHoldOnInstantBookPublish", task2cEntry.ChangedFields);
        Assert.True(task2cEntry.NewSnapshotJson.GetProperty("requirePreHoldOnInstantBookPublish").GetBoolean());

        var syncSvc = new PublicGovernanceSyncService(db);
        var syncRes = await syncSvc.GetSyncAsync(CancellationToken.None);
        Assert.True(syncRes.IsSuccess);
        Assert.Equal(3, syncRes.Value!.AudiencePolicies.Count);
        Assert.All(syncRes.Value.AudiencePolicies, a => Assert.True(a.AllowedForIndividualShipper));
        Assert.Equal(3, syncRes.Value.DistributionPolicies.Count);
        Assert.Equal(2, syncRes.Value.PricingModePolicies.Count);

        var reader = new GovernancePolicyReader(db);
        var ctx = await reader.GetPublishingContextAsync(CancellationToken.None);
        Assert.Equal(currentRes.Value.SettingsVersion, ctx.SystemSettings.SettingsVersion);
        Assert.Contains(ctx.ActorPolicies, a => a.ActorRoleCode == "IndividualShipper");
        Assert.Contains(ctx.ActorPolicies, a => a.ActorRoleCode == "CommercialShipper");
    }

    [Fact]
    public async Task SystemSettingsService_RejectsUnchangedAndInvalidSettings()
    {
        await using var db = CreateAdminDb();
        var actor = new StubActorContext(HamoolaActorRoles.SuperAdmin);
        var svc = new SystemSettingsService(
            db,
            actor,
            new GovernanceAccessGuard(actor),
            new CatalogMutationSupport(db, actor),
            new StubTimeProvider(FixedNowUtc.AddMinutes(5)));

        var shortReason = await svc.PublishNewVersionAsync(
            BuildSettingsFromSnapshot((await svc.GetCurrentAsync(CancellationToken.None)).Value!, "ok"),
            CancellationToken.None);
        Assert.False(shortReason.IsSuccess);
        Assert.Equal("Administration.Governance.AuditReasonRequired", shortReason.Error!.Code);

        var current = (await svc.GetCurrentAsync(CancellationToken.None)).Value!;
        var badRange = await svc.PublishNewVersionAsync(
            BuildSettingsFromSnapshot(current, "Invalid network bounds") with { MaxNetworkPhaseMinutes = 5, MinNetworkPhaseMinutes = 60 },
            CancellationToken.None);
        Assert.False(badRange.IsSuccess);
        Assert.Equal("Administration.Governance.InvalidSettingsRange", badRange.Error!.Code);

        var noChange = await svc.PublishNewVersionAsync(
            BuildSettingsFromSnapshot(current, "No actual diff check"),
            CancellationToken.None);
        Assert.False(noChange.IsSuccess);
        Assert.Equal("Administration.Governance.NoSettingsChanged", noChange.Error!.Code);
    }

    [Fact]
    public async Task MarketplacePublishingCoordinator_HonorsPreHoldFlag_AndDomainCapturesSettingsSnapshot()
    {
        await using var mktDb = CreateMarketplaceDb();
        var coordinator = new MarketplacePublishingCoordinator(mktDb, new StubTimeProvider(FixedNowUtc));

        var originStop = new PublishedStopSnapshot(
            "Pickup", 1, Guid.Empty, "اليمن", "Yemen", Guid.CreateVersion7(), "عدن", "Aden",
            null, null, null, Guid.CreateVersion7(), "عدن", "Aden", null, null, null, null,
            null, null, null, null, null, 12.78m, 45.01m, null, null);
        var destStop = new PublishedStopSnapshot(
            "Dropoff", 2, Guid.Empty, "اليمن", "Yemen", Guid.CreateVersion7(), "صنعاء", "Sana'a",
            null, null, null, Guid.CreateVersion7(), "صنعاء", "Sana'a", null, null, null, null,
            null, null, null, null, null, 15.36m, 44.19m, null, null);

        var blockedCmd = new PublishLoadCycleCommand(
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            "HML-26-000900", "ShipperLoad", "Spot", Guid.CreateVersion7(), null, 5000m, null,
            "Standard", Guid.CreateVersion7(), null, Guid.CreateVersion7(), null, null, null, null, false,
            "FixedPriceInstantBook", 150000m, "YER", "AllProviders", "OpenMarketplaceOnly",
            null, FixedNowUtc.AddHours(2), FixedNowUtc.AddHours(6), null, 350m, null, 2,
            originStop, destStop, [originStop, destStop], null,
            SettingsVersionSnapshot: 3, OwnerCommissionRateSnapshot: 0.025m, ProviderCommissionRateSnapshot: 0.015m,
            DefaultNetworkPhaseMinutes: 90, RequirePreHoldOnInstantBookPublish: true);

        var blocked = await coordinator.PublishCycleAsync(blockedCmd, CancellationToken.None);
        Assert.False(blocked.IsSuccess);
        Assert.Equal("Marketplace.Publishing.PreHoldRequired", blocked.Error!.Code);

        var cycle = LoadPublishingCycle.CreateOpenMarket(
            loadId: blockedCmd.LoadId,
            ownerAccountId: blockedCmd.OwnerAccountId,
            publishedByActorUserId: blockedCmd.PublishedByActorUserId,
            cycleNumber: 1,
            pricingMode: "FixedPriceInstantBook",
            audience: "AllProviders",
            distributionScope: "OpenMarketplaceOnly",
            biddingDeadlineUtc: null,
            preHoldOperationId: null,
            idempotencyKey: null,
            nowUtc: FixedNowUtc,
            settingsVersionSnapshot: 3,
            ownerCommissionRateSnapshot: 0.025m,
            providerCommissionRateSnapshot: 0.015m,
            defaultNetworkPhaseMinutes: 90);

        Assert.Equal(3, cycle.SettingsVersionSnapshot);
        Assert.Equal(0.0250m, cycle.OwnerCommissionRateSnapshot);
        Assert.Equal(0.0150m, cycle.ProviderCommissionRateSnapshot);
        Assert.Equal("FixedPriceInstantBook", cycle.PricingMode);
    }

    [Fact]
    public void GovernancePolicyEnforcement_ResolvesIndividualVsCommercial_AndGatesMultistop()
    {
        var indActor = new StubActorContext(HamoolaActorRoles.ShipperOwner, "Individual");
        var comActor = new StubActorContext(HamoolaActorRoles.ShipperOwner, "Commercial");
        Assert.Equal("IndividualShipper", GovernancePolicyEnforcement.ResolveActorRoleCode(indActor, "ShipperLoad"));
        Assert.Equal("CommercialShipper", GovernancePolicyEnforcement.ResolveActorRoleCode(comActor, "ShipperLoad"));

        var settings = new GovernanceSystemSettingsDto(
            1, 30, 120, 30, 60, 20, 15, 10, false, 30, 6, 5, 10, 25, 15, 1440, 60, 30, 10080, 10, false, true);

        var indMultistop = GovernancePolicyEnforcement.ValidateStopsGovernance(settings, "IndividualShipper", 3);
        Assert.NotNull(indMultistop);
        Assert.Equal("TransportRequests.Loads.MultistopNotAllowedForIndividual", indMultistop!.Code);

        Assert.Null(GovernancePolicyEnforcement.ValidateStopsGovernance(settings, "CommercialShipper", 5));
    }

    private static PublishSystemSettingsRequest BuildSettingsFromSnapshot(SystemSettingsSnapshotDto s, string reason) => new(
        MinPickupLeadMinutes: s.MinPickupLeadMinutes,
        DefaultIndividualPickupWindowMinutes: s.DefaultIndividualPickupWindowMinutes,
        MaxPickupAdvanceDays: s.MaxPickupAdvanceDays,
        PrePickupCutoffMinutes: s.PrePickupCutoffMinutes,
        NoShowGraceMinutes: s.NoShowGraceMinutes,
        MaxActiveDraftsPerOwner: s.MaxActiveDraftsPerOwner,
        MaxActivePublishedLoadsPerOwner: s.MaxActivePublishedLoadsPerOwner,
        MaxStopsPerLoad: s.MaxStopsPerLoad,
        AllowMultistopForIndividual: s.AllowMultistopForIndividual,
        MaxItemsPerLoad: s.MaxItemsPerLoad,
        MaxCargoPhotosPerLoad: s.MaxCargoPhotosPerLoad,
        MaxSupportingDocsPerLoad: s.MaxSupportingDocsPerLoad,
        MaxCargoPhotoSizeMb: s.MaxCargoPhotoSizeMb,
        MaxSupportingDocSizeMb: s.MaxSupportingDocSizeMb,
        MinNetworkPhaseMinutes: s.MinNetworkPhaseMinutes,
        MaxNetworkPhaseMinutes: s.MaxNetworkPhaseMinutes,
        DefaultNetworkPhaseMinutes: s.DefaultNetworkPhaseMinutes,
        MinBiddingWindowMinutes: s.MinBiddingWindowMinutes,
        MaxBiddingWindowMinutes: s.MaxBiddingWindowMinutes,
        MaxPublishingCyclesPerLoad: s.MaxPublishingCyclesPerLoad,
        DefaultDriverSearchRadiusKm: s.DefaultDriverSearchRadiusKm,
        MaxDriverSearchRadiusKm: s.MaxDriverSearchRadiusKm,
        BiddingAntiSnipingThresholdMinutes: s.BiddingAntiSnipingThresholdMinutes,
        BiddingAntiSnipingExtendMinutes: s.BiddingAntiSnipingExtendMinutes,
        BiddingAntiSnipingMaxExtensions: s.BiddingAntiSnipingMaxExtensions,
        RequirePreHoldOnInstantBookPublish: s.RequirePreHoldOnInstantBookPublish,
        AllowOpenBiddingWithZeroBalance: s.AllowOpenBiddingWithZeroBalance,
        MaxBidRevisionsPerBid: s.MaxBidRevisionsPerBid,
        BidWithdrawCutoffMinutes: s.BidWithdrawCutoffMinutes,
        MaxPendingBidsPerIndependentDriver: s.MaxPendingBidsPerIndependentDriver,
        ReversalResponseWindowMinutes: s.ReversalResponseWindowMinutes,
        FreeReversalHoursBeforePickup: s.FreeReversalHoursBeforePickup,
        LateReversalCompensationRate: s.LateReversalCompensationRate,
        TopupReceiptReviewSlaMinutes: s.TopupReceiptReviewSlaMinutes,
        PayoutReviewSlaMinutes: s.PayoutReviewSlaMinutes,
        SettlementAutoConfirmHours: s.SettlementAutoConfirmHours,
        DisputeClaimWindowHours: s.DisputeClaimWindowHours,
        SagaMaxAutoRetries: s.SagaMaxAutoRetries,
        ChangeReason: reason);
}
