using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class DriverProfileConfiguration : IEntityTypeConfiguration<DriverProfile>
{
    public void Configure(EntityTypeBuilder<DriverProfile> builder)
    {
        builder.ToTable("driver_profiles", "user_management");

        builder.HasKey(x => x.UserProfileId);
        builder.Property(x => x.UserProfileId).HasColumnName("user_profile_id");
        builder.Property(x => x.DriverLicenseNumber).HasColumnName("driver_license_number").HasMaxLength(50);
        builder.Property(x => x.LicenseExpiryDate).HasColumnName("license_expiry_date");
        builder.Property(x => x.LicenseType).HasColumnName("license_type").HasMaxLength(50);
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        // Strictly ignore VehicleData and in-memory properties per AD-015
        builder.Ignore(x => x.LicenseData);
        builder.Ignore(x => x.VehicleData);
    }
}

