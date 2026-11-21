using System.Collections.Concurrent;
using Hamoola.Identity.Application;

namespace Hamoola.Identity.Infrastructure;

public sealed class InMemoryPasswordRecoveryStore : IPasswordRecoveryStore
{
    private readonly ConcurrentDictionary<Guid, PasswordRecoveryRecord> _records = new();
    private readonly ConcurrentDictionary<string, Guid> _requestIdByTokenHash = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<string, List<DateTimeOffset>> _sendTimesByPhone = new(StringComparer.Ordinal);
    private readonly SemaphoreSlim _mutex = new(1, 1);

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new StoreLease(_mutex);
    }

    public Task<PasswordRecoveryRecord?> FindByIdAsync(Guid recoveryRequestId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindById(recoveryRequestId));

    public Task<PasswordRecoveryRecord?> FindByTokenHashAsync(byte[] tokenHash, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByTokenHash(tokenHash));

    public Task<IReadOnlyList<DateTimeOffset>> GetSendTimesAsync(string phoneNumberE164, CancellationToken cancellationToken = default) =>
        Task.FromResult(GetSendTimes(phoneNumberE164));

    public Task RecordSendAsync(string phoneNumberE164, DateTimeOffset sentAtUtc, CancellationToken cancellationToken = default)
    {
        RecordSend(phoneNumberE164, sentAtUtc);
        return Task.CompletedTask;
    }

    public Task SaveAsync(PasswordRecoveryRecord record, CancellationToken cancellationToken = default)
    {
        Save(record);
        return Task.CompletedTask;
    }

    public Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default)
    {
        RemoveExpired(nowUtc);
        return Task.CompletedTask;
    }

    public PasswordRecoveryRecord? FindById(Guid recoveryRequestId) => _records.GetValueOrDefault(recoveryRequestId);

    public PasswordRecoveryRecord? FindByTokenHash(ReadOnlySpan<byte> tokenHash)
    {
        var key = Convert.ToHexString(tokenHash);
        return _requestIdByTokenHash.TryGetValue(key, out var id) ? FindById(id) : null;
    }

    public IReadOnlyList<DateTimeOffset> GetSendTimes(string phoneNumberE164) =>
        _sendTimesByPhone.TryGetValue(phoneNumberE164, out var sentAt) ? sentAt.ToArray() : [];

    public void RecordSend(string phoneNumberE164, DateTimeOffset sentAtUtc)
    {
        var sentAt = _sendTimesByPhone.GetOrAdd(phoneNumberE164, _ => []);
        sentAt.Add(sentAtUtc);
    }

    public void Save(PasswordRecoveryRecord record)
    {
        var currentHash = record.RecoveryTokenHash is { Length: > 0 } hash
            ? Convert.ToHexString(hash)
            : null;
        foreach (var existingIndex in _requestIdByTokenHash
                     .Where(pair => pair.Value == record.RecoveryRequestId && pair.Key != currentHash)
                     .ToArray())
        {
            _requestIdByTokenHash.TryRemove(existingIndex.Key, out _);
        }

        _records[record.RecoveryRequestId] = record;
        if (currentHash is not null)
        {
            _requestIdByTokenHash[currentHash] = record.RecoveryRequestId;
        }
    }

    public void RemoveExpired(DateTimeOffset nowUtc)
    {
        var removeBefore = nowUtc - TimeSpan.FromHours(24);
        foreach (var record in _records.Values.Where(record => record.ExpiresAtUtc <= removeBefore).ToArray())
        {
            _records.TryRemove(record.RecoveryRequestId, out _);
            if (record.RecoveryTokenHash is { Length: > 0 } tokenHash)
            {
                _requestIdByTokenHash.TryRemove(Convert.ToHexString(tokenHash), out _);
            }
        }

        var sendCutoff = nowUtc - IdentityOtpPolicy.ResendWindow;
        foreach (var phone in _sendTimesByPhone.Keys.ToArray())
        {
            var remaining = _sendTimesByPhone[phone].Where(sentAt => sentAt > sendCutoff).ToList();
            if (remaining.Count == 0)
            {
                _sendTimesByPhone.TryRemove(phone, out _);
            }
            else
            {
                _sendTimesByPhone[phone] = remaining;
            }
        }
    }

    private sealed class StoreLease(SemaphoreSlim mutex) : IAsyncDisposable
    {
        private SemaphoreSlim? _mutex = mutex;

        public ValueTask DisposeAsync()
        {
            Interlocked.Exchange(ref _mutex, null)?.Release();
            return ValueTask.CompletedTask;
        }
    }
}
