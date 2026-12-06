using Hamoola.Identity.Application;
using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.Identity.Infrastructure;

public sealed class PostgreSqlVerificationProofStore(IServiceScopeFactory scopeFactory) : IVerificationProofStore
{
    private readonly SemaphoreSlim _mutex = new(1, 1);

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new StoreLease(_mutex);
    }

    public async Task<VerificationProofRecord?> FindByDigestAsync(string digest, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = await db.VerificationProofs.AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProofDigest == digest, cancellationToken);

        return entity is null ? null : MapToRecord(entity);
    }

    public async Task<VerificationProofRecord?> FindByRegistrationBindingAsync(Guid registrationBindingId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = await db.VerificationProofs.AsNoTracking()
            .FirstOrDefaultAsync(p => p.RegistrationBindingId == registrationBindingId, cancellationToken);

        return entity is null ? null : MapToRecord(entity);
    }

    public async Task CreateAsync(VerificationProofRecord proof, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var digestStr = Convert.ToHexString(proof.ProofDigest);
        var entity = new VerificationProof
        {
            Id = Guid.NewGuid(),
            RegistrationBindingId = proof.RegistrationBindingId,
            PhoneNumberE164 = proof.PhoneNumberE164,
            EncryptedProof = proof.EncryptedProof,
            ProofDigest = digestStr,
            KeyVersion = proof.HmacKeyVersion,
            EncryptionKeyVersion = proof.EncryptionKeyVersion,
            IsConsumed = false,
            CreatedAtUtc = proof.CreatedAtUtc,
            ExpiresAtUtc = proof.ExpiresAtUtc,
            ConsumedAtUtc = null
        };
        db.VerificationProofs.Add(entity);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task SaveAsync(VerificationProofRecord proof, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var digestStr = Convert.ToHexString(proof.ProofDigest);
        var existing = await db.VerificationProofs
            .FirstOrDefaultAsync(p => p.RegistrationBindingId == proof.RegistrationBindingId || p.ProofDigest == digestStr, cancellationToken);

        if (existing is not null)
        {
            var isConsumed = proof.IsConsumed || proof.ConsumedAtUtc is not null;
            // Nullable encrypted proof sanitization on consume (AD-021)
            existing.EncryptedProof = isConsumed || proof.EncryptedProof.Length == 0 ? null : proof.EncryptedProof;
            existing.ExpiresAtUtc = proof.ExpiresAtUtc;
            existing.IsConsumed = isConsumed;
            existing.ConsumedAtUtc = proof.ConsumedAtUtc;
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<bool> TryConsumeAsync(
        string digest,
        Guid registrationBindingId,
        string phoneNumberE164,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();

        if (db.Database.IsRelational())
        {
            var rowsAffected = await db.VerificationProofs
                .Where(p =>
                    p.ProofDigest == digest &&
                    p.RegistrationBindingId == registrationBindingId &&
                    p.PhoneNumberE164 == phoneNumberE164 &&
                    !p.IsConsumed &&
                    p.ConsumedAtUtc == null &&
                    p.ExpiresAtUtc > nowUtc)
                .ExecuteUpdateAsync(
                    setters => setters
                        .SetProperty(p => p.IsConsumed, true)
                        .SetProperty(p => p.ConsumedAtUtc, nowUtc)
                        .SetProperty(p => p.EncryptedProof, (byte[]?)null),
                    cancellationToken);

            return rowsAffected == 1;
        }

        await using var lease = await AcquireLockAsync(cancellationToken);
        var entity = await db.VerificationProofs
            .FirstOrDefaultAsync(
                p => p.ProofDigest == digest &&
                     p.RegistrationBindingId == registrationBindingId &&
                     p.PhoneNumberE164 == phoneNumberE164 &&
                     !p.IsConsumed &&
                     p.ConsumedAtUtc == null &&
                     p.ExpiresAtUtc > nowUtc,
                cancellationToken);
        if (entity is null)
        {
            return false;
        }

        entity.IsConsumed = true;
        entity.ConsumedAtUtc = nowUtc;
        entity.EncryptedProof = null;
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var removeBefore = nowUtc - TimeSpan.FromHours(24);
        var expired = await db.VerificationProofs
            .Where(p => p.ExpiresAtUtc <= removeBefore)
            .ToListAsync(cancellationToken);

        if (expired.Count > 0)
        {
            db.VerificationProofs.RemoveRange(expired);
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    private static VerificationProofRecord MapToRecord(VerificationProof p)
    {
        byte[] digest = [];
        try
        {
            digest = Convert.FromHexString(p.ProofDigest);
        }
        catch
        {
            // fallback
        }

        return new VerificationProofRecord
        {
            ProofDigest = digest,
            EncryptedProof = p.EncryptedProof ?? [],
            HmacKeyVersion = p.KeyVersion,
            EncryptionKeyVersion = p.EncryptionKeyVersion,
            RegistrationBindingId = p.RegistrationBindingId,
            PhoneNumberE164 = p.PhoneNumberE164,
            CreatedAtUtc = p.CreatedAtUtc,
            ExpiresAtUtc = p.ExpiresAtUtc,
            IsConsumed = p.IsConsumed,
            ConsumedAtUtc = p.ConsumedAtUtc
        };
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

