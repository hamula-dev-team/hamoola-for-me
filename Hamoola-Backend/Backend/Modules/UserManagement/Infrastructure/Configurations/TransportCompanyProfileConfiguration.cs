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
        builder.Property(x => x.CommercialRegistrationNumber).HasColumnName("commercial_registration_number").HasMaxLength(50);
        builder.Property(x => x.TaxNumber).HasColumnName("tax_number").HasMaxLength(50);
        builder.Property(x => x.FleetOperatorLicenseNumber).HasColumnName("fleet_operator_license_number").HasMaxLength(50);
        builder.Property(x => x.FleetOperatorLicenseExpiryDate).HasColumnName("fleet_operator_license_expiry_date");
        builder.Property(x => x.AuthorizedManagerName).HasColumnName("authorized_manager_name").HasMaxLength(200);
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}

