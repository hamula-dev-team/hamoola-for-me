using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class CargoCategoryConfiguration : IEntityTypeConfiguration<CargoCategory>
{
    public void Configure(EntityTypeBuilder<CargoCategory> builder)
    {
        builder.ToTable("cargo_categories");
        builder.HasKey(x => x.CargoCategoryId);

        builder.Property(x => x.CargoCategoryId).HasColumnName("cargo_category_id").ValueGeneratedNever();
        builder.Property(x => x.Code).HasColumnName("code").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.VisibleToIndividualShipper).HasColumnName("visible_to_individual_shipper").IsRequired();
        builder.Property(x => x.VisibleToCommercialShipper).HasColumnName("visible_to_commercial_shipper").IsRequired();
        builder.Property(x => x.VisibleToTransportPartner).HasColumnName("visible_to_transport_partner").IsRequired();
        builder.Property(x => x.RequiresCustomDescription).HasColumnName("requires_custom_description").IsRequired();
        builder.Property(x => x.IsRestrictedOrHazardous).HasColumnName("is_restricted_or_hazardous").IsRequired();
        builder.Property(x => x.IsPhotoRequired).HasColumnName("is_photo_required").IsRequired();
        builder.Property(x => x.IconKey).HasColumnName("icon_key").IsRequired();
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
