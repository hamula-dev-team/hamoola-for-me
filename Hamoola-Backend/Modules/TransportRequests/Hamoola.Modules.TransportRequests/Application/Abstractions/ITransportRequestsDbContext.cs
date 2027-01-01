using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Domain.Outbox;
using Hamoola.Modules.TransportRequests.Domain.SavedLocations;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;

namespace Hamoola.Modules.TransportRequests.Application.Abstractions;

internal interface ITransportRequestsDbContext
{
    DbSet<Load> Loads { get; }
    DbSet<LoadCreationBatch> LoadCreationBatches { get; }
    DbSet<LoadLocation> LoadLocations { get; }
    DbSet<LoadItem> LoadItems { get; }
    DbSet<LoadHandlingRequirement> LoadHandlingRequirements { get; }
    DbSet<LoadAttachment> LoadAttachments { get; }
    DbSet<LoadDocumentRequirementSnapshot> LoadDocumentRequirementSnapshots { get; }
    DbSet<LoadStatusHistory> LoadStatusHistory { get; }
    DbSet<ShipperSavedLocation> ShipperSavedLocations { get; }
    DbSet<OutboxMessage> OutboxMessages { get; }

    PropertyEntry<TEntity, uint> RowVersionEntry<TEntity>(TEntity entity)
        where TEntity : class;

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);

    async Task ExecuteInTransactionAsync(Func<CancellationToken, Task> action, CancellationToken cancellationToken = default) =>
        await action(cancellationToken);

    async Task<T> ExecuteWithAdvisoryLockAsync<T>(
        string lockKey,
        Func<CancellationToken, Task<T>> action,
        Func<T, bool> shouldCommit,
        CancellationToken cancellationToken = default) =>
        await action(cancellationToken);

    Task LockLoadRowForUpdateAsync(Guid loadId, CancellationToken cancellationToken = default) =>
        Task.CompletedTask;
}
