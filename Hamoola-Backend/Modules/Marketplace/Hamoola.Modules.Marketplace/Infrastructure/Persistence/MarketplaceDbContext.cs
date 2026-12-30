using System.Data;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Domain.Awarding;
using Hamoola.Modules.Marketplace.Domain.Outbox;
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
    public DbSet<MarketplaceOutboxMessage> OutboxMessages => Set<MarketplaceOutboxMessage>();

    public async Task<T> ExecuteWithAdvisoryLockAsync<T>(
        string lockKey,
        Func<CancellationToken, Task<T>> action,
        Func<T, bool> shouldCommit,
        CancellationToken cancellationToken = default)
    {
        if (!Database.IsRelational())
        {
            return await action(cancellationToken);
        }

        var ownsTransaction = Database.CurrentTransaction is null;
        await using var tx = ownsTransaction
            ? await Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken)
            : null;

        try
        {
            await Database.ExecuteSqlAsync(
                $"SELECT pg_advisory_xact_lock(hashtextextended({lockKey}, 0));",
                cancellationToken);

            var result = await action(cancellationToken);
            if (ownsTransaction && tx is not null)
            {
                if (shouldCommit(result))
                {
                    await tx.CommitAsync(cancellationToken);
                }
                else
                {
                    await tx.RollbackAsync(cancellationToken);
                    ChangeTracker.Clear();
                }
            }

            return result;
        }
        catch
        {
            if (ownsTransaction && tx is not null)
            {
                await tx.RollbackAsync(cancellationToken);
                ChangeTracker.Clear();
            }

            throw;
        }
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(SchemaName);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(MarketplaceDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
