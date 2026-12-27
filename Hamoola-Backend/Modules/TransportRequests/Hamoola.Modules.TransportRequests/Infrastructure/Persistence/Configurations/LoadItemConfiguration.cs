using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Persistence.Configurations;

internal sealed class LoadItemConfiguration : IEntityTypeConfiguration<LoadItem>
{
    public void Configure(EntityTypeBuilder<LoadItem> builder)
    {
        builder.ToTable("load_items");
        builder.HasKey(x => x.LoadItemId);

        builder.Property(x => x.LoadItemId).HasColumnName("load_item_id").ValueGeneratedNever();
        builder.Property(x => x.LoadId).HasColumnName("load_id").IsRequired();
        builder.Property(x => x.ItemOrder).HasColumnName("item_order").IsRequired();
        builder.Property(x => x.PickupLocationId).HasColumnName("pickup_location_id");
        builder.Property(x => x.DropoffLocationId).HasColumnName("dropoff_location_id");
        builder.Property(x => x.CargoItemTypeId).HasColumnName("cargo_item_type_id");

        builder.Property(x => x.ItemDescription).HasColumnName("item_description");
        builder.Property(x => x.Quantity).HasColumnName("quantity").HasPrecision(12, 2);
        builder.Property(x => x.PackagingUnitId).HasColumnName("packaging_unit_id");
        builder.Property(x => x.CustomPackagingUnitName).HasColumnName("custom_packaging_unit_name");

        builder.Property(x => x.UnitWeightKg).HasColumnName("unit_weight_kg").HasPrecision(10, 3);
        builder.Property(x => x.TotalItemWeightKg).HasColumnName("total_item_weight_kg").HasPrecision(12, 2);
        builder.Property(x => x.LengthCm).HasColumnName("length_cm").HasPrecision(8, 2);
        builder.Property(x => x.WidthCm).HasColumnName("width_cm").HasPrecision(8, 2);
        builder.Property(x => x.HeightCm).HasColumnName("height_cm").HasPrecision(8, 2);
        builder.Property(x => x.UnitVolumeCbm).HasColumnName("unit_volume_cbm").HasPrecision(10, 4);
        builder.Property(x => x.IsStackable).HasColumnName("is_stackable").IsRequired();
        builder.Property(x => x.Notes).HasColumnName("notes");

        builder.HasIndex(x => new { x.LoadId, x.ItemOrder }).IsUnique();

        builder.HasOne<Load>()
            .WithMany()
            .HasForeignKey(x => x.LoadId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
