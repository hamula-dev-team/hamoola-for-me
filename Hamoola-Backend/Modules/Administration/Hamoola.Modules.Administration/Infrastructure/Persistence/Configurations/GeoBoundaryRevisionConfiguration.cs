using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class GeoBoundaryRevisionConfiguration : IEntityTypeConfiguration<GeoBoundaryRevision>
{
    public void Configure(EntityTypeBuilder<GeoBoundaryRevision> builder)
    {
        builder.ToTable("geo_boundary_revisions");
        builder.HasKey(x => x.RevisionId);

        builder.Property(x => x.RevisionId).HasColumnName("revision_id").ValueGeneratedNever();
        builder.Property(x => x.BatchId).HasColumnName("batch_id").IsRequired();
        builder.Property(x => x.TargetLevel).HasColumnName("target_level").IsRequired();
        builder.Property(x => x.TargetId).HasColumnName("target_id").IsRequired();
        builder.Property(x => x.RevisionNo).HasColumnName("revision_no").IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").IsRequired();
        builder.Property(x => x.BoundaryQuality).HasColumnName("boundary_quality").IsRequired();
        builder.Property(x => x.IsGeometryPruned).HasColumnName("is_geometry_pruned").IsRequired();
        builder.Property(x => x.GeometryPrunedAtUtc).HasColumnName("geometry_pruned_at_utc");
        builder.Property(x => x.ExternalCode).HasColumnName("external_code");
        builder.Property(x => x.ExternalName).HasColumnName("external_name");
        builder.Property(x => x.MatchMethod).HasColumnName("match_method");
        builder.Property(x => x.MatchConfidence).HasColumnName("match_confidence").HasPrecision(4, 3);
        builder.Property(x => x.IouScore).HasColumnName("iou_score").HasPrecision(6, 5);
        builder.Property(x => x.SymDiffAreaKm2).HasColumnName("sym_diff_area_km2").HasPrecision(12, 4);
        builder.Property(x => x.HausdorffDistanceM).HasColumnName("hausdorff_distance_m").HasPrecision(12, 2);
        builder.Property(x => x.ImpactedChildrenCount).HasColumnName("impacted_children_count").IsRequired();
        builder.Property(x => x.IsValidGeom).HasColumnName("is_valid_geom").IsRequired();
        builder.Property(x => x.ValidationSummary).HasColumnName("validation_summary");
        builder.Property(x => x.RestoredFromRevisionId).HasColumnName("restored_from_revision_id");
        builder.Property(x => x.ReviewedByActorId).HasColumnName("reviewed_by_actor_id");
        builder.Property(x => x.ReviewedAtUtc).HasColumnName("reviewed_at_utc");
        builder.Property(x => x.ReviewNote).HasColumnName("review_note");
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();

        builder.HasOne<GeoImportBatch>()
            .WithMany()
            .HasForeignKey(x => x.BatchId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<GeoBoundaryRevision>()
            .WithMany()
            .HasForeignKey(x => x.RestoredFromRevisionId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
