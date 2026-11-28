using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportLicenseAuthorityAuditLogConfiguration : IEntityTypeConfiguration<TransportLicenseAuthorityAuditLog>
{
    public void Configure(EntityTypeBuilder<TransportLicenseAuthorityAuditLog> builder)
    {
        builder.ToTable("transport_license_authority_audit_logs", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.IssuingAuthorityId).HasColumnName("issuing_authority_id").IsRequired();
        builder.HasIndex(x => x.IssuingAuthorityId).HasDatabaseName("ix_transport_license_authority_audit_logs_authority_id");

        builder.Property(x => x.ActionType).HasColumnName("action_type").HasMaxLength(50).IsRequired();
        builder.Property(x => x.AdminUserId).HasColumnName("admin_user_id").IsRequired();
        builder.Property(x => x.LegalReason).HasColumnName("legal_reason").HasMaxLength(500).IsRequired();
        builder.Property(x => x.BeforeStateJson).HasColumnName("before_state_json").HasColumnType("jsonb");
        builder.Property(x => x.AfterStateJson).HasColumnName("after_state_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.OccurredAtUtc).HasColumnName("occurred_at_utc").IsRequired();

        builder.HasOne(x => x.IssuingAuthority)
            .WithMany(a => a.AuditLogs)
            .HasForeignKey(x => x.IssuingAuthorityId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

