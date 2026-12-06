using System.Collections.Concurrent;
using Hamoola.Communication.Application.Interfaces;
using Hamoola.Communication.Domain.Entities;

namespace Hamoola.Communication.Infrastructure.Stores;

public sealed class InMemoryNotificationStore : INotificationStore
{
    private readonly ConcurrentDictionary<Guid, InAppNotification> _notifications = new();
    private readonly object _dedupLock = new();

    public Task<(InAppNotification Notification, bool WasDeduplicated)> AddIdempotentAsync(
        InAppNotification notification,
        CancellationToken cancellationToken = default)
    {
        lock (_dedupLock)
        {
            var existing = _notifications.Values.FirstOrDefault(
                x => x.RecipientUserId == notification.RecipientUserId
                    && string.Equals(x.IdempotencyKey, notification.IdempotencyKey, StringComparison.Ordinal));

            if (existing is not null)
            {
                return Task.FromResult((existing, true));
            }

            _notifications[notification.Id] = notification;
            return Task.FromResult((notification, false));
        }
    }

    public Task<(IReadOnlyList<InAppNotification> Items, int TotalCount, int UnreadCount)> GetPagedAsync(
        Guid recipientUserId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var matching = _notifications.Values
            .Where(x => x.RecipientUserId == recipientUserId)
            .OrderByDescending(x => x.CreatedAtUtc)
            .ToList();

        var unreadCount = matching.Count(x => !x.IsRead);
        var items = matching
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToList();

        return Task.FromResult(((IReadOnlyList<InAppNotification>)items, matching.Count, unreadCount));
    }

    public Task<int> GetUnreadCountAsync(
        Guid recipientUserId,
        CancellationToken cancellationToken = default)
    {
        var count = _notifications.Values.Count(x => x.RecipientUserId == recipientUserId && !x.IsRead);
        return Task.FromResult(count);
    }

    public Task<bool> MarkAsReadAsync(
        Guid recipientUserId,
        Guid notificationId,
        DateTimeOffset readAtUtc,
        CancellationToken cancellationToken = default)
    {
        if (!_notifications.TryGetValue(notificationId, out var entity) || entity.RecipientUserId != recipientUserId)
        {
            return Task.FromResult(false);
        }

        if (!entity.IsRead)
        {
            entity.IsRead = true;
            entity.ReadAtUtc = readAtUtc;
        }

        return Task.FromResult(true);
    }

    public Task<int> MarkAllAsReadAsync(
        Guid recipientUserId,
        DateTimeOffset readAtUtc,
        CancellationToken cancellationToken = default)
    {
        var count = 0;
        foreach (var item in _notifications.Values.Where(x => x.RecipientUserId == recipientUserId && !x.IsRead))
        {
            item.IsRead = true;
            item.ReadAtUtc = readAtUtc;
            count++;
        }

        return Task.FromResult(count);
    }
}
