using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportCompanyLicenseVersionDocumentConfiguration : IEntityTypeConfiguration<TransportCompanyLicenseVersionDocument>
{
    public void Configure(EntityTypeBuilder<TransportCompanyLicenseVersionDocument> builder)
    {
        builder.ToTable("transport_company_license_version_documents", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.LicenseVersionId).HasColumnName("license_version_id").IsRequired();
        builder.Property(x => x.DocumentId).HasColumnName("document_id").IsRequired();

        builder.Property(x => x.DocumentRole)
            .HasColumnName("document_role")
            .HasConversion<int>()
            .HasDefaultValue(LicenseDocumentRole.PrimaryCertificate)
            .IsRequired();

        builder.Property(x => x.FrozenAtUtc).HasColumnName("frozen_at_utc").IsRequired();

        builder.HasIndex(x => new { x.LicenseVersionId, x.DocumentId })
            .HasDatabaseName("uq_company_license_version_document")
            .IsUnique();

        builder.HasOne(x => x.Version)
            .WithMany(v => v.VersionDocuments)
            .HasForeignKey(x => x.LicenseVersionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Document)
            .WithMany()
            .HasForeignKey(x => x.DocumentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

