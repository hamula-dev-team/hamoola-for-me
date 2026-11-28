using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class CompanyMerchantProfileConfiguration : IEntityTypeConfiguration<CompanyMerchantProfile>
{
    public void Configure(EntityTypeBuilder<CompanyMerchantProfile> builder)
    {
        builder.ToTable("company_merchant_profiles", "user_management");

        builder.HasKey(x => x.UserProfileId);
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id");
        builder.Property(x => x.CompanyLegalName).HasColumnName("company_legal_name").HasMaxLength(200);
        builder.Property(x => x.TradeName).HasColumnName("trade_name").HasMaxLength(200);
        builder.Property(x => x.LegalForm).HasColumnName("legal_form").HasMaxLength(100);
        builder.Property(x => x.LegalFormCode).HasColumnName("legal_form_code").HasMaxLength(60);
        builder.Property(x => x.OtherLegalFormName).HasColumnName("other_legal_form_name").HasMaxLength(200);
        builder.Property(x => x.CommercialRegistrationNumber).HasColumnName("commercial_registration_number").HasMaxLength(50);
        builder.Property(x => x.TaxNumber).HasColumnName("tax_number").HasMaxLength(50);
        builder.Property(x => x.PrimaryActivityCode).HasColumnName("primary_activity_code").HasMaxLength(50);
        builder.Property(x => x.SecondaryActivitySummary).HasColumnName("secondary_activity_summary").HasMaxLength(500);
        builder.Property(x => x.IssuingOffice).HasColumnName("issuing_office").HasMaxLength(200);
        builder.Property(x => x.RegistrationDate).HasColumnName("registration_date");
        builder.Property(x => x.RenewalOrExpiryDate).HasColumnName("renewal_or_expiry_date");
        builder.Property(x => x.Governorate).HasColumnName("governorate").HasMaxLength(100);
        builder.Property(x => x.District).HasColumnName("district").HasMaxLength(100);
        builder.Property(x => x.RegisteredAddress).HasColumnName("registered_address").HasMaxLength(300);
        builder.Property(x => x.CompanyPurpose).HasColumnName("company_purpose").HasMaxLength(1000);
        builder.Property(x => x.RegisteredActivitiesText).HasColumnName("registered_activities_text").HasMaxLength(2000);
        builder.Property(x => x.RegisteredCapital).HasColumnName("registered_capital").HasPrecision(18, 2);
        builder.Property(x => x.OfficialEmail).HasColumnName("official_email").HasMaxLength(200);
        builder.Property(x => x.OfficialPhone).HasColumnName("official_phone").HasMaxLength(30);
        builder.Property(x => x.BusinessDescription).HasColumnName("business_description").HasMaxLength(1000);
        builder.Property(x => x.IsCommercialApproved).HasColumnName("is_commercial_approved").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.ApprovedCommercialSnapshotId).HasColumnName("approved_commercial_snapshot_id");
        builder.Property(x => x.ApprovedAtUtc).HasColumnName("approved_at_utc");
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.HasIndex(x => x.CommercialRegistrationNumber).HasDatabaseName("ix_company_merchant_profiles_cr_number");

        builder.HasOne(x => x.Representative)
            .WithOne(x => x.CompanyMerchantProfile)
            .HasForeignKey<AuthorizedRepresentative>(x => x.CompanyMerchantProfileId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

