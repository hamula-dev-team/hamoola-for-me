using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportCompanyLicenseDraftDocumentConfiguration : IEntityTypeConfiguration<TransportCompanyLicenseDraftDocument>
{
    public void Configure(EntityTypeBuilder<TransportCompanyLicenseDraftDocument> builder)
    {
        builder.ToTable("transport_company_license_draft_documents", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.LicenseDraftId).HasColumnName("license_draft_id").IsRequired();
        builder.Property(x => x.DocumentId).HasColumnName("document_id").IsRequired();

        builder.Property(x => x.DocumentRole)
            .HasColumnName("document_role")
            .HasConversion<int>()
            .HasDefaultValue(LicenseDocumentRole.PrimaryCertificate)
            .IsRequired();

        builder.Property(x => x.SupersededDocumentId).HasColumnName("superseded_document_id");
        builder.Property(x => x.ReplacementReason).HasColumnName("replacement_reason");
        builder.Property(x => x.IsCurrentCertificate).HasColumnName("is_current_certificate").HasDefaultValue(true).IsRequired();
        builder.Property(x => x.UploadedAtUtc).HasColumnName("uploaded_at_utc").IsRequired();

        builder.HasIndex(x => x.LicenseDraftId).HasDatabaseName("ix_license_draft_docs_draft_id");

        // Unique partial index for primary certificate: at most one current certificate per draft
        builder.HasIndex(x => x.LicenseDraftId)
            .HasDatabaseName("uq_single_current_primary_certificate_per_draft")
            .IsUnique()
            .HasFilter("document_role = 1 AND is_current_certificate = true");

        builder.HasOne(x => x.Draft)
            .WithMany(d => d.DraftDocuments)
            .HasForeignKey(x => x.LicenseDraftId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Document)
            .WithMany()
            .HasForeignKey(x => x.DocumentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.SupersededDocument)
            .WithMany()
            .HasForeignKey(x => x.SupersededDocumentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

