using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Domain.Awarding;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence;

/// <summary>Bounded Context DbContext for the <c>marketplace</c> PostgreSQL schema.</summary>
internal sealed class MarketplaceDbContext(
    DbContextOptions<MarketplaceDbContext> options)
    : DbContext(options), IMarketplaceDbContext
{
    public const string SchemaName = "marketplace";

    public DbSet<LoadPublishingCycle> LoadPublishingCycles => Set<LoadPublishingCycle>();
    public DbSet<LoadPublishingSnapshot> LoadPublishingSnapshots => Set<LoadPublishingSnapshot>();
    public DbSet<LoadPublicSearchIndex> LoadPublicSearchIndices => Set<LoadPublicSearchIndex>();
    public DbSet<LoadHold> LoadHolds => Set<LoadHold>();
    public DbSet<Bid> Bids => Set<Bid>();
    public DbSet<BidRevisionHistory> BidRevisionHistory => Set<BidRevisionHistory>();
    public DbSet<LoadAward> LoadAwards => Set<LoadAward>();
    public DbSet<LoadReversalRequest> LoadReversalRequests => Set<LoadReversalRequest>();
    public DbSet<LoadDispute> LoadDisputes => Set<LoadDispute>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(SchemaName);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(MarketplaceDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
