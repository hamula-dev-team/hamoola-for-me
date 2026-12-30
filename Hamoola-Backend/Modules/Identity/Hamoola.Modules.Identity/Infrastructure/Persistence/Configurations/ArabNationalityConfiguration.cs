using Hamoola.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class ArabNationalityConfiguration : IEntityTypeConfiguration<ArabNationality>
{
    public void Configure(EntityTypeBuilder<ArabNationality> builder)
    {
        builder.ToTable("nationalities", IdentityDbContext.Schema, t =>
        {
            t.HasCheckConstraint("chk_arab_nationalities_code_format", "code ~ '^[A-Z]{2}$'");
            t.HasCheckConstraint(
                "chk_arab_nationalities_dial_code_format",
                "dial_code IS NULL OR dial_code ~ '^\\+[0-9]{1,4}$'");
            t.HasCheckConstraint(
                "chk_arab_nationalities_phone_length",
                "phone_min_length >= 6 AND phone_max_length >= phone_min_length AND phone_max_length <= 15");
        });

        builder.HasKey(x => x.Code).HasName("pk_nationalities");

        builder.Property(x => x.Code)
            .HasColumnType("character(2)")
            .HasMaxLength(2)
            .IsFixedLength()
            .IsRequired();

        builder.Property(x => x.NameAr)
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.NameEn)
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(x => x.DialCode)
            .HasMaxLength(8);

        builder.Property(x => x.CountryNameAr)
            .HasMaxLength(60);

        builder.Property(x => x.CountryNameEn)
            .HasMaxLength(60);

        builder.Property(x => x.PhoneMinLength)
            .HasDefaultValue(8)
            .IsRequired();

        builder.Property(x => x.PhoneMaxLength)
            .HasDefaultValue(12)
            .IsRequired();

        builder.Property(x => x.DisplayOrder)
            .HasDefaultValue(100)
            .IsRequired();

        builder.Property(x => x.IsActive)
            .HasDefaultValue(true)
            .IsRequired();

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .IsRowVersion();

        builder.HasIndex(x => x.NameAr).IsUnique().HasDatabaseName("uq_arab_nationalities_name_ar");
        builder.HasIndex(x => x.NameEn).IsUnique().HasDatabaseName("uq_arab_nationalities_name_en");
        builder.HasIndex(x => x.DialCode)
            .IsUnique()
            .HasFilter("dial_code IS NOT NULL")
            .HasDatabaseName("uq_arab_nationalities_dial_code");
    }
}
