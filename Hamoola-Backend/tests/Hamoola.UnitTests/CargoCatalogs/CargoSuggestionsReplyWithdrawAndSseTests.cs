using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Options;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Administration.Infrastructure.Realtime;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UnitTests.CargoCatalogs;

public sealed class CargoSuggestionsReplyWithdrawAndSseTests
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

    private sealed class SpyRealtimeNotifier : IAdminOperationsRealtimeNotifier
    {
        public List<(string Topic, string Reason)> Events { get; } = [];
        public void Notify(string topic, string reason = "QUEUE_UPDATED") => Events.Add((topic, reason));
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
    public void RealtimeBroker_EnforcesLimit_DeliversEvent_AndReleasesOnUnsubscribe()
    {
        var broker = new AdminOperationsRealtimeBroker(
            TimeProvider.System,
            Options.Create(new RateLimitingOptions { SseMaxConcurrentPerStaff = 2 }));

        var staffId = Guid.NewGuid();
        Assert.True(broker.TrySubscribe(staffId, out var sub1, out var reader1));
        Assert.True(broker.TrySubscribe(staffId, out var sub2, out _));
        Assert.False(broker.TrySubscribe(staffId, out _, out _));

        broker.Notify(AdminOperationsTopics.CargoSuggestions, "SUBMITTED");
        Assert.True(reader1.TryRead(out var evt));
        Assert.Equal(AdminOperationsTopics.CargoSuggestions, evt.Topic);
        Assert.Equal("SUBMITTED", evt.Reason);

        broker.Unsubscribe(sub2);
        Assert.True(broker.TrySubscribe(staffId, out var sub3, out _));
        broker.Unsubscribe(sub1);
        broker.Unsubscribe(sub3);
    }

    [Fact]
    public async Task ClarifyReassignWithdrawAndHide_PreserveDedupeAndEmitNotificationsAndSse()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = CreateDb();
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var actor = new MutableActor();
        var notifications = new SpyNotificationPublisher();
        var realtime = new SpyRealtimeNotifier();
        var eligibility = new CargoCatalogEligibilityService(actor, new FakePortalReader());
        var accessGuard = new GeographyAccessGuard(actor);
        var mutationSupport = new CatalogMutationSupport(db, actor);
        var itemTypesService = new CargoItemTypesService(db, accessGuard, mutationSupport, TimeProvider.System);
        var svc = new CargoItemSuggestionsService(
            db, actor, eligibility, itemTypesService, accessGuard, mutationSupport, TimeProvider.System, notifications, realtime);

        var foodId = Guid.Parse("50000000-0000-0000-0000-000000000001");
        var constructionId = Guid.Parse("50000000-0000-0000-0000-000000000002");
        var uniqueName = $"أسلاك اختبار {Guid.NewGuid():N}"[..24];
        var ownerId = Guid.NewGuid();
        var followerId = Guid.NewGuid();
        var staffId = Guid.NewGuid();

        // 1. Submit triggers Admin Submitted notification + SSE
        actor.AccountId = ownerId;
        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        var created = await svc.SubmitAsync(
            new SubmitCargoItemSuggestionRequest(foodId, uniqueName, "لفات كابلات"), ct);
        Assert.True(created.IsSuccess);
        var id = created.Value!.SuggestionId!.Value;
        Assert.Contains(notifications.Sent, n => n.EventCode == "CargoSuggestion.Submitted" && n.EntityId == id);
        Assert.Contains(realtime.Events, e => e.Topic == AdminOperationsTopics.CargoSuggestions && e.Reason == "SUBMITTED");

        // 2. Admin requests clarification
        actor.ActorUserId = staffId;
        actor.ActorRole = HamoolaActorRoles.Admin;
        var adminRow = (await svc.ListForAdminAsync(null, null, ct)).Value!.First(r => r.SuggestionId == id);
        var asked = await svc.ReviewAsync(
            id,
            new ReviewCargoItemSuggestionRequest("NeedsClarification", "يرجى تصحيح التصنيف وتوضيح التغليف", null, null, adminRow.RowVersion),
            ct);
        Assert.True(asked.IsSuccess);
        Assert.Equal(CargoItemSuggestion.StatusNeedsClarification, asked.Value!.Status);

        // 3. Shipper clarifies + fixes category -> returns to Pending + notifies admin + emits SSE
        actor.AccountId = ownerId;
        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        var clarified = await svc.ClarifyAsync(
            id,
            new ClarifyCargoItemSuggestionRequest("معبأة في كراتين وتندرج ضمن مواد البناء", constructionId, "لفات كابلات معزولة"),
            ct);
        Assert.True(clarified.IsSuccess);
        Assert.Equal(CargoItemSuggestion.StatusPending, clarified.Value!.Status);
        Assert.Equal(constructionId, clarified.Value.CargoCategoryId);
        Assert.Equal("معبأة في كراتين وتندرج ضمن مواد البناء", clarified.Value.LastClarificationReply);
        Assert.Contains(notifications.Sent, n => n.EventCode == "CargoSuggestion.Clarified" && n.EntityId == id);
        Assert.Contains(realtime.Events, e => e.Topic == AdminOperationsTopics.CargoSuggestions && e.Reason == "CLARIFIED");

        // 4. Admin can reassign category back without rejecting
        actor.ActorUserId = staffId;
        actor.ActorRole = HamoolaActorRoles.Admin;
        var rowBeforeMove = (await svc.ListForAdminAsync(null, null, ct)).Value!.First(r => r.SuggestionId == id);
        var moved = await svc.ReviewAsync(
            id,
            new ReviewCargoItemSuggestionRequest("ReassignCategory", null, null, null, rowBeforeMove.RowVersion, foodId),
            ct);
        Assert.True(moved.IsSuccess);
        Assert.Equal(foodId, moved.Value!.CargoCategoryId);

        // 5. Shipper withdraws unfollowed suggestion -> frees name immediately
        actor.AccountId = ownerId;
        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        var withdrawn = await svc.WithdrawAsync(id, ct);
        Assert.True(withdrawn.IsSuccess);

        var reCreated = await svc.SubmitAsync(
            new SubmitCargoItemSuggestionRequest(foodId, uniqueName, "إعادة تقديم بعد السحب"), ct);
        Assert.True(reCreated.IsSuccess);
        Assert.Equal("Created", reCreated.Value!.MatchKind);
        var id2 = reCreated.Value.SuggestionId!.Value;

        // 6. Once another shipper follows, owner CANNOT withdraw (409 Conflict)
        actor.AccountId = followerId;
        await svc.SubmitAsync(new SubmitCargoItemSuggestionRequest(foodId, uniqueName, null), ct);
        actor.AccountId = ownerId;
        var blockedWithdraw = await svc.WithdrawAsync(id2, ct);
        Assert.False(blockedWithdraw.IsSuccess);
        Assert.Equal("Administration.CargoCatalogs.SuggestionCannotBeWithdrawn", blockedWithdraw.Error!.Code);

        // 7. Admin rejects -> owner hides from personal list -> 30-day dedupe STILL blocks repeat spam
        actor.ActorUserId = staffId;
        actor.ActorRole = HamoolaActorRoles.Admin;
        var row2 = (await svc.ListForAdminAsync(null, null, ct)).Value!.First(r => r.SuggestionId == id2);
        var rejected = await svc.ReviewAsync(
            id2,
            new ReviewCargoItemSuggestionRequest("Reject", "خارج نطاق الكتالوج", null, null, row2.RowVersion),
            ct);
        Assert.True(rejected.IsSuccess);

        actor.AccountId = ownerId;
        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        var hidden = await svc.HideMineAsync(id2, ct);
        Assert.True(hidden.IsSuccess);
        var mineAfterHide = await svc.ListMineAsync(ct);
        Assert.DoesNotContain(mineAfterHide.Value!, r => r.SuggestionId == id2);

        var dupCheck = await svc.CheckDuplicateAsync(foodId, uniqueName, ct);
        Assert.True(dupCheck.IsSuccess);
        Assert.True(dupCheck.Value!.DuplicateFound);
        Assert.Equal("RejectedSuggestion", dupCheck.Value.MatchKind);
    }
}
