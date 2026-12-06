using System.Collections.Concurrent;
using Hamoola.Identity.Application;

namespace Hamoola.Identity.Infrastructure;

public sealed class InMemoryVerificationProofStore : IVerificationProofStore
{
    private readonly SemaphoreSlim _mutex = new(1, 1);
    private readonly ConcurrentDictionary<string, VerificationProofRecord> _byDigest = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<Guid, string> _digestByBinding = new();

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new SemaphoreLease(_mutex);
    }

    public Task<VerificationProofRecord?> FindByDigestAsync(string digest, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByDigest(digest));

    public Task<VerificationProofRecord?> FindByRegistrationBindingAsync(Guid registrationBindingId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByRegistrationBinding(registrationBindingId));

    public Task CreateAsync(VerificationProofRecord proof, CancellationToken cancellationToken = default)
    {
        Create(proof);
        return Task.CompletedTask;
    }

    public Task SaveAsync(VerificationProofRecord proof, CancellationToken cancellationToken = default)
    {
        Save(proof);
        return Task.CompletedTask;
    }

    public async Task<bool> TryConsumeAsync(
        string digest,
        Guid registrationBindingId,
        string phoneNumberE164,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        await using var lease = await AcquireLockAsync(cancellationToken);
        var record = FindByDigest(digest);
        if (record is null ||
            record.IsConsumed ||
            record.ConsumedAtUtc is not null ||
            record.ExpiresAtUtc <= nowUtc ||
            record.RegistrationBindingId != registrationBindingId ||
            !string.Equals(record.PhoneNumberE164, phoneNumberE164, StringComparison.Ordinal))
        {
            return false;
        }

        record.IsConsumed = true;
        record.ConsumedAtUtc = nowUtc;
        return true;
    }

    public Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default)
    {
        RemoveExpired(nowUtc);
        return Task.CompletedTask;
    }

    public VerificationProofRecord? FindByDigest(string digest) => _byDigest.GetValueOrDefault(digest);

    public VerificationProofRecord? FindByRegistrationBinding(Guid registrationBindingId) =>
        _digestByBinding.TryGetValue(registrationBindingId, out var digest)
            ? _byDigest.GetValueOrDefault(digest)
            : null;

    public void Create(VerificationProofRecord proof)
    {
        var digest = Convert.ToHexString(proof.ProofDigest);
        _byDigest[digest] = proof;
        _digestByBinding[proof.RegistrationBindingId] = digest;
    }

    public void Save(VerificationProofRecord proof)
    {
        var digest = Convert.ToHexString(proof.ProofDigest);
        var existingDigest = _digestByBinding.GetValueOrDefault(proof.RegistrationBindingId);
        if (existingDigest is not null && !string.Equals(existingDigest, digest, StringComparison.Ordinal))
        {
            _byDigest.TryRemove(existingDigest, out _);
        }

        _byDigest[digest] = proof;
        _digestByBinding[proof.RegistrationBindingId] = digest;
    }

    public void RemoveExpired(DateTimeOffset nowUtc)
    {
        foreach (var pair in _byDigest.Where(pair => pair.Value.ExpiresAtUtc <= nowUtc).ToArray())
        {
            _byDigest.TryRemove(pair.Key, out _);
            _digestByBinding.TryRemove(pair.Value.RegistrationBindingId, out _);
        }
    }
}
