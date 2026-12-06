using System.Collections.Concurrent;
using Hamoola.Identity.Application;

namespace Hamoola.Identity.Infrastructure;

public sealed class InMemoryOtpStore : IOtpStore
{
    private readonly SemaphoreSlim _mutex = new(1, 1);
    private readonly ConcurrentDictionary<Guid, OtpChallengeRecord> _challengesById = new();
    private readonly ConcurrentDictionary<Guid, Guid> _latestChallengeIdByBinding = new();
    private readonly Dictionary<string, List<DateTimeOffset>> _sendTimes = new(StringComparer.Ordinal);

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new SemaphoreLease(_mutex);
    }

    public Task<OtpChallengeRecord?> FindByRegistrationBindingIdAsync(Guid registrationBindingId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByRegistrationBindingId(registrationBindingId));

    public Task<OtpChallengeRecord?> FindLatestByPhoneNumberAsync(string phoneNumberE164, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindLatestByPhoneNumber(phoneNumberE164));

    public Task<IReadOnlyList<DateTimeOffset>> GetSendTimesAsync(string phoneNumberE164, CancellationToken cancellationToken = default) =>
        Task.FromResult(GetSendTimes(phoneNumberE164));

    public Task RecordSendAsync(string phoneNumberE164, DateTimeOffset sentAtUtc, CancellationToken cancellationToken = default)
    {
        RecordSend(phoneNumberE164, sentAtUtc);
        return Task.CompletedTask;
    }

    public Task SaveAsync(OtpChallengeRecord challenge, CancellationToken cancellationToken = default)
    {
        Save(challenge);
        return Task.CompletedTask;
    }

    public Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default)
    {
        RemoveExpired(nowUtc);
        return Task.CompletedTask;
    }

    public OtpChallengeRecord? FindByRegistrationBindingId(Guid registrationBindingId) =>
        _latestChallengeIdByBinding.TryGetValue(registrationBindingId, out var challengeId)
            ? _challengesById.GetValueOrDefault(challengeId)
            : null;

    public OtpChallengeRecord? FindLatestByPhoneNumber(string phoneNumberE164) =>
        _challengesById.Values
            .Where(challenge => string.Equals(challenge.PhoneNumberE164, phoneNumberE164, StringComparison.Ordinal))
            .MaxBy(challenge => challenge.CreatedAtUtc);

    public IReadOnlyList<DateTimeOffset> GetSendTimes(string phoneNumberE164) =>
        _sendTimes.TryGetValue(phoneNumberE164, out var values) ? values.ToArray() : [];

    public void RecordSend(string phoneNumberE164, DateTimeOffset sentAtUtc)
    {
        if (!_sendTimes.TryGetValue(phoneNumberE164, out var values))
        {
            values = [];
            _sendTimes[phoneNumberE164] = values;
        }

        values.Add(sentAtUtc);
    }

    public void Save(OtpChallengeRecord challenge)
    {
        _challengesById[challenge.ChallengeId] = challenge;
        var current = FindByRegistrationBindingId(challenge.RegistrationBindingId);
        if (current is null || current.CreatedAtUtc <= challenge.CreatedAtUtc)
        {
            _latestChallengeIdByBinding[challenge.RegistrationBindingId] = challenge.ChallengeId;
        }
    }

    public void RemoveExpired(DateTimeOffset nowUtc)
    {
        var removeBefore = nowUtc - IdentityOtpPolicy.ExpiredChallengeRetention;
        foreach (var expired in _challengesById.Values.Where(
                     challenge => challenge.ExpiresAtUtc <= removeBefore).ToArray())
        {
            _challengesById.TryRemove(expired.ChallengeId, out _);
            if (_latestChallengeIdByBinding.TryGetValue(expired.RegistrationBindingId, out var latestId) &&
                latestId == expired.ChallengeId)
            {
                _latestChallengeIdByBinding.TryRemove(expired.RegistrationBindingId, out _);
            }
        }

        var cutoff = nowUtc - IdentityOtpPolicy.ResendWindow;
        foreach (var phone in _sendTimes.Keys.ToArray())
        {
            var remaining = _sendTimes[phone].Where(sentAt => sentAt > cutoff).ToList();
            if (remaining.Count == 0)
            {
                _sendTimes.Remove(phone);
            }
            else
            {
                _sendTimes[phone] = remaining;
            }
        }
    }
}

internal sealed class SemaphoreLease(SemaphoreSlim semaphore) : IAsyncDisposable
{
    private SemaphoreSlim? _semaphore = semaphore;

    public ValueTask DisposeAsync()
    {
        Interlocked.Exchange(ref _semaphore, null)?.Release();
        return ValueTask.CompletedTask;
    }
}
