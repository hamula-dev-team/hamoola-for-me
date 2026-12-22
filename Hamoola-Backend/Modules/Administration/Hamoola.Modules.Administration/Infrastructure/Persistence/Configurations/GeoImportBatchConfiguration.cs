using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class GeoImportBatchConfiguration : IEntityTypeConfiguration<GeoImportBatch>
{
    public void Configure(EntityTypeBuilder<GeoImportBatch> builder)
    {
        builder.ToTable("geo_import_batches");
        builder.HasKey(x => x.BatchId);

        builder.Property(x => x.BatchId).HasColumnName("batch_id").ValueGeneratedNever();
        builder.Property(x => x.SourceName).HasColumnName("source_name").IsRequired();
        builder.Property(x => x.SourceVersion).HasColumnName("source_version").IsRequired();
        builder.Property(x => x.LicenseCode).HasColumnName("license_code").IsRequired();
        builder.Property(x => x.AttributionText).HasColumnName("attribution_text").IsRequired();
        builder.Property(x => x.ScopeNotes).HasColumnName("scope_notes");
        builder.Property(x => x.RecordsAffectedCount).HasColumnName("records_affected_count").IsRequired();
        builder.Property(x => x.ImportedByActorId).HasColumnName("imported_by_actor_id");
        builder.Property(x => x.ImportedAtUtc).HasColumnName("imported_at_utc").IsRequired();
        builder.Property(x => x.SourceId).HasColumnName("source_id");
        builder.Property(x => x.CoverageRuleId).HasColumnName("coverage_rule_id");
        builder.Property(x => x.CountryId).HasColumnName("country_id");
        builder.Property(x => x.TargetScope).HasColumnName("target_scope");
        builder.Property(x => x.Status).HasColumnName("status").IsRequired();
        builder.Property(x => x.PackageModifiedAtUtc).HasColumnName("package_modified_at_utc");
        builder.Property(x => x.GeometryAsOfDate).HasColumnName("geometry_as_of_date");
        builder.Property(x => x.LegalReviewRequired).HasColumnName("legal_review_required").IsRequired();
        builder.Property(x => x.LegalReviewNotes).HasColumnName("legal_review_notes");
        builder.Property(x => x.ApprovedByActorId).HasColumnName("approved_by_actor_id");
        builder.Property(x => x.ApprovedAtUtc).HasColumnName("approved_at_utc");
        builder.Property(x => x.RejectionReason).HasColumnName("rejection_reason");
        builder.Property(x => x.PayloadSha256).HasColumnName("payload_sha256");

        builder.HasOne<GeoSource>()
            .WithMany()
            .HasForeignKey(x => x.SourceId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<GeoSourceCoverageRule>()
            .WithMany()
            .HasForeignKey(x => x.CoverageRuleId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Country>()
            .WithMany()
            .HasForeignKey(x => x.CountryId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
