using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Configurations;

internal sealed class LoadPublicSearchIndexConfiguration : IEntityTypeConfiguration<LoadPublicSearchIndex>
{
    public void Configure(EntityTypeBuilder<LoadPublicSearchIndex> builder)
    {
        builder.ToTable("load_public_search_index");
        builder.HasKey(x => x.PublishingCycleId);

        builder.Property(x => x.PublishingCycleId).HasColumnName("publishing_cycle_id").ValueGeneratedNever();
        builder.Property(x => x.PublicOriginSearchPoint)
            .HasColumnName("public_origin_search_point")
            .HasColumnType("geography(Point, 4326)");
        builder.Property(x => x.PublicOriginAnchorSource).HasColumnName("public_origin_anchor_source").IsRequired();
        builder.Property(x => x.PublicDestinationAnchorSource).HasColumnName("public_destination_anchor_source").IsRequired();
        builder.Property(x => x.PublicEstimatedDistanceKm)
            .HasColumnName("public_estimated_distance_km")
            .HasPrecision(8, 2);
        builder.Property(x => x.PublicEstimatedDurationMinutes).HasColumnName("public_estimated_duration_minutes");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();

        builder.HasOne<LoadPublishingCycle>()
            .WithOne()
            .HasForeignKey<LoadPublicSearchIndex>(x => x.PublishingCycleId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
