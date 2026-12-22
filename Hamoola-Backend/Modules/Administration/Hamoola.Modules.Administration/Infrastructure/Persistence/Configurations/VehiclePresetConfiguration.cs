using Hamoola.Modules.Administration.Domain.Vehicles;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class VehiclePresetConfiguration : IEntityTypeConfiguration<VehiclePreset>
{
    public void Configure(EntityTypeBuilder<VehiclePreset> builder)
    {
        builder.ToTable("vehicle_presets");
        builder.HasKey(x => x.PresetId);

        builder.Property(x => x.PresetId).HasColumnName("preset_id").ValueGeneratedNever();
        builder.Property(x => x.DisplayNameAr).HasColumnName("display_name_ar").IsRequired();
        builder.Property(x => x.DisplayNameEn).HasColumnName("display_name_en").IsRequired();
        builder.Property(x => x.TruckTypeId).HasColumnName("truck_type_id").IsRequired();
        builder.Property(x => x.BodyTypeId).HasColumnName("body_type_id");
        builder.Property(x => x.TrailerTypeId).HasColumnName("trailer_type_id");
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

        builder.HasOne<TruckType>()
            .WithMany()
            .HasForeignKey(x => x.TruckTypeId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<BodyType>()
            .WithMany()
            .HasForeignKey(x => x.BodyTypeId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<TrailerType>()
            .WithMany()
            .HasForeignKey(x => x.TrailerTypeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
