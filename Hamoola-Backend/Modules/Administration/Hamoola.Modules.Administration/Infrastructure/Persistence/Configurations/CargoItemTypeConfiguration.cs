using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class CargoItemTypeConfiguration : IEntityTypeConfiguration<CargoItemType>
{
    public void Configure(EntityTypeBuilder<CargoItemType> builder)
    {
        builder.ToTable("cargo_item_types");
        builder.HasKey(x => x.CargoItemTypeId);

        builder.Property(x => x.CargoItemTypeId).HasColumnName("cargo_item_type_id").ValueGeneratedNever();
        builder.Property(x => x.CargoCategoryId).HasColumnName("cargo_category_id").IsRequired();
        builder.Property(x => x.Code).HasColumnName("code").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.HsCodePrefix).HasColumnName("hs_code_prefix").HasMaxLength(6);
        builder.Property(x => x.AdvisoryNotesAr).HasColumnName("advisory_notes_ar");
        builder.Property(x => x.AdvisoryNotesEn).HasColumnName("advisory_notes_en");
        builder.Property(x => x.VisibleToIndividualShipper).HasColumnName("visible_to_individual_shipper").IsRequired();
        builder.Property(x => x.VisibleToCommercialShipper).HasColumnName("visible_to_commercial_shipper").IsRequired();
        builder.Property(x => x.IsRestrictedOrHazardous).HasColumnName("is_restricted_or_hazardous").IsRequired();
        builder.Property(x => x.RequiresSpecialHandlingNotice).HasColumnName("requires_special_handling_notice").IsRequired();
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
