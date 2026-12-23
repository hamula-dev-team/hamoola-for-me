using Hamoola.Modules.Administration.Domain.Finance;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class CurrencyConfiguration : IEntityTypeConfiguration<Currency>
{
    public void Configure(EntityTypeBuilder<Currency> builder)
    {
        builder.ToTable("currencies");
        builder.HasKey(x => x.CurrencyCode);

        builder.Property(x => x.CurrencyCode)
            .HasColumnName("currency_code")
            .HasColumnType("character(3)")
            .HasMaxLength(3)
            .IsFixedLength()
            .IsRequired();

        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.SymbolAr).HasColumnName("symbol_ar").IsRequired();
        builder.Property(x => x.SymbolEn).HasColumnName("symbol_en").IsRequired();
        builder.Property(x => x.DecimalPlaces).HasColumnName("decimal_places").IsRequired();
        builder.Property(x => x.MinFreightAmount).HasColumnName("min_freight_amount").HasPrecision(14, 2).IsRequired();
        builder.Property(x => x.MinTopupAmount).HasColumnName("min_topup_amount").HasPrecision(14, 2).IsRequired();
        builder.Property(x => x.IsAllowedForFreight).HasColumnName("is_allowed_for_freight").IsRequired();
        builder.Property(x => x.IsAllowedForCargoValue).HasColumnName("is_allowed_for_cargo_value").IsRequired();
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
