using Hamoola.Modules.Notifications.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Notifications.Infrastructure.Persistence.Configurations;

internal sealed class InAppNotificationConfiguration : IEntityTypeConfiguration<InAppNotification>
{
    public void Configure(EntityTypeBuilder<InAppNotification> builder)
    {
        builder.ToTable("in_app_notifications", NotificationsDbContext.SchemaName);
        builder.HasKey(x => x.NotificationId);
        builder.Property(x => x.NotificationId).HasColumnName("notification_id").HasDefaultValueSql("uuidv7()");
        builder.Property(x => x.PortalScope).HasColumnName("portal_scope").IsRequired();
        builder.Property(x => x.RecipientAccountId).HasColumnName("recipient_account_id");
        builder.Property(x => x.RecipientStaffId).HasColumnName("recipient_staff_id");
        builder.Property(x => x.TargetStaffRole).HasColumnName("target_staff_role");
        builder.Property(x => x.Category).HasColumnName("category").IsRequired();
        builder.Property(x => x.Severity).HasColumnName("severity").IsRequired();
        builder.Property(x => x.EventCode).HasColumnName("event_code").IsRequired();
        builder.Property(x => x.TitleAr).HasColumnName("title_ar").IsRequired();
        builder.Property(x => x.TitleEn).HasColumnName("title_en").IsRequired();
        builder.Property(x => x.BodyAr).HasColumnName("body_ar").IsRequired();
        builder.Property(x => x.BodyEn).HasColumnName("body_en").IsRequired();
        builder.Property(x => x.ActionRoute).HasColumnName("action_route");
        builder.Property(x => x.EntityType).HasColumnName("entity_type");
        builder.Property(x => x.EntityId).HasColumnName("entity_id");
        builder.Property(x => x.DedupeKey).HasColumnName("dedupe_key");
        builder.Property(x => x.MetadataJson).HasColumnName("metadata_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.IsRead).HasColumnName("is_read").IsRequired();
        builder.Property(x => x.ReadAtUtc).HasColumnName("read_at_utc");
        builder.Property(x => x.ArchivedAtUtc).HasColumnName("archived_at_utc");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
    }
}

internal sealed class StaffBroadcastReadConfiguration : IEntityTypeConfiguration<StaffBroadcastRead>
{
    public void Configure(EntityTypeBuilder<StaffBroadcastRead> builder)
    {
        builder.ToTable("staff_broadcast_reads", NotificationsDbContext.SchemaName);
        builder.HasKey(x => new { x.NotificationId, x.StaffId });
        builder.Property(x => x.NotificationId).HasColumnName("notification_id");
        builder.Property(x => x.StaffId).HasColumnName("staff_id");
        builder.Property(x => x.ReadAtUtc).HasColumnName("read_at_utc").IsRequired();
    }
}

internal sealed class NotificationPreferenceConfiguration : IEntityTypeConfiguration<NotificationPreference>
{
    public void Configure(EntityTypeBuilder<NotificationPreference> builder)
    {
        builder.ToTable("notification_preferences", NotificationsDbContext.SchemaName);
        builder.HasKey(x => x.PreferenceId);
        builder.Property(x => x.PreferenceId).HasColumnName("preference_id").HasDefaultValueSql("uuidv7()");
        builder.Property(x => x.PortalScope).HasColumnName("portal_scope").IsRequired();
        builder.Property(x => x.OwnerType).HasColumnName("owner_type").IsRequired();
        builder.Property(x => x.OwnerId).HasColumnName("owner_id").IsRequired();
        builder.Property(x => x.Category).HasColumnName("category").IsRequired();
        builder.Property(x => x.InAppEnabled).HasColumnName("in_app_enabled").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}
