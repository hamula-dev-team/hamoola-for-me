using System.Collections.Concurrent;
using Hamoola.Identity.Application;

namespace Hamoola.Identity.Infrastructure;

public sealed class InMemoryProvisioningRequestStore : IProvisioningRequestStore
{
    private readonly ConcurrentDictionary<Guid, ProvisioningRequestRecord> _records = new();
    private readonly SemaphoreSlim _mutex = new(1, 1);

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new ProvisioningRequestLease(_mutex);
    }

    public Task<ProvisioningRequestRecord?> FindAsync(Guid provisioningRequestId, CancellationToken cancellationToken = default) =>
        Task.FromResult(Find(provisioningRequestId));

    public Task<bool> TryCreateAsync(ProvisioningRequestRecord record, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryCreate(record));

    public ProvisioningRequestRecord? Find(Guid provisioningRequestId) =>
        _records.GetValueOrDefault(provisioningRequestId);

    public bool TryCreate(ProvisioningRequestRecord record) =>
        _records.TryAdd(record.ProvisioningRequestId, record);

    private sealed class ProvisioningRequestLease(SemaphoreSlim mutex) : IAsyncDisposable
    {
        private SemaphoreSlim? _mutex = mutex;

        public ValueTask DisposeAsync()
        {
            Interlocked.Exchange(ref _mutex, null)?.Release();
            return ValueTask.CompletedTask;
        }
    }
}
