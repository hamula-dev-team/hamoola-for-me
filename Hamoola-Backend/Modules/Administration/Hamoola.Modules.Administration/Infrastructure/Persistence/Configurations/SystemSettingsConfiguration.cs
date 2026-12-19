using Hamoola.Modules.Administration.Domain.Governance;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class SystemSettingConfiguration : IEntityTypeConfiguration<SystemSetting>
{
    public void Configure(EntityTypeBuilder<SystemSetting> builder)
    {
        builder.ToTable("system_settings");
        builder.HasKey(x => x.SettingsId);
        builder.HasAlternateKey(x => x.SettingsVersion);

        builder.Property(x => x.SettingsId).HasColumnName("settings_id").ValueGeneratedNever();
        builder.Property(x => x.SettingsVersion).HasColumnName("settings_version").IsRequired();
        builder.Property(x => x.IsCurrent).HasColumnName("is_current").IsRequired();
        builder.Property(x => x.EffectiveFromUtc).HasColumnName("effective_from_utc").IsRequired();
        builder.Property(x => x.LateReversalCompensationRate)
            .HasColumnName("late_reversal_compensation_rate")
            .HasPrecision(5, 4)
            .IsRequired();
        builder.Property(x => x.ChangeReason).HasColumnName("change_reason").IsRequired();
        builder.Property(x => x.CreatedByActorUserId).HasColumnName("created_by_actor_user_id").IsRequired();
        builder.Property(x => x.CreatedByRole).HasColumnName("created_by_role").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
    }
}

internal sealed class SystemSettingsAuditLogConfiguration : IEntityTypeConfiguration<SystemSettingsAuditLog>
{
    public void Configure(EntityTypeBuilder<SystemSettingsAuditLog> builder)
    {
        builder.ToTable("system_settings_audit_log");
        builder.HasKey(x => x.AuditId);

        builder.Property(x => x.AuditId).HasColumnName("audit_id").ValueGeneratedNever();
        builder.Property(x => x.SettingsVersion).HasColumnName("settings_version").IsRequired();
        builder.Property(x => x.PreviousSettingsVersion).HasColumnName("previous_settings_version");
        builder.Property(x => x.ChangedFields).HasColumnName("changed_fields").HasColumnType("text[]").IsRequired();
        builder.Property(x => x.PreviousSnapshotJson).HasColumnName("previous_snapshot_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.NewSnapshotJson).HasColumnName("new_snapshot_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.ChangeReason).HasColumnName("change_reason").IsRequired();
        builder.Property(x => x.ChangedByActorUserId).HasColumnName("changed_by_actor_user_id").IsRequired();
        builder.Property(x => x.ChangedByRole).HasColumnName("changed_by_role").IsRequired();
        builder.Property(x => x.ChangedAtUtc).HasColumnName("changed_at_utc").IsRequired();
    }
}
