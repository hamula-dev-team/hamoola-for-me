using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using System.Collections.Concurrent;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class InMemoryRegistrationStore : IRegistrationStore
{
    private readonly SemaphoreSlim _mutex = new(1, 1);
    private readonly ConcurrentDictionary<Guid, RegistrationOperation> _byIdempotencyKey = new();
    private readonly ConcurrentDictionary<Guid, RegistrationOperation> _byRegistrationBinding = new();

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new RegistrationStoreLease(_mutex);
    }

    public RegistrationOperation? FindByIdempotencyKey(Guid key, DateTimeOffset nowUtc)
    {
        if (!_byIdempotencyKey.TryGetValue(key, out var operation))
        {
            return null;
        }

        return operation.IdempotencyExpiresAtUtc > nowUtc ? operation : null;
    }

    public RegistrationOperation? FindOperationByRegistrationBindingId(Guid registrationBindingId) =>
        _byRegistrationBinding.GetValueOrDefault(registrationBindingId);

    public IReadOnlyCollection<RegistrationOperation> GetAllOperations() => _byRegistrationBinding.Values.ToArray();

    public RegistrationProcess? FindProcess(Guid registrationBindingId) =>
        _byRegistrationBinding.TryGetValue(registrationBindingId, out var operation) ? operation.Process : null;

    public void Create(RegistrationOperation operation)
    {
        var bindingId = operation.Process.RegistrationBindingId;
        if (!_byRegistrationBinding.TryAdd(bindingId, operation))
        {
            throw new InvalidOperationException("A registration binding already exists.");
        }

        if (!_byIdempotencyKey.TryAdd(operation.IdempotencyKey, operation))
        {
            _byRegistrationBinding.TryRemove(bindingId, out _);
            throw new InvalidOperationException("The idempotency key already exists.");
        }
    }

    public void Save(RegistrationOperation operation)
    {
        var bindingId = operation.Process.RegistrationBindingId;
        _byRegistrationBinding[bindingId] = operation;
        if (_byIdempotencyKey.TryGetValue(operation.IdempotencyKey, out var indexed) &&
            indexed.Process.RegistrationBindingId == bindingId)
        {
            _byIdempotencyKey[operation.IdempotencyKey] = operation;
        }
    }

    public void CleanupExpired(DateTimeOffset nowUtc)
    {
        foreach (var pair in _byIdempotencyKey.Where(pair => pair.Value.IdempotencyExpiresAtUtc <= nowUtc).ToArray())
        {
            _byIdempotencyKey.TryRemove(pair.Key, out _);
        }
    }
}

internal sealed class RegistrationStoreLease(SemaphoreSlim mutex) : IAsyncDisposable
{
    private SemaphoreSlim? _mutex = mutex;

    public ValueTask DisposeAsync()
    {
        Interlocked.Exchange(ref _mutex, null)?.Release();
        return ValueTask.CompletedTask;
    }
}
