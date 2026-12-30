namespace Hamoola.Modules.Notifications.Domain;

internal sealed class NotificationPreference
{
    public Guid PreferenceId { get; private set; }
    public string PortalScope { get; private set; } = string.Empty;
    public string OwnerType { get; private set; } = string.Empty;
    public Guid OwnerId { get; private set; }
    public string Category { get; private set; } = string.Empty;
    public bool InAppEnabled { get; private set; } = true;
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    private NotificationPreference() { }

    public static NotificationPreference Create(
        string portalScope,
        string ownerType,
        Guid ownerId,
        string category,
        bool inAppEnabled,
        DateTimeOffset nowUtc)
        => new()
        {
            PreferenceId = Guid.CreateVersion7(),
            PortalScope = portalScope,
            OwnerType = ownerType,
            OwnerId = ownerId,
            Category = category,
            InAppEnabled = inAppEnabled,
            UpdatedAtUtc = nowUtc,
        };

    public void SetEnabled(bool enabled, DateTimeOffset nowUtc)
    {
        InAppEnabled = enabled;
        UpdatedAtUtc = nowUtc;
    }
}
