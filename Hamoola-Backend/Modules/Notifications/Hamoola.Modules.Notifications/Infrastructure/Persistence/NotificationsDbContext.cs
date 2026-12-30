using Hamoola.Modules.Notifications.Application.Abstractions;
using Hamoola.Modules.Notifications.Domain;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Notifications.Infrastructure.Persistence;

internal sealed class NotificationsDbContext(DbContextOptions<NotificationsDbContext> options)
    : DbContext(options), INotificationsDbContext
{
    public const string SchemaName = "notifications";

    public DbSet<InAppNotification> InAppNotifications => Set<InAppNotification>();
    public DbSet<StaffBroadcastRead> StaffBroadcastReads => Set<StaffBroadcastRead>();
    public DbSet<NotificationPreference> NotificationPreferences => Set<NotificationPreference>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(SchemaName);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(NotificationsDbContext).Assembly);
    }
}
