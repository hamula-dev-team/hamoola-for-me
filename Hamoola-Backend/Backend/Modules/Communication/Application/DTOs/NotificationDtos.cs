namespace Hamoola.Communication.Application.DTOs;

public sealed record InAppNotificationDto(
    Guid Id,
    string EventType,
    string Title,
    string Message,
    Guid? ReferenceId,
    string? ReferenceType,
    bool IsRead,
    DateTimeOffset? ReadAtUtc,
    DateTimeOffset CreatedAtUtc);

public sealed record PaginatedNotificationsDto(
    IReadOnlyList<InAppNotificationDto> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int UnreadCount);

public sealed record UnreadNotificationsCountDto(int UnreadCount);

public sealed record MarkAllNotificationsReadDto(int MarkedCount);
