using Hamoola.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Administration.Infrastructure.Configurations;

public sealed class AdminOverrideOperationConfiguration : IEntityTypeConfiguration<AdminOverrideOperation>
{
    public void Configure(EntityTypeBuilder<AdminOverrideOperation> builder)
    {
        builder.ToTable("admin_override_operations", "administration");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");

        builder.Property(x => x.CaseId).HasColumnName("case_id").IsRequired();
        builder.HasIndex(x => x.CaseId).HasDatabaseName("ix_admin_override_operations_case_id");

        builder.Property(x => x.SuperAdminId).HasColumnName("super_admin_id").IsRequired();
        builder.HasIndex(x => x.SuperAdminId).HasDatabaseName("ix_admin_override_operations_super_admin_id");

        builder.Property(x => x.SuperAdminName).HasColumnName("super_admin_name").HasMaxLength(200).IsRequired();

        builder.Property(x => x.OperationType)
            .HasColumnName("operation_type")
            .HasConversion<string>()
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.Justification).HasColumnName("justification").HasMaxLength(1000).IsRequired();
        builder.Property(x => x.DetailsPayload).HasColumnName("details_payload").HasColumnType("text");
        builder.Property(x => x.ExecutedAtUtc).HasColumnName("executed_at_utc").IsRequired();
    }
}

