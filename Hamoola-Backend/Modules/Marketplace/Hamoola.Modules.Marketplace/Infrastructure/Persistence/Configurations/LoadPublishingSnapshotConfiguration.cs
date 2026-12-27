using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Configurations;

internal sealed class LoadPublishingSnapshotConfiguration : IEntityTypeConfiguration<LoadPublishingSnapshot>
{
    public void Configure(EntityTypeBuilder<LoadPublishingSnapshot> builder)
    {
        builder.ToTable("load_publishing_snapshots", tb => tb.HasTrigger("trg_load_publishing_snapshots_immutable"));
        builder.HasKey(x => x.PublishingCycleId);

        builder.Property(x => x.PublishingCycleId).HasColumnName("publishing_cycle_id").ValueGeneratedNever();
        builder.Property(x => x.LoadId).HasColumnName("load_id").IsRequired();
        builder.Property(x => x.PublicLoadNumber).HasColumnName("public_load_number").IsRequired();
        builder.Property(x => x.LoadSource).HasColumnName("load_source").IsRequired();
        builder.Property(x => x.BookingModel).HasColumnName("booking_model").IsRequired();

        builder.Property(x => x.PrimaryCargoCategoryId).HasColumnName("primary_cargo_category_id").IsRequired();
        builder.Property(x => x.CustomCargoCategoryName).HasColumnName("custom_cargo_category_name");
        builder.Property(x => x.EstimatedTotalWeightKg).HasColumnName("estimated_total_weight_kg").HasPrecision(12, 2).IsRequired();
        builder.Property(x => x.EstimatedTotalVolumeCbm).HasColumnName("estimated_total_volume_cbm").HasPrecision(10, 3);

        builder.Property(x => x.TruckTypeSelectionMode).HasColumnName("truck_type_selection_mode").IsRequired();
        builder.Property(x => x.TruckTypeId).HasColumnName("truck_type_id");
        builder.Property(x => x.CustomTruckSpecification).HasColumnName("custom_truck_specification");
        builder.Property(x => x.BodyTypeId).HasColumnName("body_type_id");
        builder.Property(x => x.TrailerTypeId).HasColumnName("trailer_type_id");
        builder.Property(x => x.RequiredTempMinC).HasColumnName("required_temp_min_c").HasPrecision(5, 2);
        builder.Property(x => x.RequiredTempMaxC).HasColumnName("required_temp_max_c").HasPrecision(5, 2);
        builder.Property(x => x.TempControlMode).HasColumnName("temp_control_mode");
        builder.Property(x => x.RequiresSpecialPermit).HasColumnName("requires_special_permit").IsRequired();

        builder.Property(x => x.FreightPriceAmount).HasColumnName("freight_price_amount").HasPrecision(12, 2);
        builder.Property(x => x.LoadCurrency).HasColumnName("load_currency").IsRequired();

        builder.Property(x => x.OriginRegionId).HasColumnName("origin_region_id");
        builder.Property(x => x.OriginCityId).HasColumnName("origin_city_id");
        builder.Property(x => x.OriginLogisticsHubId).HasColumnName("origin_logistics_hub_id");
        builder.Property(x => x.OriginLogisticsHubAccessPointId).HasColumnName("origin_logistics_hub_access_point_id");
        builder.Property(x => x.OriginDistrictId).HasColumnName("origin_district_id");
        builder.Property(x => x.OriginSearchPoint).HasColumnName("origin_search_point").HasColumnType("geography(Point, 4326)").IsRequired();

        builder.Property(x => x.DestinationRegionId).HasColumnName("destination_region_id");
        builder.Property(x => x.DestinationCityId).HasColumnName("destination_city_id");
        builder.Property(x => x.DestinationLogisticsHubId).HasColumnName("destination_logistics_hub_id");
        builder.Property(x => x.DestinationLogisticsHubAccessPointId).HasColumnName("destination_logistics_hub_access_point_id");
        builder.Property(x => x.DestinationDistrictId).HasColumnName("destination_district_id");

        builder.Property(x => x.StopCount).HasColumnName("stop_count").IsRequired();
        builder.Property(x => x.PickupWindowStartUtc).HasColumnName("pickup_window_start_utc").IsRequired();
        builder.Property(x => x.PickupWindowEndUtc).HasColumnName("pickup_window_end_utc").IsRequired();
        builder.Property(x => x.DeliveryDeadlineUtc).HasColumnName("delivery_deadline_utc");
        builder.Property(x => x.EstimatedDistanceKm).HasColumnName("estimated_distance_km").HasPrecision(8, 2);
        builder.Property(x => x.EstimatedDurationMinutes).HasColumnName("estimated_duration_minutes");

        builder.Property(x => x.SnapshotPayload).HasColumnName("snapshot_payload").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();

        builder.HasOne<LoadPublishingCycle>()
            .WithOne()
            .HasForeignKey<LoadPublishingSnapshot>(x => x.PublishingCycleId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
