using Hamoola.Modules.Profiles.Domain.Entities;
using Hamoola.Modules.Profiles.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Profiles.Infrastructure.Persistence.Configurations;

internal sealed class DriverProfileConfiguration : IEntityTypeConfiguration<DriverProfile>
{
    public void Configure(EntityTypeBuilder<DriverProfile> builder)
    {
        builder.ToTable("drivers", ProfilesDbContext.Schema);
        builder.HasKey(x => x.Id).HasName("pk_drivers");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.PortalAccountId).IsRequired();
        builder.Property(x => x.PersonalIdentityId).IsRequired();
        builder.Property(x => x.SourceRequestId).IsRequired();
        builder.Property(x => x.DriverType)
            .HasMaxLength(20)
            .HasConversion(
                v => ProfileEnumCodec.ToDatabaseValue(v),
                v => ParseEnum<DriverType>(v, "driver_type"))
            .IsRequired();
        builder.Property(x => x.LicenseNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.LicenseCategory)
            .HasMaxLength(30)
            .HasConversion(
                v => ProfileEnumCodec.ToDatabaseValue(v),
                v => ParseEnum<LicenseCategory>(v, "license_category"))
            .IsRequired();
        builder.Property(x => x.LicenseExpiryDate).HasColumnType("date").IsRequired();
        builder.Property(x => x.OperationalStatus)
            .HasMaxLength(20)
            .HasConversion(
                v => ProfileEnumCodec.ToDatabaseValue(v),
                v => ParseEnum<OperationalStatus>(v, "operational_status"))
            .IsRequired();
        builder.Property(x => x.ApprovedByStaffId).IsRequired();
        builder.Property(x => x.ApprovedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
    }

    private static TEnum ParseEnum<TEnum>(string raw, string fieldName) where TEnum : struct, Enum
        => ProfileEnumCodec.TryParse<TEnum>(raw, out var value)
            ? value
            : throw new InvalidOperationException($"Unsupported {fieldName} '{raw}'.");
}
