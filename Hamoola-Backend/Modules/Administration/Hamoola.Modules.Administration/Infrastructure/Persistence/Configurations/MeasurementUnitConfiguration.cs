using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class MeasurementUnitConfiguration : IEntityTypeConfiguration<MeasurementUnit>
{
    public void Configure(EntityTypeBuilder<MeasurementUnit> builder)
    {
        builder.ToTable("measurement_units");
        builder.HasKey(x => x.UnitId);

        builder.Property(x => x.UnitId).HasColumnName("unit_id").ValueGeneratedNever();
        builder.Property(x => x.Code).HasColumnName("code").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.SymbolAr).HasColumnName("symbol_ar").IsRequired();
        builder.Property(x => x.SymbolEn).HasColumnName("symbol_en").IsRequired();
        builder.Property(x => x.UnitCategory).HasColumnName("unit_category").IsRequired();
        builder.Property(x => x.ConversionFactorToBase)
            .HasColumnName("conversion_factor_to_base")
            .HasPrecision(14, 6)
            .IsRequired();
        builder.Property(x => x.VisibleToIndividualShipper).HasColumnName("visible_to_individual_shipper").IsRequired();
        builder.Property(x => x.SortOrder).HasColumnName("sort_order").IsRequired();
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}
