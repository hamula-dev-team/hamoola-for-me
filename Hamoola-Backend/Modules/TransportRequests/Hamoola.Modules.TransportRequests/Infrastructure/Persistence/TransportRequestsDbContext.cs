using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Domain.Outbox;
using Hamoola.Modules.TransportRequests.Domain.SavedLocations;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Persistence;

/// <summary>Bounded Context DbContext for the <c>transport_requests</c> PostgreSQL schema.</summary>
internal sealed class TransportRequestsDbContext(
    DbContextOptions<TransportRequestsDbContext> options)
    : DbContext(options), ITransportRequestsDbContext
{
    public const string SchemaName = "transport_requests";

    public DbSet<Load> Loads => Set<Load>();
    public DbSet<LoadCreationBatch> LoadCreationBatches => Set<LoadCreationBatch>();
    public DbSet<LoadLocation> LoadLocations => Set<LoadLocation>();
    public DbSet<LoadItem> LoadItems => Set<LoadItem>();
    public DbSet<LoadHandlingRequirement> LoadHandlingRequirements => Set<LoadHandlingRequirement>();
    public DbSet<LoadAttachment> LoadAttachments => Set<LoadAttachment>();
    public DbSet<LoadDocumentRequirementSnapshot> LoadDocumentRequirementSnapshots => Set<LoadDocumentRequirementSnapshot>();
    public DbSet<LoadStatusHistory> LoadStatusHistory => Set<LoadStatusHistory>();
    public DbSet<ShipperSavedLocation> ShipperSavedLocations => Set<ShipperSavedLocation>();
    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    public PropertyEntry<TEntity, uint> RowVersionEntry<TEntity>(TEntity entity)
        where TEntity : class => Entry(entity).Property<uint>("RowVersion");

    public async Task ExecuteInTransactionAsync(Func<CancellationToken, Task> action, CancellationToken cancellationToken = default)
    {
        // Reuse ambient transaction if caller already opened one (e.g., nested gateway call or rollback-isolated tests).
        if (Database.CurrentTransaction is not null)
        {
            await action(cancellationToken);
            return;
        }

        var strategy = Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await Database.BeginTransactionAsync(cancellationToken);
            try
            {
                await action(cancellationToken);
                await tx.CommitAsync(cancellationToken);
            }
            catch
            {
                await tx.RollbackAsync(CancellationToken.None);
                ChangeTracker.Clear();
                throw;
            }
        });
    }

    public Task LockLoadRowForUpdateAsync(Guid loadId, CancellationToken cancellationToken = default) =>
        Database.ExecuteSqlInterpolatedAsync(
            $"SELECT 1 FROM transport_requests.loads WHERE load_id = {loadId} FOR UPDATE",
            cancellationToken);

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

        if (Database.CurrentTransaction is not null)
        {
            await Database.ExecuteSqlAsync(
                $"SELECT pg_advisory_xact_lock(hashtextextended({lockKey}, 0));",
                cancellationToken);
            return await action(cancellationToken);
        }

        var strategy = Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await Database.BeginTransactionAsync(cancellationToken);
            try
            {
                await Database.ExecuteSqlAsync(
                    $"SELECT pg_advisory_xact_lock(hashtextextended({lockKey}, 0));",
                    cancellationToken);

                var result = await action(cancellationToken);
                if (shouldCommit(result))
                {
                    await tx.CommitAsync(cancellationToken);
                }
                else
                {
                    await tx.RollbackAsync(CancellationToken.None);
                    ChangeTracker.Clear();
                }

                return result;
            }
            catch
            {
                await tx.RollbackAsync(CancellationToken.None);
                ChangeTracker.Clear();
                throw;
            }
        });
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(SchemaName);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(TransportRequestsDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
