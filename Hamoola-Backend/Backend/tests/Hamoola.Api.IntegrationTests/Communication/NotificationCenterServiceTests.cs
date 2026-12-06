using Hamoola.BuildingBlocks.Contracts.Communication;
using Hamoola.Communication.Infrastructure.Services;
using Hamoola.Communication.Infrastructure.Stores;
using Xunit;

namespace Hamoola.Api.IntegrationTests.Communication;

public sealed class NotificationCenterServiceTests
{
    [Fact]
    public async Task DispatchAsync_IsIdempotent_AndTracksUnreadCountPaginationAndReadState()
    {
        var store = new InMemoryNotificationStore();
        var service = new NotificationCenterService(store, TimeProvider.System);
        var userId = Guid.NewGuid();
        var otherUserId = Guid.NewGuid();

        var first = await service.DispatchAsync(new DispatchInAppNotificationRequest(
            userId,
            "VerificationApproved",
            "تمت الموافقة",
            "تم اعتماد ملفك.",
            "verif-1"));

        var duplicate = await service.DispatchAsync(new DispatchInAppNotificationRequest(
            userId,
            "VerificationApproved",
            "تمت الموافقة",
            "تم اعتماد ملفك.",
            "verif-1"));

        Assert.True(first.Succeeded);
        Assert.False(first.WasDeduplicated);
        Assert.True(duplicate.Succeeded);
        Assert.True(duplicate.WasDeduplicated);
        Assert.Equal(first.NotificationId, duplicate.NotificationId);

        var second = await service.DispatchAsync(new DispatchInAppNotificationRequest(
            userId,
            "DocumentActionRequired",
            "مطلوب تعديل",
            "يرجى إعادة رفع الوثيقة.",
            "verif-2"));

        await service.DispatchAsync(new DispatchInAppNotificationRequest(
            otherUserId,
            "VerificationApproved",
            "Other User",
            "Belongs to another user.",
            "other-1"));

        var unreadBefore = await service.GetUnreadCountAsync(userId);
        Assert.Equal(2, unreadBefore.UnreadCount);

        var page1 = await service.GetUserNotificationsAsync(userId, page: 1, pageSize: 1);
        Assert.Single(page1.Items);
        Assert.Equal(2, page1.TotalCount);
        Assert.Equal(2, page1.UnreadCount);

        var wrongUserRead = await service.MarkAsReadAsync(otherUserId, first.NotificationId);
        Assert.False(wrongUserRead);

        var markedOne = await service.MarkAsReadAsync(userId, first.NotificationId);
        Assert.True(markedOne);

        var unreadAfterOne = await service.GetUnreadCountAsync(userId);
        Assert.Equal(1, unreadAfterOne.UnreadCount);

        var markedAll = await service.MarkAllAsReadAsync(userId);
        Assert.Equal(1, markedAll.MarkedCount);

        var unreadAfterAll = await service.GetUnreadCountAsync(userId);
        Assert.Equal(0, unreadAfterAll.UnreadCount);
        Assert.False(second.WasDeduplicated);
    }
}
