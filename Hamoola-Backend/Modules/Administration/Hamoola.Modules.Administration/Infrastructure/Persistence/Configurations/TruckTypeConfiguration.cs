using Hamoola.Modules.Administration.Domain.Vehicles;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class TruckTypeConfiguration : IEntityTypeConfiguration<TruckType>
{
    public void Configure(EntityTypeBuilder<TruckType> builder)
    {
        builder.ToTable("truck_types");
        builder.HasKey(x => x.TruckTypeId);

        builder.Property(x => x.TruckTypeId).HasColumnName("truck_type_id").ValueGeneratedNever();
        builder.Property(x => x.Code).HasColumnName("code").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.StructuralCategory).HasColumnName("structural_category").IsRequired();
        builder.Property(x => x.RequiresCustomDescription).HasColumnName("requires_custom_description").IsRequired();
        builder.Property(x => x.DefaultMinPayloadTons).HasColumnName("default_min_payload_tons").HasPrecision(8, 2).IsRequired();
        builder.Property(x => x.DefaultMaxPayloadTons).HasColumnName("default_max_payload_tons").HasPrecision(8, 2).IsRequired();
        builder.Property(x => x.AxleCount).HasColumnName("axle_count");
        builder.Property(x => x.IconKey).HasColumnName("icon_key");
        builder.Property(x => x.ImageUrl).HasColumnName("image_url");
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
