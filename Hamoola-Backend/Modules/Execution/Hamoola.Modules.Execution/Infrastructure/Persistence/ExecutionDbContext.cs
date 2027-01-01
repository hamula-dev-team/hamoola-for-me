using System.Data;
using Hamoola.Modules.Execution.Application.Abstractions;
using Hamoola.Modules.Execution.Domain.Assignments;
using Hamoola.Modules.Execution.Domain.Claims;
using Hamoola.Modules.Execution.Domain.Delivery;
using Hamoola.Modules.Execution.Domain.Outbox;
using Hamoola.Modules.Execution.Domain.Ratings;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Execution.Infrastructure.Persistence;

/// <summary>Bounded Context DbContext for the <c>execution</c> PostgreSQL schema.</summary>
internal sealed class ExecutionDbContext(
    DbContextOptions<ExecutionDbContext> options)
    : DbContext(options), IExecutionDbContext
{
    public const string SchemaName = "execution";

    public DbSet<LoadAssignment> LoadAssignments => Set<LoadAssignment>();
    public DbSet<CapacityCommitment> CapacityCommitments => Set<CapacityCommitment>();
    public DbSet<LoadExecutionEvent> LoadExecutionEvents => Set<LoadExecutionEvent>();
    public DbSet<DeliveryProof> DeliveryProofs => Set<DeliveryProof>();
    public DbSet<PostClosureClaim> PostClosureClaims => Set<PostClosureClaim>();
    public DbSet<TripRating> TripRatings => Set<TripRating>();
    public DbSet<ExecutionOutboxMessage> OutboxMessages => Set<ExecutionOutboxMessage>();

    public void ClearTrackedChanges() => ChangeTracker.Clear();

    public async Task AcquireAdvisoryLockAsync(string lockKey, CancellationToken cancellationToken = default)
    {
        if (!Database.IsRelational())
        {
            return;
        }

        await Database.ExecuteSqlAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({lockKey}, 0));",
            cancellationToken);
    }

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
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ExecutionDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
