namespace Hamoola.Modules.Notifications.Domain;

internal sealed class InAppNotification
{
    public Guid NotificationId { get; private set; }
    public string PortalScope { get; private set; } = string.Empty;
    public Guid? RecipientAccountId { get; private set; }
    public Guid? RecipientStaffId { get; private set; }
    public string? TargetStaffRole { get; private set; }
    public string Category { get; private set; } = string.Empty;
    public string Severity { get; private set; } = string.Empty;
    public string EventCode { get; private set; } = string.Empty;
    public string TitleAr { get; private set; } = string.Empty;
    public string TitleEn { get; private set; } = string.Empty;
    public string BodyAr { get; private set; } = string.Empty;
    public string BodyEn { get; private set; } = string.Empty;
    public string? ActionRoute { get; private set; }
    public string? EntityType { get; private set; }
    public Guid? EntityId { get; private set; }
    public string? DedupeKey { get; private set; }
    public string MetadataJson { get; private set; } = "{}";
    public bool IsRead { get; private set; }
    public DateTimeOffset? ReadAtUtc { get; private set; }
    public DateTimeOffset? ArchivedAtUtc { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    private InAppNotification() { }

    public static InAppNotification Create(
        Guid notificationId,
        string portalScope,
        Guid? recipientAccountId,
        Guid? recipientStaffId,
        string? targetStaffRole,
        string category,
        string severity,
        string eventCode,
        string titleAr,
        string titleEn,
        string bodyAr,
        string bodyEn,
        string? actionRoute,
        string? entityType,
        Guid? entityId,
        string? dedupeKey,
        string? metadataJson,
        DateTimeOffset createdAtUtc)
    {
        return new InAppNotification
        {
            NotificationId = notificationId == Guid.Empty ? Guid.CreateVersion7() : notificationId,
            PortalScope = portalScope.Trim(),
            RecipientAccountId = recipientAccountId,
            RecipientStaffId = recipientStaffId,
            TargetStaffRole = string.IsNullOrWhiteSpace(targetStaffRole) ? null : targetStaffRole.Trim(),
            Category = category.Trim(),
            Severity = severity.Trim(),
            EventCode = eventCode.Trim(),
            TitleAr = titleAr.Trim(),
            TitleEn = titleEn.Trim(),
            BodyAr = bodyAr.Trim(),
            BodyEn = bodyEn.Trim(),
            ActionRoute = string.IsNullOrWhiteSpace(actionRoute) ? null : actionRoute.Trim(),
            EntityType = string.IsNullOrWhiteSpace(entityType) ? null : entityType.Trim(),
            EntityId = entityId,
            DedupeKey = string.IsNullOrWhiteSpace(dedupeKey) ? null : dedupeKey.Trim(),
            MetadataJson = string.IsNullOrWhiteSpace(metadataJson) ? "{}" : metadataJson.Trim(),
            IsRead = false,
            ReadAtUtc = null,
            ArchivedAtUtc = null,
            CreatedAtUtc = createdAtUtc,
        };
    }

    public void MarkRead(DateTimeOffset nowUtc)
    {
        if (IsRead) return;
        IsRead = true;
        ReadAtUtc = nowUtc;
    }

    public void MarkUnread()
    {
        IsRead = false;
        ReadAtUtc = null;
    }
}
