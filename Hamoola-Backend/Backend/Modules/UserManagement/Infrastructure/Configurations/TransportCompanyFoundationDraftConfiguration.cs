using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportCompanyFoundationDraftConfiguration : IEntityTypeConfiguration<TransportCompanyFoundationDraft>
{
    public void Configure(EntityTypeBuilder<TransportCompanyFoundationDraft> builder)
    {
        builder.ToTable("transport_company_foundation_drafts", "user_management", t =>
        {
            t.HasCheckConstraint(
                "chk_company_foundation_draft_validity_consistency",
                "(draft_status IN (1, 3)) OR (" +
                "draft_status IN (2, 4, 5) AND " +
                "company_name_ar IS NOT NULL AND BTRIM(company_name_ar) <> '' AND " +
                "legal_form_id IS NOT NULL AND " +
                "commercial_registration_number IS NOT NULL AND BTRIM(commercial_registration_number) <> '' AND " +
                "commercial_registration_expiry_date IS NOT NULL AND " +
                "tax_number IS NOT NULL AND BTRIM(tax_number) <> '' AND " +
                "commercial_registration_document_id IS NOT NULL)");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.TransportCompanyProfileId).HasColumnName("transport_company_profile_id").IsRequired();

        builder.Property(x => x.CycleNumber).HasColumnName("cycle_number").HasDefaultValue(1).IsRequired();
        builder.Property(x => x.EditVersion).HasColumnName("edit_version").HasDefaultValue(1).IsRequired();
        builder.Property(x => x.DraftStatus)
            .HasColumnName("draft_status")
            .HasConversion<int>()
            .HasDefaultValue(TransportCompanyDraftStatus.Draft)
            .IsRequired();

        builder.Property(x => x.CompanyNameAr).HasColumnName("company_name_ar").HasMaxLength(200);
        builder.Property(x => x.CompanyNameEn).HasColumnName("company_name_en").HasMaxLength(200);
        builder.Property(x => x.LegalFormId).HasColumnName("legal_form_id");
        builder.Property(x => x.CommercialRegistrationNumber).HasColumnName("commercial_registration_number").HasMaxLength(50);
        builder.Property(x => x.CommercialRegistrationExpiryDate).HasColumnName("commercial_registration_expiry_date");
        builder.Property(x => x.TaxNumber).HasColumnName("tax_number").HasMaxLength(50);
        builder.Property(x => x.CommercialRegistrationDocumentId).HasColumnName("commercial_registration_document_id");

        builder.Property(x => x.RejectionReason).HasColumnName("rejection_reason");
        builder.Property(x => x.ActionRequiredNotes).HasColumnName("action_required_notes");
        builder.Property(x => x.SubmittedAtUtc).HasColumnName("submitted_at_utc");
        builder.Property(x => x.ReviewedAtUtc).HasColumnName("reviewed_at_utc");
        builder.Property(x => x.ReviewedByAdminId).HasColumnName("reviewed_by_admin_id");

        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.xmin).HasColumnName("xmin").IsRowVersion();

        // Unique partial index: single open foundation draft per company
        builder.HasIndex(x => x.TransportCompanyProfileId)
            .HasDatabaseName("uq_single_open_company_foundation_draft")
            .IsUnique()
            .HasFilter("draft_status IN (1, 2, 3)");

        builder.HasIndex(x => x.DraftStatus)
            .HasDatabaseName("ix_company_foundation_drafts_status");

        builder.HasOne(x => x.Profile)
            .WithMany(p => p.FoundationDrafts)
            .HasForeignKey(x => x.TransportCompanyProfileId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.LegalForm)
            .WithMany()
            .HasForeignKey(x => x.LegalFormId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.CommercialRegistrationDocument)
            .WithMany()
            .HasForeignKey(x => x.CommercialRegistrationDocumentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

