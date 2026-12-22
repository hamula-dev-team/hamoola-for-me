using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class LogisticsHubConfiguration : IEntityTypeConfiguration<LogisticsHub>
{
    public void Configure(EntityTypeBuilder<LogisticsHub> builder)
    {
        builder.ToTable("logistics_hubs");
        builder.HasKey(x => x.HubId);

        builder.Property(x => x.HubId).HasColumnName("hub_id").ValueGeneratedNever();
        builder.Property(x => x.RegionId).HasColumnName("region_id").IsRequired();
        builder.Property(x => x.CityId).HasColumnName("city_id");
        builder.Property(x => x.TimeZoneId).HasColumnName("time_zone_id").HasMaxLength(100);
        builder.Property(x => x.HubKind).HasColumnName("hub_kind").IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").IsRequired();
        builder.Property(x => x.NormalizedSearchText).HasColumnName("normalized_search_text").IsRequired();
        builder.Property(x => x.CenterLatitude).HasColumnName("center_latitude").HasPrecision(9, 6).IsRequired();
        builder.Property(x => x.CenterLongitude).HasColumnName("center_longitude").HasPrecision(9, 6).IsRequired();
        builder.Property(x => x.GeofenceRadiusKm).HasColumnName("geofence_radius_km").HasPrecision(6, 2).IsRequired();
        builder.Property(x => x.SortOrder).HasColumnName("sort_order").IsRequired();
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.DataSource).HasColumnName("data_source").IsRequired();
        builder.Property(x => x.VerificationStatus).HasColumnName("verification_status").IsRequired();
        builder.Property(x => x.VerificationNotes).HasColumnName("verification_notes");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();

        builder.HasOne<Region>()
            .WithMany()
            .HasForeignKey(x => x.RegionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<City>()
            .WithMany()
            .HasForeignKey(x => x.CityId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
