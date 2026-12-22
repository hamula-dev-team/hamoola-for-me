using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class GeoSourceEntityMappingConfiguration : IEntityTypeConfiguration<GeoSourceEntityMapping>
{
    public void Configure(EntityTypeBuilder<GeoSourceEntityMapping> builder)
    {
        builder.ToTable("geo_source_entity_mappings");
        builder.HasKey(x => x.MappingId);

        builder.Property(x => x.MappingId).HasColumnName("mapping_id").ValueGeneratedNever();
        builder.Property(x => x.SourceId).HasColumnName("source_id").IsRequired();
        builder.Property(x => x.CountryId).HasColumnName("country_id").IsRequired();
        builder.Property(x => x.TargetScope).HasColumnName("target_scope").IsRequired();
        builder.Property(x => x.TargetEntityId).HasColumnName("target_entity_id").IsRequired();
        builder.Property(x => x.ExternalCode).HasColumnName("external_code").IsRequired();
        builder.Property(x => x.ExternalParentCode).HasColumnName("external_parent_code");
        builder.Property(x => x.ExternalName).HasColumnName("external_name");
        builder.Property(x => x.MatchConfidence).HasColumnName("match_confidence").HasPrecision(4, 3).IsRequired();
        builder.Property(x => x.IsVerified).HasColumnName("is_verified").IsRequired();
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
