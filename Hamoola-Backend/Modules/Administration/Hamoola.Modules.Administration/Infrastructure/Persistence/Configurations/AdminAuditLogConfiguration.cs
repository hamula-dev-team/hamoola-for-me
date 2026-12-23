using Hamoola.Modules.Administration.Domain.Catalogs;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class AdminAuditLogConfiguration : IEntityTypeConfiguration<AdminAuditLog>
{
    public void Configure(EntityTypeBuilder<AdminAuditLog> builder)
    {
        builder.ToTable("admin_audit_log");
        builder.HasKey(x => x.AuditId);

        builder.Property(x => x.AuditId).HasColumnName("audit_id").ValueGeneratedNever();
        builder.Property(x => x.ModuleArea).HasColumnName("module_area").IsRequired();
        builder.Property(x => x.TargetEntityType).HasColumnName("target_entity_type").IsRequired();
        builder.Property(x => x.TargetEntityId).HasColumnName("target_entity_id").IsRequired();
        builder.Property(x => x.ActionCode).HasColumnName("action_code").IsRequired();
        builder.Property(x => x.Summary).HasColumnName("summary").IsRequired();
        builder.Property(x => x.Reason).HasColumnName("reason");
        builder.Property(x => x.PreviousStateJson).HasColumnName("previous_state_json").HasColumnType("jsonb");
        builder.Property(x => x.NewStateJson).HasColumnName("new_state_json").HasColumnType("jsonb");
        builder.Property(x => x.ActorUserId).HasColumnName("actor_user_id").IsRequired();
        builder.Property(x => x.ActorRole).HasColumnName("actor_role").IsRequired();
        builder.Property(x => x.CorrelationId).HasColumnName("correlation_id");
        builder.Property(x => x.OccurredAtUtc).HasColumnName("occurred_at_utc").IsRequired();
    }
}
