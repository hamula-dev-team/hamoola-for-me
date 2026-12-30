namespace Hamoola.Modules.Notifications.Domain;

internal sealed class StaffBroadcastRead
{
    public Guid NotificationId { get; private set; }
    public Guid StaffId { get; private set; }
    public DateTimeOffset ReadAtUtc { get; private set; }

    private StaffBroadcastRead() { }

    public static StaffBroadcastRead Create(Guid notificationId, Guid staffId, DateTimeOffset readAtUtc)
        => new()
        {
            NotificationId = notificationId,
            StaffId = staffId,
            ReadAtUtc = readAtUtc,
        };
}
