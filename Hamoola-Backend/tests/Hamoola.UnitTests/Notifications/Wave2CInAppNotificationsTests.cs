using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.Modules.Notifications.Application.Features.Notifications;
using Hamoola.Modules.Notifications.Domain;
using Hamoola.Modules.Notifications.Infrastructure.Persistence;
using Hamoola.Modules.Notifications.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UnitTests.Notifications;

public sealed class Wave2CInAppNotificationsTests
{
    private static string ResolveConn()
        => Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
           ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private sealed class StubActorContext(
        bool isAuth,
        Guid? userId,
        Guid? accountId,
        string? role) : ICurrentActorContext
    {
        public bool IsAuthenticated => isAuth;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => accountId;
        public string? ActorRole => role;
        public string? AccountType => null;
        public string? VerificationStatus => null;
        public string? TokenPurpose => null;
        public bool IsInRole(params string[] roles)
            => role is not null && roles.Any(r => string.Equals(r, role, StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void Domain_InAppNotification_And_MandatoryCategoryLock_EnforceInvariants()
    {
        var now = new DateTimeOffset(2026, 12, 30, 10, 0, 0, TimeSpan.Zero);
        var n = InAppNotification.Create(
            Guid.Empty,
            NotificationPortalScopes.PartnerWeb,
            Guid.CreateVersion7(),
            null,
            null,
            NotificationCategories.Marketplace,
            NotificationSeverities.Success,
            "Marketplace.BidAccepted",
            "تم قبول عرضك",
            "Bid accepted",
            "التفاصيل",
            "Details",
            "/execution/123",
            "Award",
            Guid.CreateVersion7(),
            "unit:dedupe:1",
            null,
            now);

        Assert.False(n.IsRead);
        Assert.Null(n.ReadAtUtc);

        n.MarkRead(now.AddMinutes(5));
        Assert.True(n.IsRead);
        Assert.Equal(now.AddMinutes(5), n.ReadAtUtc);

        n.MarkUnread();
        Assert.False(n.IsRead);
        Assert.Null(n.ReadAtUtc);

        Assert.True(NotificationCategories.IsMandatoryCategory(NotificationCategories.Disputes));
        Assert.False(NotificationCategories.IsMandatoryCategory(NotificationCategories.Marketplace));
    }

    [Fact]
    public async Task Postgres_Notifications_Dedupe_PreferencesLock_Isolation_And_AdminBroadcastReads()
    {
        var options = new DbContextOptionsBuilder<NotificationsDbContext>()
            .UseNpgsql(ResolveConn())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new NotificationsDbContext(options);
        var accA = Guid.CreateVersion7();
        var accB = Guid.CreateVersion7();
        var staffA = Guid.CreateVersion7();
        var staffB = Guid.CreateVersion7();
        var prefix = $"ut-w2c-{Guid.NewGuid():N}";

        try
        {
            var publisher = new DatabaseNotificationPublisher(
                db, TimeProvider.System, NullLogger<DatabaseNotificationPublisher>.Instance);

            // 1. Deduplication test
            var dedupeReq = new NotificationPublishRequest(
                NotificationPortalScopes.PartnerWeb,
                accA, null, null,
                NotificationCategories.Marketplace,
                NotificationSeverities.Success,
                "Marketplace.BidAccepted",
                "ترسية اختبارية", "Test Award",
                "تفاصيل", "Details",
                "/execution", "Award", null,
                DedupeKey: $"{prefix}:award");

            await publisher.PublishAsync(dedupeReq);
            await publisher.PublishAsync(dedupeReq);

            var inboxA = new NotificationInboxService(
                db,
                new StubActorContext(true, Guid.CreateVersion7(), accA, HamoolaActorRoles.PartnerDispatcher),
                TimeProvider.System);

            var summaryA = await inboxA.GetUnreadSummaryAsync(adminPortal: false);
            Assert.True(summaryA.IsSuccess);
            Assert.Equal(1, summaryA.Value!.TotalUnread);
            Assert.Equal(0, summaryA.Value!.CriticalUnread);

            // 2. Cross-account isolation (403 Forbidden)
            var listA = await inboxA.ListInboxAsync(false, "all", null, null, 1, 10);
            Assert.Single(listA.Value.Items);
            var notifId = listA.Value.Items[0].NotificationId;

            var inboxB = new NotificationInboxService(
                db,
                new StubActorContext(true, Guid.CreateVersion7(), accB, HamoolaActorRoles.PartnerDispatcher),
                TimeProvider.System);
            var forbidden = await inboxB.SetReadStateAsync(false, notifId, true);
            Assert.False(forbidden.IsSuccess);
            Assert.Equal("Notifications.Access.Forbidden", forbidden.Error!.Code);

            // 3. Preferences: cannot mute Disputes (Criticality Lock), can mute Marketplace Info, Critical still delivers
            var lockRes = await inboxA.UpdatePreferenceAsync(false, new(NotificationCategories.Disputes, false));
            Assert.False(lockRes.IsSuccess);
            Assert.Equal("Notifications.Preferences.MandatoryCategoryLocked", lockRes.Error!.Code);

            var muteRes = await inboxA.UpdatePreferenceAsync(false, new(NotificationCategories.Marketplace, false));
            Assert.True(muteRes.IsSuccess);
            Assert.False(muteRes.Value!.InAppEnabled);

            await publisher.PublishAsync(new NotificationPublishRequest(
                NotificationPortalScopes.PartnerWeb, accA, null, null,
                NotificationCategories.Marketplace, NotificationSeverities.Info,
                "Marketplace.BidRejected", "مكتوم", "Muted", "نص", "Body",
                DedupeKey: $"{prefix}:muted"));

            await publisher.PublishAsync(new NotificationPublishRequest(
                NotificationPortalScopes.PartnerWeb, accA, null, null,
                NotificationCategories.Marketplace, NotificationSeverities.Critical,
                "Marketplace.CriticalOverride", "عاجل", "Critical", "نص", "Body",
                DedupeKey: $"{prefix}:critical"));

            var summaryAfterPref = await inboxA.GetUnreadSummaryAsync(false);
            Assert.Equal(2, summaryAfterPref.Value!.TotalUnread);
            Assert.Equal(1, summaryAfterPref.Value!.CriticalUnread);

            // 4. AdminWeb role-broadcast per-staff read receipts independence
            await publisher.PublishAsync(new NotificationPublishRequest(
                NotificationPortalScopes.AdminWeb, null, null, NotificationStaffRoles.SuperAdmin,
                NotificationCategories.Disputes, NotificationSeverities.Critical,
                "Execution.PostClosureClaimFiled", "بث إداري", "Admin Broadcast", "نص", "Body",
                DedupeKey: $"{prefix}:admin-bcast"));

            var adminInboxA = new NotificationInboxService(
                db, new StubActorContext(true, staffA, null, HamoolaActorRoles.SuperAdmin), TimeProvider.System);
            var adminInboxB = new NotificationInboxService(
                db, new StubActorContext(true, staffB, null, HamoolaActorRoles.SuperAdmin), TimeProvider.System);

            var bcastListA = await adminInboxA.ListInboxAsync(true, "unread", NotificationCategories.Disputes, "بث إداري", 1, 10);
            Assert.Single(bcastListA.Value.Items);
            var bcastId = bcastListA.Value.Items[0].NotificationId;

            var markA = await adminInboxA.SetReadStateAsync(true, bcastId, true);
            Assert.True(markA.IsSuccess);
            Assert.True(markA.Value!.IsRead);

            // Staff A now sees it read, while Staff B STILL sees it unread!
            var checkA = await adminInboxA.ListInboxAsync(true, "unread", NotificationCategories.Disputes, "بث إداري", 1, 10);
            var checkB = await adminInboxB.ListInboxAsync(true, "unread", NotificationCategories.Disputes, "بث إداري", 1, 10);
            Assert.Empty(checkA.Value.Items);
            Assert.Single(checkB.Value.Items);
        }
        finally
        {
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"DELETE FROM notifications.in_app_notifications WHERE dedupe_key LIKE {prefix + "%"}");
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"DELETE FROM notifications.notification_preferences WHERE owner_id IN ({accA}, {accB}, {staffA}, {staffB})");
        }
    }
}
