using Hamoola.Modules.Verification.Domain.Entities;
using Hamoola.Modules.Verification.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence.Configurations;

internal sealed class DriverDraftConfiguration : IEntityTypeConfiguration<DriverDraft>
{
    public void Configure(EntityTypeBuilder<DriverDraft> builder)
    {
        builder.ToTable("driver_drafts", VerificationDbContext.Schema);
        builder.HasKey(x => x.RequestId).HasName("pk_driver_drafts");

        builder.Property(x => x.DriverType)
            .HasMaxLength(20)
            .HasConversion(
                v => VerificationEnumCodec.ToDatabaseValue(v),
                v => ParseEnum<DriverType>(v, "driver_type"))
            .IsRequired();
        builder.Property(x => x.LicenseNumber).HasMaxLength(50);
        builder.Property(x => x.LicenseCategory)
            .HasMaxLength(30)
            .HasConversion(
                v => v.HasValue ? VerificationEnumCodec.ToDatabaseValue(v.Value) : null,
                v => string.IsNullOrWhiteSpace(v) ? null : ParseEnum<LicenseCategory>(v, "license_category"));
        builder.Property(x => x.LicenseExpiryDate).HasColumnType("date");
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
    }

    private static TEnum ParseEnum<TEnum>(string raw, string fieldName) where TEnum : struct, Enum
        => VerificationEnumCodec.TryParse<TEnum>(raw, out var val)
            ? val
            : throw new InvalidOperationException($"Unsupported {fieldName} '{raw}'.");
}
