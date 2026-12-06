using Hamoola.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Administration.Infrastructure.Configurations;

public sealed class AdminAuditLogConfiguration : IEntityTypeConfiguration<AdminAuditLog>
{
    public void Configure(EntityTypeBuilder<AdminAuditLog> builder)
    {
        builder.ToTable("admin_audit_logs", "administration");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");

        builder.Property(x => x.PerformedByUserId).HasColumnName("performed_by_user_id").IsRequired();
        builder.HasIndex(x => x.PerformedByUserId).HasDatabaseName("ix_admin_audit_logs_performed_by_user_id");

        builder.Property(x => x.PerformedByRole).HasColumnName("performed_by_role").HasMaxLength(100).IsRequired();

        builder.Property(x => x.Action).HasColumnName("action").HasMaxLength(100).IsRequired();
        builder.HasIndex(x => x.Action).HasDatabaseName("ix_admin_audit_logs_action");

        builder.Property(x => x.TargetType).HasColumnName("target_type").HasMaxLength(100).IsRequired();
        builder.Property(x => x.TargetId).HasColumnName("target_id").HasMaxLength(100);
        builder.Property(x => x.Details).HasColumnName("details").HasMaxLength(2000);
        builder.Property(x => x.MetadataJson).HasColumnName("metadata_json").HasColumnType("text");
        builder.Property(x => x.IpAddress).HasColumnName("ip_address").HasMaxLength(50).IsRequired();

        builder.Property(x => x.Severity)
            .HasColumnName("severity")
            .HasConversion<string>()
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.TimestampUtc).HasColumnName("timestamp_utc").IsRequired();
        builder.HasIndex(x => x.TimestampUtc).HasDatabaseName("ix_admin_audit_logs_timestamp_utc");
    }
}

