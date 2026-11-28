using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class IndividualMerchantProfileConfiguration : IEntityTypeConfiguration<IndividualMerchantProfile>
{
    public void Configure(EntityTypeBuilder<IndividualMerchantProfile> builder)
    {
        builder.ToTable("individual_merchant_profiles", "user_management");

        builder.HasKey(x => x.UserProfileId);
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id");
        builder.Property(x => x.BusinessName).HasColumnName("business_name").HasMaxLength(200);
        builder.Property(x => x.CommercialRegistrationNumber).HasColumnName("commercial_registration_number").HasMaxLength(50);
        builder.Property(x => x.PrimaryActivityCode).HasColumnName("primary_activity_code").HasMaxLength(50);
        builder.Property(x => x.BusinessActivityName).HasColumnName("business_activity_name").HasMaxLength(200);
        builder.Property(x => x.IssuingOffice).HasColumnName("issuing_office").HasMaxLength(200);
        builder.Property(x => x.RegistrationDate).HasColumnName("registration_date");
        builder.Property(x => x.RenewalOrExpiryDate).HasColumnName("renewal_or_expiry_date");
        builder.Property(x => x.RegisteredAddress).HasColumnName("registered_address").HasMaxLength(300);
        builder.Property(x => x.City).HasColumnName("city").HasMaxLength(100);
        builder.Property(x => x.BusinessDescription).HasColumnName("business_description").HasMaxLength(1000);
        builder.Property(x => x.TaxNumber).HasColumnName("tax_number").HasMaxLength(50);
        builder.Property(x => x.IsCommercialApproved).HasColumnName("is_commercial_approved").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.ApprovedCommercialSnapshotId).HasColumnName("approved_commercial_snapshot_id");
        builder.Property(x => x.ApprovedAtUtc).HasColumnName("approved_at_utc");
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.HasIndex(x => x.CommercialRegistrationNumber).HasDatabaseName("ix_individual_merchant_profiles_cr_number");
    }
}

