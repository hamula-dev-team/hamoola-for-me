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

public sealed class Task1BCargoSuggestionPrivacyTests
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
    public async Task CargoSuggestions_IsolatesOwnerRepliesInternalNotesAndUnauthenticatedChecks()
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
        var svc = new CargoItemSuggestionsService(
            db, actor, eligibility, itemTypesService, accessGuard, mutationSupport, TimeProvider.System, notifications);

        var foodId = Guid.Parse("50000000-0000-0000-0000-000000000001");
        var uniqueName = $"اختبار خصوصية {Guid.NewGuid():N}"[..26];
        var ownerAccountId = Guid.NewGuid();
        var followerAccountId = Guid.NewGuid();
        var staffUserId = Guid.NewGuid();

        // 1. Owner submits with empty short description (to prove follower's description never overwrites it)
        actor.AccountId = ownerAccountId;
        var created = await svc.SubmitAsync(
            new SubmitCargoItemSuggestionRequest(foodId, uniqueName, null), ct);
        Assert.True(created.IsSuccess);
        var suggestionId = created.Value!.SuggestionId!.Value;

        // 2. Follower subscribes via duplicate submit WITH their own private short description
        actor.AccountId = followerAccountId;
        var followed = await svc.SubmitAsync(
            new SubmitCargoItemSuggestionRequest(foodId, uniqueName, "وصف خاص من المتابع لا يظهر للمالك"), ct);
        Assert.True(followed.IsSuccess);
        Assert.True(followed.Value!.FollowedByCaller);

        // Unauthenticated duplicate check on ActiveSuggestion MUST hide SuggestionId
        actor.IsAuthenticated = false;
        actor.ActorUserId = null;
        actor.AccountId = null;
        var anonActiveCheck = await svc.CheckDuplicateAsync(foodId, uniqueName, ct);
        Assert.True(anonActiveCheck.IsSuccess);
        Assert.True(anonActiveCheck.Value!.DuplicateFound);
        Assert.Equal("ActiveSuggestion", anonActiveCheck.Value.MatchKind);
        Assert.Null(anonActiveCheck.Value.SuggestionId);
        actor.IsAuthenticated = true;

        // Owner MUST NOT see follower's short description
        actor.AccountId = ownerAccountId;
        var ownerCheck = Assert.Single((await svc.ListMineAsync(ct)).Value!, r => r.SuggestionId == suggestionId);
        Assert.Null(ownerCheck.ShortDescription);

        // 3. Admin requests clarification with BOTH user-facing note and internal admin note
        actor.ActorRole = HamoolaActorRoles.Admin;
        actor.ActorUserId = staffUserId;
        actor.AccountId = null;
        var adminRow = Assert.Single((await svc.ListForAdminAsync(null, foodId, ct)).Value!, r => r.SuggestionId == suggestionId);
        notifications.Sent.Clear();

        var clarifyReq = await svc.ReviewAsync(
            suggestionId,
            new ReviewCargoItemSuggestionRequest(
                Action: "NeedsClarification",
                AdminNote: "يرجى توضيح نوع العبوة",
                MatchedItemTypeId: null,
                NewItemType: null,
                RowVersion: adminRow.RowVersion,
                NewCargoCategoryId: null,
                InternalNote: "ملاحظة داخلية سرية للإدارة فقط"),
            ct);
        Assert.True(clarifyReq.IsSuccess);
        Assert.Equal("يرجى توضيح نوع العبوة", clarifyReq.Value!.ClarificationRequestNote);
        Assert.Null(clarifyReq.Value.AdminResolutionNote);
        Assert.Equal("ملاحظة داخلية سرية للإدارة فقط", clarifyReq.Value.InternalAdminNote);

        // Notification goes ONLY to owner, NOT follower, and never includes internal note
        Assert.Single(notifications.Sent, n => n.RecipientAccountId == ownerAccountId && n.EventCode == "CargoSuggestion.NeedsClarification");
        Assert.DoesNotContain(notifications.Sent, n => n.RecipientAccountId == followerAccountId);
        Assert.DoesNotContain(notifications.Sent, n => n.BodyAr.Contains("سرية للإدارة", StringComparison.Ordinal));

        // 4. Follower calling ListMineAsync sees NO private description, NO clarification question, NO reply
        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        actor.AccountId = followerAccountId;
        var followerMine = Assert.Single((await svc.ListMineAsync(ct)).Value!, r => r.SuggestionId == suggestionId);
        Assert.True(followerMine.IsFollower);
        Assert.Null(followerMine.ShortDescription);
        Assert.Null(followerMine.AdminResolutionNote);
        Assert.Null(followerMine.LastClarificationReply);

        // 5. Owner clarifies -> follower still never sees owner's reply or description
        actor.AccountId = ownerAccountId;
        var clarified = await svc.ClarifyAsync(
            suggestionId,
            new ClarifyCargoItemSuggestionRequest("رد خاص من المالك: كراتين 10 كجم"), ct);
        Assert.True(clarified.IsSuccess);
        Assert.Equal("رد خاص من المالك: كراتين 10 كجم", clarified.Value!.LastClarificationReply);

        actor.AccountId = followerAccountId;
        var followerAfterReply = Assert.Single((await svc.ListMineAsync(ct)).Value!, r => r.SuggestionId == suggestionId);
        Assert.Null(followerAfterReply.ShortDescription);
        Assert.Null(followerAfterReply.AdminResolutionNote);
        Assert.Null(followerAfterReply.ClarificationRequestNote);
        Assert.Null(followerAfterReply.LastClarificationReply);
        Assert.Null(followerAfterReply.LastClarifiedAtUtc);

        // 5b. Admin refers to Safety -> internal note stays in SafetyReviewItem.InternalNote (NOT DecisionNote)
        actor.ActorRole = HamoolaActorRoles.Admin;
        actor.ActorUserId = staffUserId;
        actor.AccountId = null;
        var rowBeforeSafety = Assert.Single((await svc.ListForAdminAsync(null, foodId, ct)).Value!, r => r.SuggestionId == suggestionId);
        var referred = await svc.ReviewAsync(
            suggestionId,
            new ReviewCargoItemSuggestionRequest(
                "ReferToSafety",
                null,
                null,
                null,
                rowBeforeSafety.RowVersion,
                null,
                "ملاحظة إحالة داخلية للسلامة فقط"),
            ct);
        Assert.True(referred.IsSuccess);
        Assert.NotNull(referred.Value!.SafetyReviewId);

        var safetySvc = new SafetyReviewService(db, actor, accessGuard, mutationSupport, svc, TimeProvider.System);
        var safetyDetail = await safetySvc.GetDetailAsync(referred.Value.SafetyReviewId!.Value, ct);
        Assert.True(safetyDetail.IsSuccess);
        Assert.Null(safetyDetail.Value!.Item.DecisionNote);
        Assert.Equal("ملاحظة إحالة داخلية للسلامة فقط", safetyDetail.Value.Item.InternalNote);

        // Safety approves with internal note -> MUST NOT leak to follower or owner AdminResolutionNote
        var safetyApproved = await safetySvc.ResolveAsync(
            safetyDetail.Value.Item.ReviewId,
            new ResolveSafetyReviewRequest(
                "Approve",
                null,
                null,
                null,
                null,
                null,
                safetyDetail.Value.Item.RowVersion,
                "اجتاز الفحص الداخلي"),
            ct);
        Assert.True(safetyApproved.IsSuccess);

        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        actor.AccountId = followerAccountId;
        var followerAfterSafety = Assert.Single((await svc.ListMineAsync(ct)).Value!, r => r.SuggestionId == suggestionId);
        Assert.Null(followerAfterSafety.AdminResolutionNote);
        Assert.Null(followerAfterSafety.ClarificationRequestNote);

        // 6. Admin rejects with user-facing reason + internal note
        actor.ActorRole = HamoolaActorRoles.Admin;
        actor.ActorUserId = staffUserId;
        actor.AccountId = null;
        var rowBeforeReject = Assert.Single((await svc.ListForAdminAsync(null, foodId, ct)).Value!, r => r.SuggestionId == suggestionId);
        var rejected = await svc.ReviewAsync(
            suggestionId,
            new ReviewCargoItemSuggestionRequest(
                "Reject",
                "خارج نطاق الشحن الثقيل",
                null,
                null,
                rowBeforeReject.RowVersion,
                null,
                "سجل تدقيق داخلي للرفض"),
            ct);
        Assert.True(rejected.IsSuccess);
        Assert.Equal("سجل تدقيق داخلي للرفض", rejected.Value!.InternalAdminNote);

        // 7. Unauthenticated duplicate check MUST hide AdminResolutionNote and SuggestionId
        actor.IsAuthenticated = false;
        actor.ActorUserId = null;
        actor.AccountId = null;
        var anonCheck = await svc.CheckDuplicateAsync(foodId, uniqueName, ct);
        Assert.True(anonCheck.IsSuccess);
        Assert.True(anonCheck.Value!.DuplicateFound);
        Assert.Equal("RejectedSuggestion", anonCheck.Value.MatchKind);
        Assert.Null(anonCheck.Value.SuggestionId);
        Assert.Null(anonCheck.Value.AdminResolutionNote);

        // 8. Authenticated duplicate check sees user-facing reason only, never internal note
        actor.IsAuthenticated = true;
        actor.AccountId = ownerAccountId;
        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        var authCheck = await svc.CheckDuplicateAsync(foodId, uniqueName, ct);
        Assert.True(authCheck.IsSuccess);
        Assert.Equal(suggestionId, authCheck.Value!.SuggestionId);
        Assert.Equal("خارج نطاق الشحن الثقيل", authCheck.Value.AdminResolutionNote);
    }

    [Fact]
    public async Task SafetyReview_ReferToSafety_NeedsInfo_Reopen_And_Reject_IsolatesNotesAcrossAllActors()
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
        var svc = new CargoItemSuggestionsService(
            db, actor, eligibility, itemTypesService, accessGuard, mutationSupport, TimeProvider.System, notifications);
        var safetySvc = new SafetyReviewService(db, actor, accessGuard, mutationSupport, svc, TimeProvider.System);

        var foodId = Guid.Parse("50000000-0000-0000-0000-000000000001");
        var uniqueName = $"مادة خطرة اختبار {Guid.NewGuid():N}"[..26];
        var ownerAccountId = Guid.NewGuid();
        var followerAccountId = Guid.NewGuid();
        var unrelatedAccountId = Guid.NewGuid();
        var staffUserId = Guid.NewGuid();

        actor.AccountId = ownerAccountId;
        var created = await svc.SubmitAsync(new SubmitCargoItemSuggestionRequest(foodId, uniqueName, "وصف خاص بالمالك"), ct);
        var suggestionId = created.Value!.SuggestionId!.Value;

        actor.AccountId = followerAccountId;
        await svc.SubmitAsync(new SubmitCargoItemSuggestionRequest(foodId, uniqueName, "وصف سري للمتابع"), ct);

        // 1. Admin refers to Safety with internal referral note
        actor.ActorRole = HamoolaActorRoles.Admin;
        actor.ActorUserId = staffUserId;
        actor.AccountId = null;
        var adminRow = Assert.Single((await svc.ListForAdminAsync(null, foodId, ct)).Value!, r => r.SuggestionId == suggestionId);
        notifications.Sent.Clear();
        var referred = await svc.ReviewAsync(
            suggestionId,
            new ReviewCargoItemSuggestionRequest("ReferToSafety", null, null, null, adminRow.RowVersion, null, "مذكرة إحالة داخلية للسلامة"),
            ct);
        Assert.True(referred.IsSuccess);
        var reviewId = referred.Value!.SafetyReviewId!.Value;

        // 2. Safety resolves as NeedsInfo -> owner-only ClarificationRequestNote + owner-only notification
        var safetyDetail1 = await safetySvc.GetDetailAsync(reviewId, ct);
        Assert.Null(safetyDetail1.Value!.Item.DecisionNote);
        Assert.Equal("مذكرة إحالة داخلية للسلامة", safetyDetail1.Value.Item.InternalNote);

        notifications.Sent.Clear();
        var needsInfo = await safetySvc.ResolveAsync(
            reviewId,
            new ResolveSafetyReviewRequest(
                "NeedsInfo",
                "يرجى إرفاق شهادة المطابقة الفنية",
                "UN1234",
                "3",
                "II",
                null,
                safetyDetail1.Value.Item.RowVersion,
                "تقييم أولي داخلي للسلامة"),
            ct);
        Assert.True(needsInfo.IsSuccess);
        Assert.Equal("يرجى إرفاق شهادة المطابقة الفنية", needsInfo.Value!.Item.DecisionNote);
        Assert.Equal("تقييم أولي داخلي للسلامة", needsInfo.Value.Item.InternalNote);

        Assert.Single(notifications.Sent, n => n.RecipientAccountId == ownerAccountId && n.EventCode == "CargoSuggestion.NeedsClarification");
        Assert.DoesNotContain(notifications.Sent, n => n.RecipientAccountId == followerAccountId);
        Assert.DoesNotContain(notifications.Sent, n => n.BodyAr.Contains("تقييم أولي داخلي", StringComparison.Ordinal));

        // Owner sees clarification note; follower sees NONE; unrelated authenticated user sees NONE in ListMine
        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        actor.AccountId = ownerAccountId;
        var ownerNeedsInfo = Assert.Single((await svc.ListMineAsync(ct)).Value!, r => r.SuggestionId == suggestionId);
        Assert.Equal("يرجى إرفاق شهادة المطابقة الفنية", ownerNeedsInfo.ClarificationRequestNote);

        actor.AccountId = followerAccountId;
        var followerNeedsInfo = Assert.Single((await svc.ListMineAsync(ct)).Value!, r => r.SuggestionId == suggestionId);
        Assert.Null(followerNeedsInfo.ClarificationRequestNote);
        Assert.Null(followerNeedsInfo.AdminResolutionNote);
        Assert.Null(followerNeedsInfo.ShortDescription);

        actor.AccountId = unrelatedAccountId;
        Assert.DoesNotContain((await svc.ListMineAsync(ct)).Value!, r => r.SuggestionId == suggestionId);

        // 3. Owner replies -> returns to Pending -> Admin re-refers to Safety (Reopen ticket)
        actor.AccountId = ownerAccountId;
        var replied = await svc.ClarifyAsync(suggestionId, new ClarifyCargoItemSuggestionRequest("تم تجهيز شهادة المطابقة"), ct);
        Assert.True(replied.IsSuccess);

        actor.ActorRole = HamoolaActorRoles.Admin;
        actor.ActorUserId = staffUserId;
        actor.AccountId = null;
        var rowBeforeReopen = Assert.Single((await svc.ListForAdminAsync(null, foodId, ct)).Value!, r => r.SuggestionId == suggestionId);
        var reopened = await svc.ReviewAsync(
            suggestionId,
            new ReviewCargoItemSuggestionRequest("ReferToSafety", null, null, null, rowBeforeReopen.RowVersion, null, "إعادة فتح بعد رد الشاحن"),
            ct);
        Assert.True(reopened.IsSuccess);
        Assert.Equal(reviewId, reopened.Value!.SafetyReviewId);

        // 4. Safety rejects ticket with public safety reason + internal audit note
        var safetyDetail2 = await safetySvc.GetDetailAsync(reviewId, ct);
        Assert.Equal(SafetyReviewItem.StatusOpen, safetyDetail2.Value!.Item.Status);
        Assert.Equal("إعادة فتح بعد رد الشاحن", safetyDetail2.Value.Item.InternalNote);

        notifications.Sent.Clear();
        var rejected = await safetySvc.ResolveAsync(
            reviewId,
            new ResolveSafetyReviewRequest(
                "Reject",
                "مادة مقيدة تتطلب ترخيص نقل خاص",
                "UN1234",
                "3",
                "II",
                null,
                safetyDetail2.Value.Item.RowVersion,
                "سجل داخلي سري لرفض السلامة"),
            ct);
        Assert.True(rejected.IsSuccess);
        Assert.Contains(notifications.Sent, n => n.RecipientAccountId == ownerAccountId && n.EventCode == "CargoSuggestion.Rejected");
        Assert.Contains(notifications.Sent, n => n.RecipientAccountId == followerAccountId && n.EventCode == "CargoSuggestion.Rejected");
        Assert.DoesNotContain(notifications.Sent, n => n.BodyAr.Contains("سجل داخلي سري", StringComparison.Ordinal));
        Assert.DoesNotContain(notifications.Sent, n => n.BodyAr.Contains("وصف خاص بالمالك", StringComparison.Ordinal));

        // Verify follower & unrelated user & anonymous caller isolation on Rejected ticket
        actor.ActorRole = HamoolaActorRoles.ShipperOwner;
        actor.AccountId = followerAccountId;
        var followerRejected = Assert.Single((await svc.ListMineAsync(ct)).Value!, r => r.SuggestionId == suggestionId);
        Assert.Equal("مادة مقيدة تتطلب ترخيص نقل خاص", followerRejected.AdminResolutionNote);
        Assert.Null(followerRejected.ClarificationRequestNote);
        Assert.Null(followerRejected.ShortDescription);
        Assert.Null(followerRejected.LastClarificationReply);

        actor.AccountId = unrelatedAccountId;
        var unrelatedCheck = await svc.CheckDuplicateAsync(foodId, uniqueName, ct);
        Assert.True(unrelatedCheck.Value!.DuplicateFound);
        Assert.Equal("مادة مقيدة تتطلب ترخيص نقل خاص", unrelatedCheck.Value.AdminResolutionNote);
        Assert.DoesNotContain("سجل داخلي سري", unrelatedCheck.Value.AdminResolutionNote ?? string.Empty, StringComparison.Ordinal);

        actor.IsAuthenticated = false;
        actor.ActorUserId = null;
        actor.AccountId = null;
        var anonRejected = await svc.CheckDuplicateAsync(foodId, uniqueName, ct);
        Assert.Null(anonRejected.Value!.SuggestionId);
        Assert.Null(anonRejected.Value.AdminResolutionNote);
    }
}
