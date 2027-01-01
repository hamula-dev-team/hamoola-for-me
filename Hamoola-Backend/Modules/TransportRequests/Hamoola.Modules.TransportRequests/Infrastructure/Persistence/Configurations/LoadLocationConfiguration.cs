using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Persistence.Configurations;

internal sealed class LoadLocationConfiguration : IEntityTypeConfiguration<LoadLocation>
{
    public void Configure(EntityTypeBuilder<LoadLocation> builder)
    {
        builder.ToTable("load_locations", tb => tb.HasTrigger("trg_load_locations_sync_point"));
        builder.HasKey(x => x.LoadLocationId);

        builder.Property(x => x.LoadLocationId).HasColumnName("load_location_id").ValueGeneratedNever();
        builder.Property(x => x.LoadId).HasColumnName("load_id").IsRequired();
        builder.Property(x => x.LocationType).HasColumnName("location_type").IsRequired();
        builder.Property(x => x.SequenceOrder).HasColumnName("sequence_order").IsRequired();

        builder.Property(x => x.RegionId).HasColumnName("region_id");
        builder.Property(x => x.CityId).HasColumnName("city_id");
        builder.Property(x => x.LogisticsHubId).HasColumnName("logistics_hub_id");
        builder.Property(x => x.LogisticsHubAccessPointId).HasColumnName("logistics_hub_access_point_id");
        builder.Property(x => x.CustomCityName).HasColumnName("custom_city_name");
        builder.Property(x => x.DistrictId).HasColumnName("district_id");
        builder.Property(x => x.CustomDistrictName).HasColumnName("custom_district_name");

        builder.Property(x => x.Latitude).HasColumnName("latitude").HasPrecision(9, 6);
        builder.Property(x => x.Longitude).HasColumnName("longitude").HasPrecision(9, 6);
        builder.Property(x => x.CoordinatePrecision).HasColumnName("coordinate_precision");

        builder.Property(x => x.FacilityName).HasColumnName("facility_name");
        builder.Property(x => x.AddressLine).HasColumnName("address_line");
        builder.Property(x => x.LocationLandmarkNotes).HasColumnName("location_landmark_notes");

        builder.Property(x => x.WindowStartUtc).HasColumnName("window_start_utc");
        builder.Property(x => x.WindowEndUtc).HasColumnName("window_end_utc");
        builder.Property(x => x.ContactName).HasColumnName("contact_name");
        builder.Property(x => x.ContactPhone).HasColumnName("contact_phone");

        builder.Property(x => x.SuggestPublicLocation).HasColumnName("suggest_public_location").IsRequired();
        builder.Property(x => x.PublicSuggestionLandmark).HasColumnName("public_suggestion_landmark");
        builder.Property(x => x.PublicSuggestionLatitude).HasColumnName("public_suggestion_latitude").HasPrecision(9, 6);
        builder.Property(x => x.PublicSuggestionLongitude).HasColumnName("public_suggestion_longitude").HasPrecision(9, 6);

        builder.Property(x => x.CitySuggestionLandmark).HasColumnName("city_suggestion_landmark");
        builder.Property(x => x.CitySuggestionLatitude).HasColumnName("city_suggestion_latitude").HasPrecision(9, 6);
        builder.Property(x => x.CitySuggestionLongitude).HasColumnName("city_suggestion_longitude").HasPrecision(9, 6);
        builder.Property(x => x.CitySuggestionRequestId).HasColumnName("city_suggestion_request_id");
        builder.Property(x => x.CitySuggestionSent).HasColumnName("city_suggestion_sent").IsRequired();

        builder.Property(x => x.DistrictSuggestionLandmark).HasColumnName("district_suggestion_landmark");
        builder.Property(x => x.DistrictSuggestionLatitude).HasColumnName("district_suggestion_latitude").HasPrecision(9, 6);
        builder.Property(x => x.DistrictSuggestionLongitude).HasColumnName("district_suggestion_longitude").HasPrecision(9, 6);
        builder.Property(x => x.DistrictSuggestionRequestId).HasColumnName("district_suggestion_request_id");
        builder.Property(x => x.DistrictSuggestionSent).HasColumnName("district_suggestion_sent").IsRequired();

        builder.HasOne<Load>()
            .WithMany()
            .HasForeignKey(x => x.LoadId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
