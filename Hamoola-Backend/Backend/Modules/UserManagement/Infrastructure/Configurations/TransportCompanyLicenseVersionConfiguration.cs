using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportCompanyLicenseVersionConfiguration : IEntityTypeConfiguration<TransportCompanyLicenseVersion>
{
    public void Configure(EntityTypeBuilder<TransportCompanyLicenseVersion> builder)
    {
        builder.ToTable("transport_company_license_versions", "user_management", t =>
        {
            t.HasCheckConstraint(
                "chk_company_license_version_validity_consistency",
                "effective_from IS NOT NULL AND (" +
                "(is_indefinite = false AND effective_to IS NOT NULL AND effective_to >= effective_from AND (is_legacy_record = true OR (official_document_expiry_date IS NOT NULL AND effective_to <= official_document_expiry_date))) OR " +
                "(is_indefinite = true AND is_legacy_record = false AND effective_to IS NULL AND official_document_expiry_date IS NULL))");

            t.HasCheckConstraint(
                "chk_company_license_version_legacy_guard",
                "is_legacy_record = false OR (is_indefinite = false AND official_document_expiry_date IS NULL)");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.TransportCompanyLicenseId).HasColumnName("transport_company_license_id").IsRequired();
        builder.Property(x => x.TransportCompanyProfileId).HasColumnName("transport_company_profile_id").IsRequired();

        builder.Property(x => x.ActivityKind)
            .HasColumnName("activity_kind")
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.IsCurrent).HasColumnName("is_current").HasDefaultValue(true).IsRequired();
        builder.Property(x => x.VersionNumber).HasColumnName("version_number").IsRequired();

        builder.Property(x => x.EffectiveFrom).HasColumnName("effective_from").IsRequired();
        builder.Property(x => x.EffectiveTo).HasColumnName("effective_to");
        builder.Property(x => x.IsIndefinite).HasColumnName("is_indefinite").HasDefaultValue(false).IsRequired();
        builder.Property(x => x.OfficialDocumentExpiryDate).HasColumnName("official_document_expiry_date");

        builder.Property(x => x.TransportLicenseNumber).HasColumnName("transport_license_number").HasMaxLength(100).IsRequired();
        builder.Property(x => x.GeographicScopeType)
            .HasColumnName("geographic_scope_type")
            .HasConversion<int>()
            .HasDefaultValue(GeographicScopeType.National)
            .IsRequired();

        builder.Property(x => x.AuthorizedGovernorates)
            .HasColumnName("authorized_governorates")
            .HasColumnType("text[]");

        builder.Property(x => x.ApprovedLicenseDocumentId).HasColumnName("approved_license_document_id").IsRequired();
        builder.Property(x => x.IsLegacyRecord).HasColumnName("is_legacy_record").HasDefaultValue(false).IsRequired();
        builder.Property(x => x.SourceVerificationRequestId).HasColumnName("source_verification_request_id");
        builder.Property(x => x.SourceDraftId).HasColumnName("source_draft_id");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();

        builder.HasIndex(x => new { x.TransportCompanyLicenseId, x.VersionNumber })
            .HasDatabaseName("ix_company_license_versions_license_version")
            .IsUnique();

        builder.HasIndex(x => x.SourceVerificationRequestId)
            .HasDatabaseName("uq_company_license_version_source_request")
            .IsUnique()
            .HasFilter("source_verification_request_id IS NOT NULL");

        builder.HasIndex(x => x.SourceDraftId)
            .HasDatabaseName("uq_company_license_version_source_draft")
            .IsUnique()
            .HasFilter("source_draft_id IS NOT NULL");

        builder.HasOne(x => x.License)
            .WithMany(l => l.Versions)
            .HasForeignKey(x => x.TransportCompanyLicenseId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Profile)
            .WithMany()
            .HasForeignKey(x => x.TransportCompanyProfileId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.ApprovedLicenseDocument)
            .WithMany()
            .HasForeignKey(x => x.ApprovedLicenseDocumentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

