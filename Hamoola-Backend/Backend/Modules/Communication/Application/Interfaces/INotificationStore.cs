using Hamoola.Communication.Domain.Entities;

namespace Hamoola.Communication.Application.Interfaces;

public interface INotificationStore
{
    Task<(InAppNotification Notification, bool WasDeduplicated)> AddIdempotentAsync(
        InAppNotification notification,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<InAppNotification> Items, int TotalCount, int UnreadCount)> GetPagedAsync(
        Guid recipientUserId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<int> GetUnreadCountAsync(
        Guid recipientUserId,
        CancellationToken cancellationToken = default);

    Task<bool> MarkAsReadAsync(
        Guid recipientUserId,
        Guid notificationId,
        DateTimeOffset readAtUtc,
        CancellationToken cancellationToken = default);

    Task<int> MarkAllAsReadAsync(
        Guid recipientUserId,
        DateTimeOffset readAtUtc,
        CancellationToken cancellationToken = default);
}
