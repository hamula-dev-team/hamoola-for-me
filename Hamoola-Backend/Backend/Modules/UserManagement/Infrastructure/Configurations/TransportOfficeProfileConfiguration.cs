using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class TransportOfficeProfileConfiguration : IEntityTypeConfiguration<TransportOfficeProfile>
{
    public void Configure(EntityTypeBuilder<TransportOfficeProfile> builder)
    {
        builder.ToTable("transport_office_profiles", "user_management");

        builder.HasKey(x => x.UserProfileId);
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id");
        builder.Property(x => x.CommercialRegistrationNumber).HasColumnName("commercial_registration_number").HasMaxLength(50);
        builder.Property(x => x.BrokerLicenseNumber).HasColumnName("broker_license_number").HasMaxLength(50);
        builder.Property(x => x.BrokerLicenseExpiryDate).HasColumnName("broker_license_expiry_date");
        builder.Property(x => x.OfficeManagerName).HasColumnName("office_manager_name").HasMaxLength(200);
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}

