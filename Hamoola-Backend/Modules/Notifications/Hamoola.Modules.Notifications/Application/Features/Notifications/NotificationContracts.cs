namespace Hamoola.Modules.Notifications.Application.Features.Notifications;

public sealed record NotificationUnreadSummaryDto(
    int TotalUnread,
    int CriticalUnread,
    DateTimeOffset? LatestCreatedAtUtc);

public sealed record InAppNotificationDto(
    Guid NotificationId,
    string PortalScope,
    string Category,
    string Severity,
    string EventCode,
    string TitleAr,
    string TitleEn,
    string BodyAr,
    string BodyEn,
    string? ActionRoute,
    string? EntityType,
    Guid? EntityId,
    bool IsRead,
    DateTimeOffset? ReadAtUtc,
    DateTimeOffset CreatedAtUtc);

public sealed record NotificationPreferenceItemDto(
    string Category,
    bool InAppEnabled,
    bool IsMandatoryLocked);

public sealed record UpdateNotificationPreferenceRequest(
    string Category,
    bool InAppEnabled);

public sealed record MarkAllReadRequest(
    string? Category = null);

public sealed record MarkAllReadResultDto(
    int MarkedCount);
