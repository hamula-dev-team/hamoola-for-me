using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class GeoSourceCoverageRuleConfiguration : IEntityTypeConfiguration<GeoSourceCoverageRule>
{
    public void Configure(EntityTypeBuilder<GeoSourceCoverageRule> builder)
    {
        builder.ToTable("geo_source_coverage_rules", tb => tb.HasTrigger("trg_gscr_guard_license"));
        builder.HasKey(x => x.RuleId);

        builder.Property(x => x.RuleId).HasColumnName("rule_id").ValueGeneratedNever();
        builder.Property(x => x.SourceId).HasColumnName("source_id").IsRequired();
        builder.Property(x => x.CountryId).HasColumnName("country_id").IsRequired();
        builder.Property(x => x.ExternalLevelCode).HasColumnName("external_level_code").IsRequired();
        builder.Property(x => x.ExternalLevelRank).HasColumnName("external_level_rank").IsRequired();
        builder.Property(x => x.TargetScope).HasColumnName("target_scope").IsRequired();
        builder.Property(x => x.DatasetRef).HasColumnName("dataset_ref").IsRequired();
        builder.Property(x => x.PreferenceRole).HasColumnName("preference_role").IsRequired();
        builder.Property(x => x.LicenseCodeOverride).HasColumnName("license_code_override");
        builder.Property(x => x.AllowsCommercialOverride).HasColumnName("allows_commercial_override");
        builder.Property(x => x.HasShareAlikeOverride).HasColumnName("has_share_alike_override");
        builder.Property(x => x.AttributionOverride).HasColumnName("attribution_override");
        builder.Property(x => x.Notes).HasColumnName("notes");
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.HasOne<GeoSource>()
            .WithMany()
            .HasForeignKey(x => x.SourceId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Country>()
            .WithMany()
            .HasForeignKey(x => x.CountryId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
