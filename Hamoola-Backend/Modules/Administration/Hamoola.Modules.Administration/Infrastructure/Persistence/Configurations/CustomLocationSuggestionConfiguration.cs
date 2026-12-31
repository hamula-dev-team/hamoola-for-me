using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class CustomLocationSuggestionConfiguration : IEntityTypeConfiguration<CustomLocationSuggestion>
{
    public void Configure(EntityTypeBuilder<CustomLocationSuggestion> builder)
    {
        builder.ToTable("custom_location_suggestions");
        builder.HasKey(x => x.SuggestionId);

        builder.Property(x => x.SuggestionId).HasColumnName("suggestion_id").ValueGeneratedNever();
        builder.Property(x => x.CountryId).HasColumnName("country_id").IsRequired();
        builder.Property(x => x.ParentRegionId).HasColumnName("parent_region_id").IsRequired();
        builder.Property(x => x.ParentCityId).HasColumnName("parent_city_id");
        builder.Property(x => x.PendingParentCityName).HasColumnName("pending_parent_city_name");
        builder.Property(x => x.NormalizedPendingParentCityName).HasColumnName("normalized_pending_parent_city_name");
        builder.Property(x => x.SampleLandmark).HasColumnName("sample_landmark");
        builder.Property(x => x.TargetLevel).HasColumnName("target_level").IsRequired();
        builder.Property(x => x.EnteredName).HasColumnName("entered_name").IsRequired();
        builder.Property(x => x.NormalizedEnteredName).HasColumnName("normalized_entered_name").IsRequired();
        builder.Property(x => x.CoordBucket).HasColumnName("coord_bucket").IsRequired();
        builder.Property(x => x.SampleLatitude).HasColumnName("sample_latitude").HasPrecision(9, 6);
        builder.Property(x => x.SampleLongitude).HasColumnName("sample_longitude").HasPrecision(9, 6);
        builder.Property(x => x.OccurrenceCount).HasColumnName("occurrence_count").IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").IsRequired();
        builder.Property(x => x.ResolutionReason).HasColumnName("resolution_reason");
        builder.Property(x => x.ResolvedCityId).HasColumnName("resolved_city_id");
        builder.Property(x => x.ResolvedDistrictId).HasColumnName("resolved_district_id");
        builder.Property(x => x.ResolvedHubId).HasColumnName("resolved_hub_id");
        builder.Property(x => x.HasMixedCoordAvailability).HasColumnName("has_mixed_coord_availability").IsRequired();
        builder.Property(x => x.LastSeenAtUtc).HasColumnName("last_seen_at_utc").IsRequired();
        builder.Property(x => x.ResolvedByActorId).HasColumnName("resolved_by_actor_id");
        builder.Property(x => x.ResolvedAtUtc).HasColumnName("resolved_at_utc");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.Property(x => x.RowVersion)
            .HasColumnName("xmin")
            .HasColumnType("xid")
            .ValueGeneratedOnAddOrUpdate()
            .IsConcurrencyToken();
    }
}

internal sealed class CustomLocationSuggestionSourceConfiguration : IEntityTypeConfiguration<CustomLocationSuggestionSource>
{
    public void Configure(EntityTypeBuilder<CustomLocationSuggestionSource> builder)
    {
        builder.ToTable("custom_location_suggestion_sources");
        builder.HasKey(x => new { x.SourceLoadLocationId, x.TargetLevel });

        builder.Property(x => x.SourceLoadLocationId).HasColumnName("source_load_location_id");
        builder.Property(x => x.TargetLevel).HasColumnName("target_level").IsRequired();
        builder.Property(x => x.SuggestionId).HasColumnName("suggestion_id").IsRequired();
        builder.Property(x => x.RecordedAtUtc).HasColumnName("recorded_at_utc").IsRequired();

        builder.HasOne<CustomLocationSuggestion>()
            .WithMany()
            .HasForeignKey(x => x.SuggestionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
