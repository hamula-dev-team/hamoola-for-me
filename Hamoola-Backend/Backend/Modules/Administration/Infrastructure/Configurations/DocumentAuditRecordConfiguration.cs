using Hamoola.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Administration.Infrastructure.Configurations;

public sealed class DocumentAuditRecordConfiguration : IEntityTypeConfiguration<DocumentAuditRecord>
{
    public void Configure(EntityTypeBuilder<DocumentAuditRecord> builder)
    {
        builder.ToTable("document_audit_records", "administration");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");

        builder.Property(x => x.CaseId).HasColumnName("case_id").IsRequired();
        builder.HasIndex(x => x.CaseId).HasDatabaseName("ix_document_audit_records_case_id");

        builder.Property(x => x.DocumentId).HasColumnName("document_id").IsRequired();
        builder.HasIndex(x => x.DocumentId).HasDatabaseName("ix_document_audit_records_document_id");

        builder.Property(x => x.ReviewerId).HasColumnName("reviewer_id").IsRequired();
        builder.HasIndex(x => x.ReviewerId).HasDatabaseName("ix_document_audit_records_reviewer_id");

        builder.HasIndex(x => new { x.CaseId, x.DocumentId })
            .IsUnique()
            .HasDatabaseName("ix_document_audit_records_case_id_document_id");

        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.ReasonCode).HasColumnName("reason_code").HasMaxLength(100);
        builder.Property(x => x.ReviewerNotes).HasColumnName("reviewer_notes").HasMaxLength(1000);
        builder.Property(x => x.AuditedAtUtc).HasColumnName("audited_at_utc").IsRequired();
    }
}

