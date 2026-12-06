using Hamoola.BuildingBlocks.Contracts.Communication;
using Hamoola.Communication.Application.DTOs;
using Hamoola.Communication.Application.Interfaces;
using Hamoola.Communication.Domain.Entities;

namespace Hamoola.Communication.Infrastructure.Services;

public sealed class NotificationCenterService : INotificationCenterService, INotificationDispatchCoordinator
{
    private readonly INotificationStore _store;
    private readonly TimeProvider _timeProvider;

    public NotificationCenterService(
        INotificationStore store,
        TimeProvider timeProvider)
    {
        _store = store;
        _timeProvider = timeProvider;
    }

    public async Task<DispatchInAppNotificationResult> DispatchAsync(
        DispatchInAppNotificationRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (request.RecipientUserId == Guid.Empty)
        {
            throw new ArgumentException("RecipientUserId cannot be empty.", nameof(request));
        }

        if (string.IsNullOrWhiteSpace(request.EventType))
        {
            throw new ArgumentException("EventType cannot be empty.", nameof(request));
        }

        if (string.IsNullOrWhiteSpace(request.Title))
        {
            throw new ArgumentException("Title cannot be empty.", nameof(request));
        }

        if (string.IsNullOrWhiteSpace(request.Message))
        {
            throw new ArgumentException("Message cannot be empty.", nameof(request));
        }

        var idempotencyKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
            ? Guid.NewGuid().ToString("N")
            : request.IdempotencyKey.Trim();

        var entity = new InAppNotification
        {
            RecipientUserId = request.RecipientUserId,
            EventType = request.EventType.Trim(),
            Title = request.Title.Trim(),
            Message = request.Message.Trim(),
            ReferenceId = request.ReferenceId,
            ReferenceType = string.IsNullOrWhiteSpace(request.ReferenceType) ? null : request.ReferenceType.Trim(),
            IdempotencyKey = idempotencyKey,
            IsRead = false,
            CreatedAtUtc = _timeProvider.GetUtcNow()
        };

        var (saved, deduplicated) = await _store.AddIdempotentAsync(entity, cancellationToken);
        return new DispatchInAppNotificationResult(true, saved.Id, deduplicated);
    }

    public async Task<PaginatedNotificationsDto> GetUserNotificationsAsync(
        Guid userId,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var normalizedPage = page < 1 ? 1 : page;
        var normalizedPageSize = Math.Clamp(pageSize, 1, 100);

        var (items, totalCount, unreadCount) = await _store.GetPagedAsync(
            userId,
            normalizedPage,
            normalizedPageSize,
            cancellationToken);

        var dtos = items
            .Select(x => new InAppNotificationDto(
                x.Id,
                x.EventType,
                x.Title,
                x.Message,
                x.ReferenceId,
                x.ReferenceType,
                x.IsRead,
                x.ReadAtUtc,
                x.CreatedAtUtc))
            .ToArray();

        return new PaginatedNotificationsDto(
            dtos,
            normalizedPage,
            normalizedPageSize,
            totalCount,
            unreadCount);
    }

    public async Task<UnreadNotificationsCountDto> GetUnreadCountAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var count = await _store.GetUnreadCountAsync(userId, cancellationToken);
        return new UnreadNotificationsCountDto(count);
    }

    public Task<bool> MarkAsReadAsync(
        Guid userId,
        Guid notificationId,
        CancellationToken cancellationToken = default)
    {
        return _store.MarkAsReadAsync(
            userId,
            notificationId,
            _timeProvider.GetUtcNow(),
            cancellationToken);
    }

    public async Task<MarkAllNotificationsReadDto> MarkAllAsReadAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var markedCount = await _store.MarkAllAsReadAsync(
            userId,
            _timeProvider.GetUtcNow(),
            cancellationToken);

        return new MarkAllNotificationsReadDto(markedCount);
    }
}
