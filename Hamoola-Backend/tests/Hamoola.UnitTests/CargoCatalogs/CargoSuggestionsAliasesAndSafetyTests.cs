using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Hamoola.UnitTests.CargoCatalogs;

public sealed class CargoSuggestionsAliasesAndSafetyTests
{
    private sealed class MutableActor : ICurrentActorContext
    {
        public bool IsAuthenticated { get; set; } = true;
        public Guid? ActorUserId { get; set; } = Guid.NewGuid();
        public Guid? AccountId { get; set; } = Guid.NewGuid();
        public string? ActorRole { get; set; } = HamoolaActorRoles.ShipperOwner;
        public string? AccountType { get; set; } = "SHIPPER_BUSINESS";
        public string? VerificationStatus { get; set; } = "VERIFIED";
    }

    private sealed class FakePortalReader : IPortalAccountReader
    {
        public Task<AccountAccessSnapshot?> GetAccountAccessSnapshotAsync(Guid accountId, CancellationToken ct)
            => Task.FromResult<AccountAccessSnapshot?>(
                new AccountAccessSnapshot(Guid.NewGuid(), accountId, "SHIPPER", "SHIPPER_BUSINESS", "VERIFIED", "Active", "Active", true));
    }

    private sealed class SpyNotificationPublisher : INotificationPublisher
    {
        public List<NotificationPublishRequest> Sent { get; } = [];

        public Task PublishAsync(NotificationPublishRequest request, CancellationToken ct = default)
        {
            Sent.Add(request);
            return Task.CompletedTask;
        }

        public Task PublishBatchAsync(IReadOnlyCollection<NotificationPublishRequest> requests, CancellationToken ct = default)
        {
            Sent.AddRange(requests);
            return Task.CompletedTask;
        }
    }

    private static string ResolveConnectionString()
    {
        var config = new ConfigurationBuilder()
            .AddUserSecrets("6c2d97f1-99f5-4f72-90bf-3ad42c1a8ad9")
            .AddEnvironmentVariables()
            .Build();
        return config["ConnectionStrings:DefaultConnection"]
            ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection missing in user-secrets.");
    }

    private static AdministrationDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(ResolveConnectionString(), n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        return new AdministrationDbContext(options);
    }

    [Fact]
    public async Task SuggestionLifecycle_DedupeFollowersAppealSafetyAndAlias_WorkEndToEndInsideRollback()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = CreateDb();
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var actor = new MutableActor();
        var notifications = new SpyNotificationPublisher();
        var eligibility = new CargoCatalogEligibilityService(actor, new FakePortalReader());
        var accessGuard = new GeographyAccessGuard(actor);
        var mutationSupport = new CatalogMutationSupport(db, actor);
        var itemTypesService = new CargoItemTypesService(db, accessGuard, mutationSupport, TimeProvider.System);
        var suggestionsService = new CargoItemSuggestionsService(
            db, actor, eligibility, itemTypesService, accessGuard, mutationSupport, TimeProvider.System, notifications);
        var safetyService = new SafetyReviewService(
            db, actor, accessGuard, mutationSupport, suggestionsService, TimeProvider.System);

        var foodId = Guid.Parse("50000000-0000-0000-0000-000000000001");
        var riceId = Guid.Parse("55000000-0000-0000-0000-000000000001");
        var uniqueName = $"صنف اختبار فريد {Guid.NewGuid():N}"[..28];

        var ownerAccountId = Guid.NewGuid();
        var followerAccountId = Guid.NewGuid();
        var staffUserId = Guid.NewGuid();

        // 1. Owner submits a brand-new suggestion
        actor.AccountId = ownerAccountId;
        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        var created = await suggestionsService.SubmitAsync(
            new SubmitCargoItemSuggestionRequest(foodId, uniqueName, "وصف اختباري"), ct);
        Assert.True(created.IsSuccess);
        Assert.False(created.Value!.DuplicateFound);
        Assert.Equal("Created", created.Value.MatchKind);
        var suggestionId = created.Value.SuggestionId!.Value;

        // 2. Follower submits same name -> auto-subscribed & count increments
        actor.AccountId = followerAccountId;
        var dupActive = await suggestionsService.SubmitAsync(
            new SubmitCargoItemSuggestionRequest(foodId, uniqueName, null), ct);
        Assert.True(dupActive.IsSuccess);
        Assert.True(dupActive.Value!.DuplicateFound);
        Assert.Equal("ActiveSuggestion", dupActive.Value.MatchKind);
        Assert.True(dupActive.Value.FollowedByCaller);
        Assert.Equal(2, dupActive.Value.OccurrenceCount);

        // Both owner and follower see it in "My Suggestions"
        var followerList = await suggestionsService.ListMineAsync(ct);
        Assert.True(followerList.IsSuccess);
        var mineRow = Assert.Single(followerList.Value!, r => r.SuggestionId == suggestionId);
        Assert.True(mineRow.IsFollower);

        // 3. Admin refers to Safety -> opens SafetyReviewItem + notifies stakeholders & admins
        actor.ActorRole = HamoolaActorRoles.Admin;
        actor.ActorUserId = staffUserId;
        actor.AccountId = null;
        var adminList = await suggestionsService.ListForAdminAsync(null, foodId, ct);
        var targetDto = Assert.Single(adminList.Value!, s => s.SuggestionId == suggestionId);
        var referred = await suggestionsService.ReviewAsync(
            suggestionId,
            new ReviewCargoItemSuggestionRequest("ReferToSafety", "يتطلب فحص سلامة", null, null, targetDto.RowVersion),
            ct);
        Assert.True(referred.IsSuccess);
        Assert.Equal(CargoItemSuggestion.StatusReferredToSafety, referred.Value!.Status);
        Assert.NotNull(referred.Value.SafetyReviewId);
        Assert.Contains(notifications.Sent, n => n.EventCode == "SafetyReview.Opened" && n.PortalScope == NotificationPortalScopes.AdminWeb);
        Assert.Contains(notifications.Sent, n => n.RecipientAccountId == ownerAccountId && n.EventCode == "CargoSuggestion.ReferredToSafety");
        Assert.Contains(notifications.Sent, n => n.RecipientAccountId == followerAccountId && n.EventCode == "CargoSuggestion.ReferredToSafety");

        // 4. Safety team rejects with DG checklist -> updates suggestion & notifies stakeholders
        notifications.Sent.Clear();
        var reviewId = referred.Value.SafetyReviewId!.Value;
        var detailBefore = await safetyService.GetDetailAsync(reviewId, ct);
        Assert.True(detailBefore.IsSuccess);
        var resolved = await safetyService.ResolveAsync(
            reviewId,
            new ResolveSafetyReviewRequest("Reject", "مادة تتطلب تصريح نقل خاص مرفوض حالياً", "UN1203", "3", "II", "SDS-2026-01", detailBefore.Value!.Item.RowVersion),
            ct);
        Assert.True(resolved.IsSuccess);
        Assert.Equal("Rejected", resolved.Value!.Item.Status);
        Assert.Equal("UN1203", resolved.Value.Item.UnNumber);
        Assert.True(resolved.Value.Events.Count >= 2);
        Assert.Contains(notifications.Sent, n => n.RecipientAccountId == ownerAccountId && n.EventCode == "CargoSuggestion.Rejected");
        Assert.Contains(notifications.Sent, n => n.RecipientAccountId == followerAccountId && n.EventCode == "CargoSuggestion.Rejected");

        // 5. Shipper re-submits rejected name without appeal -> soft-blocked with reason & cooldown
        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        actor.AccountId = ownerAccountId;
        var blocked = await suggestionsService.SubmitAsync(
            new SubmitCargoItemSuggestionRequest(foodId, uniqueName, null), ct);
        Assert.True(blocked.IsSuccess);
        Assert.True(blocked.Value!.DuplicateFound);
        Assert.Equal("RejectedSuggestion", blocked.Value.MatchKind);
        Assert.True(blocked.Value.CooldownActive);
        Assert.NotNull(blocked.Value.AdminResolutionNote);

        // 6. Shipper appeals without justification -> validation failure
        var badAppeal = await suggestionsService.SubmitAsync(
            new SubmitCargoItemSuggestionRequest(foodId, uniqueName, null, IsAppeal: true, AppealJustification: "no"), ct);
        Assert.False(badAppeal.IsSuccess);

        // 7. Shipper appeals with valid justification -> reopens Pending & notifies admin
        notifications.Sent.Clear();
        var goodAppeal = await suggestionsService.SubmitAsync(
            new SubmitCargoItemSuggestionRequest(foodId, uniqueName, null, IsAppeal: true, AppealJustification: "توفرت شهادة سلامة ومطابقة جديدة للمنتج"), ct);
        Assert.True(goodAppeal.IsSuccess);
        Assert.Equal("AppealSubmitted", goodAppeal.Value!.MatchKind);
        Assert.Equal(CargoItemSuggestion.StatusPending, goodAppeal.Value.Status);
        Assert.Contains(notifications.Sent, n => n.EventCode == "CargoSuggestion.Appealed");

        // 8. Admin merges with existing official item -> creates real searchable CargoItemAlias
        actor.ActorRole = HamoolaActorRoles.Admin;
        actor.ActorUserId = staffUserId;
        actor.AccountId = null;
        var reloaded = Assert.Single((await suggestionsService.ListForAdminAsync(null, foodId, ct)).Value!, s => s.SuggestionId == suggestionId);
        var merged = await suggestionsService.ReviewAsync(
            suggestionId,
            new ReviewCargoItemSuggestionRequest("MatchExisting", "مرادف للحبوب والأرز", riceId, null, reloaded.RowVersion),
            ct);
        Assert.True(merged.IsSuccess);
        Assert.Equal(CargoItemSuggestion.StatusMatchedExisting, merged.Value!.Status);

        // Checking duplicate now resolves directly to ExistingItem via alias!
        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        actor.AccountId = ownerAccountId;
        var aliasCheck = await suggestionsService.CheckDuplicateAsync(foodId, uniqueName, ct);
        Assert.True(aliasCheck.IsSuccess);
        Assert.Equal("ExistingItem", aliasCheck.Value!.MatchKind);
        Assert.Equal(riceId, aliasCheck.Value.MatchedItemTypeId);

        await tx.RollbackAsync(ct);
    }
}
