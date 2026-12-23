using Hamoola.Modules.Administration.Domain.Catalogs;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class CatalogVersionConfiguration : IEntityTypeConfiguration<CatalogVersion>
{
    public void Configure(EntityTypeBuilder<CatalogVersion> builder)
    {
        builder.ToTable("catalog_versions");
        builder.HasKey(x => x.CatalogKey);

        builder.Property(x => x.CatalogKey).HasColumnName("catalog_key").IsRequired();
        builder.Property(x => x.CurrentVersion).HasColumnName("current_version").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();
    }
}
