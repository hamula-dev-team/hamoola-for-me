using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportCompanyLicenseDraftConfiguration : IEntityTypeConfiguration<TransportCompanyLicenseDraft>
{
    public void Configure(EntityTypeBuilder<TransportCompanyLicenseDraft> builder)
    {
        builder.ToTable("transport_company_license_drafts", "user_management", t =>
        {
            t.HasCheckConstraint(
                "chk_company_license_draft_validity_consistency",
                "(draft_status IN (1, 3)) OR (" +
                "draft_status IN (2, 4, 5) AND " +
                "transport_license_number IS NOT NULL AND BTRIM(transport_license_number) <> '' AND " +
                "effective_from IS NOT NULL AND " +
                "transport_license_document_id IS NOT NULL AND " +
                "((is_indefinite = false AND effective_to IS NOT NULL AND official_document_expiry_date IS NOT NULL AND effective_from <= effective_to AND effective_to <= official_document_expiry_date) OR " +
                "(is_indefinite = true AND effective_to IS NULL AND official_document_expiry_date IS NULL)))");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.TransportCompanyProfileId).HasColumnName("transport_company_profile_id").IsRequired();

        builder.Property(x => x.ActivityKind)
            .HasColumnName("activity_kind")
            .HasConversion<int>()
            .IsRequired();

        builder.Property(x => x.CycleNumber).HasColumnName("cycle_number").HasDefaultValue(1).IsRequired();
        builder.Property(x => x.EditVersion).HasColumnName("edit_version").HasDefaultValue(1).IsRequired();
        builder.Property(x => x.DraftStatus)
            .HasColumnName("draft_status")
            .HasConversion<int>()
            .HasDefaultValue(TransportCompanyDraftStatus.Draft)
            .IsRequired();

        builder.Property(x => x.EffectiveFrom).HasColumnName("effective_from");
        builder.Property(x => x.EffectiveTo).HasColumnName("effective_to");
        builder.Property(x => x.IsIndefinite).HasColumnName("is_indefinite").HasDefaultValue(false).IsRequired();
        builder.Property(x => x.OfficialDocumentExpiryDate).HasColumnName("official_document_expiry_date");

        builder.Property(x => x.TransportLicenseNumber).HasColumnName("transport_license_number").HasMaxLength(100);
        builder.Property(x => x.GeographicScopeType)
            .HasColumnName("geographic_scope_type")
            .HasConversion<int>();

        builder.Property(x => x.AuthorizedGovernorates)
            .HasColumnName("authorized_governorates")
            .HasColumnType("text[]");

        builder.Property(x => x.TransportLicenseDocumentId).HasColumnName("transport_license_document_id");

        builder.Property(x => x.RejectionReason).HasColumnName("rejection_reason");
        builder.Property(x => x.ActionRequiredNotes).HasColumnName("action_required_notes");
        builder.Property(x => x.SubmittedAtUtc).HasColumnName("submitted_at_utc");
        builder.Property(x => x.ReviewedAtUtc).HasColumnName("reviewed_at_utc");
        builder.Property(x => x.ReviewedByAdminId).HasColumnName("reviewed_by_admin_id");

        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.xmin).HasColumnName("xmin").IsRowVersion();

        // Unique partial index: only one open draft per company + activity kind
        builder.HasIndex(x => new { x.TransportCompanyProfileId, x.ActivityKind })
            .HasDatabaseName("uq_single_open_company_license_draft")
            .IsUnique()
            .HasFilter("draft_status IN (1, 2, 3)");

        builder.HasIndex(x => x.DraftStatus)
            .HasDatabaseName("ix_company_license_drafts_status");

        builder.HasOne(x => x.Profile)
            .WithMany(p => p.LicenseDrafts)
            .HasForeignKey(x => x.TransportCompanyProfileId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.TransportLicenseDocument)
            .WithMany()
            .HasForeignKey(x => x.TransportLicenseDocumentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

