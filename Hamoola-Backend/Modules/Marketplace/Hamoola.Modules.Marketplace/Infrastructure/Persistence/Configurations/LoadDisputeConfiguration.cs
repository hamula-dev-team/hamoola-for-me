using Hamoola.Modules.Marketplace.Domain.Awarding;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Configurations;

internal sealed class LoadDisputeConfiguration : IEntityTypeConfiguration<LoadDispute>
{
    public void Configure(EntityTypeBuilder<LoadDispute> builder)
    {
        builder.ToTable("load_disputes", MarketplaceDbContext.SchemaName);
        builder.HasKey(x => x.DisputeId);

        builder.Property(x => x.DisputeCode).IsRequired();
        builder.Property(x => x.DisputeCategory).IsRequired();
        builder.Property(x => x.DisputeStatus).IsRequired();
        builder.Property(x => x.RaisedByRole).IsRequired();
        builder.Property(x => x.ClaimSummary).IsRequired();
        builder.Property(x => x.EvidenceSnapshotJson).HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.RecommendedOwnerAmount).HasPrecision(12, 2);
        builder.Property(x => x.RecommendedProviderAmount).HasPrecision(12, 2);
        builder.Property(x => x.FinalOwnerRefundAmount).HasPrecision(12, 2);
        builder.Property(x => x.FinalProviderReleaseAmount).HasPrecision(12, 2);
        builder.Property(x => x.ResolutionCurrency).HasColumnType("char(3)").IsRequired();
        builder.Property(x => x.ConcurrencyVersion).IsConcurrencyToken();
    }
}
