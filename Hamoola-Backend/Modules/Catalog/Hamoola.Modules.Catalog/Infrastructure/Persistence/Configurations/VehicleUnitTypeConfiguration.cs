using Hamoola.Modules.Catalog.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Catalog.Infrastructure.Persistence.Configurations;

internal sealed class VehicleUnitTypeConfiguration : IEntityTypeConfiguration<VehicleUnitType>
{
    public void Configure(EntityTypeBuilder<VehicleUnitType> builder)
    {
        builder.ToTable("vehicle_unit_types", CatalogDbContext.Schema, t =>
        {
            t.HasCheckConstraint("chk_vehicle_unit_types_code_format", "code ~ '^[A-Z0-9_]+$'");
            t.HasCheckConstraint("chk_vehicle_unit_types_names_non_empty", "length(btrim(name_ar)) > 0 AND length(btrim(name_en)) > 0");
        });

        builder.HasKey(x => x.Code).HasName("pk_vehicle_unit_types");

        builder.Property(x => x.Code)
            .HasMaxLength(40)
            .IsRequired();

        builder.Property(x => x.NameAr)
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(x => x.NameEn)
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(x => x.IsActive)
            .HasDefaultValue(true)
            .IsRequired();
    }
}
