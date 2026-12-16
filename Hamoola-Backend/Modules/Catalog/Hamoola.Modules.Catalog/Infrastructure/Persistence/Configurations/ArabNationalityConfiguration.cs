using Hamoola.Modules.Catalog.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Catalog.Infrastructure.Persistence.Configurations;

internal sealed class ArabNationalityConfiguration : IEntityTypeConfiguration<ArabNationality>
{
    public void Configure(EntityTypeBuilder<ArabNationality> builder)
    {
        builder.ToTable("arab_nationalities", CatalogDbContext.Schema, t =>
        {
            t.HasCheckConstraint("chk_arab_nationalities_code_format", "code ~ '^[A-Z]{2}$'");
        });

        builder.HasKey(x => x.Code).HasName("pk_arab_nationalities");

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

        builder.Property(x => x.IsActive)
            .HasDefaultValue(true)
            .IsRequired();

        builder.HasIndex(x => x.NameAr).IsUnique().HasDatabaseName("uq_arab_nationalities_name_ar");
        builder.HasIndex(x => x.NameEn).IsUnique().HasDatabaseName("uq_arab_nationalities_name_en");
    }
}
