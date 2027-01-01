using Hamoola.Modules.Execution.Domain.Assignments;
using Hamoola.Modules.Execution.Domain.Claims;
using Hamoola.Modules.Execution.Domain.Delivery;
using Hamoola.Modules.Execution.Domain.Outbox;
using Hamoola.Modules.Execution.Domain.Ratings;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Execution.Application.Abstractions;

internal interface IExecutionDbContext
{
    DbSet<LoadAssignment> LoadAssignments { get; }
    DbSet<CapacityCommitment> CapacityCommitments { get; }
    DbSet<LoadExecutionEvent> LoadExecutionEvents { get; }
    DbSet<DeliveryProof> DeliveryProofs { get; }
    DbSet<PostClosureClaim> PostClosureClaims { get; }
    DbSet<TripRating> TripRatings { get; }
    DbSet<ExecutionOutboxMessage> OutboxMessages { get; }

    Task<T> ExecuteWithAdvisoryLockAsync<T>(
        string lockKey,
        Func<CancellationToken, Task<T>> action,
        Func<T, bool> shouldCommit,
        CancellationToken cancellationToken = default);

    Task AcquireAdvisoryLockAsync(string lockKey, CancellationToken cancellationToken = default) =>
        Task.CompletedTask;

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    void ClearTrackedChanges();
}
