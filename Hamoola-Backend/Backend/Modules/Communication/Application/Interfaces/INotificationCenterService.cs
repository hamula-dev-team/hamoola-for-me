using Hamoola.Communication.Application.DTOs;

namespace Hamoola.Communication.Application.Interfaces;

public interface INotificationCenterService
{
    Task<PaginatedNotificationsDto> GetUserNotificationsAsync(
        Guid userId,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default);

    Task<UnreadNotificationsCountDto> GetUnreadCountAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<bool> MarkAsReadAsync(
        Guid userId,
        Guid notificationId,
        CancellationToken cancellationToken = default);

    Task<MarkAllNotificationsReadDto> MarkAllAsReadAsync(
        Guid userId,
        CancellationToken cancellationToken = default);
}
