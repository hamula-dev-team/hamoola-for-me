using Hamoola.Modules.Notifications.Domain;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Notifications.Application.Abstractions;

internal interface INotificationsDbContext
{
    DbSet<InAppNotification> InAppNotifications { get; }
    DbSet<StaffBroadcastRead> StaffBroadcastReads { get; }
    DbSet<NotificationPreference> NotificationPreferences { get; }
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}
