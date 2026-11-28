using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportCompanyProfileConfiguration : IEntityTypeConfiguration<TransportCompanyProfile>
{
    public void Configure(EntityTypeBuilder<TransportCompanyProfile> builder)
    {
        builder.ToTable("transport_company_profiles", "user_management");

        builder.HasKey(x => x.UserProfileId);
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id");

        builder.Property(x => x.LegalFormId).HasColumnName("legal_form_id");
        builder.Property(x => x.CompanyNameAr).HasColumnName("company_name_ar").HasMaxLength(200);
        builder.Property(x => x.CompanyNameEn).HasColumnName("company_name_en").HasMaxLength(200);
        builder.Property(x => x.CommercialRegistrationNumber).HasColumnName("commercial_registration_number").HasMaxLength(50);
        builder.Property(x => x.TaxNumber).HasColumnName("tax_number").HasMaxLength(50);
        builder.Property(x => x.FoundationDocumentId).HasColumnName("foundation_document_id");
        builder.Property(x => x.IsFoundationApproved).HasColumnName("is_foundation_approved").HasDefaultValue(false).IsRequired();
        builder.Property(x => x.AccountVerificationStatus)
            .HasColumnName("account_verification_status")
            .HasConversion<int>()
            .HasDefaultValue(TransportCompanyAccountVerificationStatus.PendingIdentity)
            .IsRequired();

        builder.Property(x => x.SelectedActivityKinds)
            .HasColumnName("selected_activity_kinds")
            .HasColumnType("integer[]");

        // Legacy fields retained for backward compatibility
        builder.Property(x => x.FleetOperatorLicenseNumber).HasColumnName("fleet_operator_license_number").HasMaxLength(50);
        builder.Property(x => x.FleetOperatorLicenseExpiryDate).HasColumnName("fleet_operator_license_expiry_date");
        builder.Property(x => x.AuthorizedManagerName).HasColumnName("authorized_manager_name").HasMaxLength(200);

        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.xmin).HasColumnName("xmin").IsRowVersion();

        builder.HasOne(x => x.UserProfile)
            .WithOne(p => p.TransportCompanyProfile)
            .HasForeignKey<TransportCompanyProfile>(x => x.UserProfileId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.LegalForm)
            .WithMany()
            .HasForeignKey(x => x.LegalFormId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.FoundationDocument)
            .WithMany()
            .HasForeignKey(x => x.FoundationDocumentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(x => x.Licenses)
            .WithOne(l => l.Profile)
            .HasForeignKey(l => l.TransportCompanyProfileId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(x => x.LicenseDrafts)
            .WithOne(d => d.Profile)
            .HasForeignKey(d => d.TransportCompanyProfileId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(x => x.FoundationDrafts)
            .WithOne(f => f.Profile)
            .HasForeignKey(f => f.TransportCompanyProfileId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
