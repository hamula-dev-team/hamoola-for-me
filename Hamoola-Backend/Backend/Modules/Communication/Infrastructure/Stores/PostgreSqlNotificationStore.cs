using Hamoola.Communication.Application.Interfaces;
using Hamoola.Communication.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Communication.Infrastructure.Stores;

public sealed class PostgreSqlNotificationStore : INotificationStore
{
    private readonly CommunicationDbContext _dbContext;

    public PostgreSqlNotificationStore(CommunicationDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<(InAppNotification Notification, bool WasDeduplicated)> AddIdempotentAsync(
        InAppNotification notification,
        CancellationToken cancellationToken = default)
    {
        var existing = await _dbContext.InAppNotifications
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.RecipientUserId == notification.RecipientUserId
                    && x.IdempotencyKey == notification.IdempotencyKey,
                cancellationToken);

        if (existing is not null)
        {
            return (existing, true);
        }

        _dbContext.InAppNotifications.Add(notification);
        try
        {
            await _dbContext.SaveChangesAsync(cancellationToken);
            return (notification, false);
        }
        catch (DbUpdateException)
        {
            _dbContext.Entry(notification).State = EntityState.Detached;
            var concurrentExisting = await _dbContext.InAppNotifications
                .AsNoTracking()
                .FirstOrDefaultAsync(
                    x => x.RecipientUserId == notification.RecipientUserId
                        && x.IdempotencyKey == notification.IdempotencyKey,
                    cancellationToken);

            if (concurrentExisting is not null)
            {
                return (concurrentExisting, true);
            }

            throw;
        }
    }

    public async Task<(IReadOnlyList<InAppNotification> Items, int TotalCount, int UnreadCount)> GetPagedAsync(
        Guid recipientUserId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _dbContext.InAppNotifications
            .AsNoTracking()
            .Where(x => x.RecipientUserId == recipientUserId);

        var totalCount = await query.CountAsync(cancellationToken);
        var unreadCount = await query.CountAsync(x => !x.IsRead, cancellationToken);
        var items = await query
            .OrderByDescending(x => x.CreatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount, unreadCount);
    }

    public Task<int> GetUnreadCountAsync(
        Guid recipientUserId,
        CancellationToken cancellationToken = default)
    {
        return _dbContext.InAppNotifications
            .AsNoTracking()
            .CountAsync(x => x.RecipientUserId == recipientUserId && !x.IsRead, cancellationToken);
    }

    public async Task<bool> MarkAsReadAsync(
        Guid recipientUserId,
        Guid notificationId,
        DateTimeOffset readAtUtc,
        CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.InAppNotifications
            .FirstOrDefaultAsync(
                x => x.Id == notificationId && x.RecipientUserId == recipientUserId,
                cancellationToken);

        if (entity is null)
        {
            return false;
        }

        if (!entity.IsRead)
        {
            entity.IsRead = true;
            entity.ReadAtUtc = readAtUtc;
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        return true;
    }

    public async Task<int> MarkAllAsReadAsync(
        Guid recipientUserId,
        DateTimeOffset readAtUtc,
        CancellationToken cancellationToken = default)
    {
        var unread = await _dbContext.InAppNotifications
            .Where(x => x.RecipientUserId == recipientUserId && !x.IsRead)
            .ToListAsync(cancellationToken);

        if (unread.Count == 0)
        {
            return 0;
        }

        foreach (var item in unread)
        {
            item.IsRead = true;
            item.ReadAtUtc = readAtUtc;
        }

        await _dbContext.SaveChangesAsync(cancellationToken);
        return unread.Count;
    }
}
