using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.Identity.Application;
using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.Identity.Infrastructure;

public sealed class PostgreSqlOtpStore(IServiceScopeFactory scopeFactory) : IOtpStore
{
    private readonly SemaphoreSlim _mutex = new(1, 1);

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new StoreLease(_mutex);
    }

    public async Task<OtpChallengeRecord?> FindByRegistrationBindingIdAsync(Guid registrationBindingId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = await db.OtpChallenges.AsNoTracking()
            .Where(c => c.RegistrationBindingId == registrationBindingId)
            .OrderByDescending(c => c.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        return entity is null ? null : MapToRecord(entity);
    }

    public async Task<OtpChallengeRecord?> FindLatestByPhoneNumberAsync(string phoneNumberE164, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = await db.OtpChallenges.AsNoTracking()
            .Where(c => c.PhoneNumber == phoneNumberE164)
            .OrderByDescending(c => c.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        return entity is null ? null : MapToRecord(entity);
    }

    public async Task<IReadOnlyList<DateTimeOffset>> GetSendTimesAsync(string phoneNumberE164, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var sendTimes = await db.OtpSendLogs.AsNoTracking()
            .Where(l => l.PhoneNumber == phoneNumberE164)
            .OrderBy(l => l.SentAtUtc)
            .Select(l => l.SentAtUtc)
            .ToListAsync(cancellationToken);

        return sendTimes;
    }

    public async Task RecordSendAsync(string phoneNumberE164, DateTimeOffset sentAtUtc, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        db.OtpSendLogs.Add(new OtpSendLog
        {
            Id = Guid.NewGuid(),
            PhoneNumber = phoneNumberE164,
            SentAtUtc = sentAtUtc
        });
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task SaveAsync(OtpChallengeRecord challenge, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var existing = await db.OtpChallenges.FirstOrDefaultAsync(c => c.Id == challenge.ChallengeId, cancellationToken);
        var codeHashStr = Convert.ToHexString(challenge.OtpDigest);

        if (existing is null)
        {
            db.OtpChallenges.Add(new OtpChallenge
            {
                Id = challenge.ChallengeId,
                RegistrationBindingId = challenge.RegistrationBindingId,
                PhoneNumber = challenge.PhoneNumberE164,
                CodeHash = codeHashStr,
                HmacKeyVersion = challenge.HmacKeyVersion,
                CreatedAtUtc = challenge.CreatedAtUtc,
                ExpiresAtUtc = challenge.ExpiresAtUtc,
                ResendAvailableAtUtc = challenge.ResendAvailableAtUtc,
                AttemptCount = challenge.FailedAttempts,
                ResendCount = challenge.ResendCount,
                State = (int)challenge.State,
                IsConsumed = challenge.State == IdentityOtpChallengeState.Verified,
                ConsumedAtUtc = challenge.State == IdentityOtpChallengeState.Verified ? DateTimeOffset.UtcNow : null
            });
        }
        else
        {
            existing.CodeHash = codeHashStr;
            existing.HmacKeyVersion = challenge.HmacKeyVersion;
            existing.ExpiresAtUtc = challenge.ExpiresAtUtc;
            existing.ResendAvailableAtUtc = challenge.ResendAvailableAtUtc;
            existing.AttemptCount = challenge.FailedAttempts;
            existing.ResendCount = challenge.ResendCount;
            existing.State = (int)challenge.State;
            existing.IsConsumed = challenge.State == IdentityOtpChallengeState.Verified;
            if (existing.IsConsumed && existing.ConsumedAtUtc is null)
            {
                existing.ConsumedAtUtc = DateTimeOffset.UtcNow;
            }
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var removeBefore = nowUtc - IdentityOtpPolicy.ExpiredChallengeRetention;
        var expiredChallenges = await db.OtpChallenges
            .Where(c => c.ExpiresAtUtc <= removeBefore)
            .ToListAsync(cancellationToken);

        if (expiredChallenges.Count > 0)
        {
            db.OtpChallenges.RemoveRange(expiredChallenges);
        }

        var cutoff = nowUtc - IdentityOtpPolicy.ResendWindow;
        var oldLogs = await db.OtpSendLogs
            .Where(l => l.SentAtUtc <= cutoff)
            .ToListAsync(cancellationToken);

        if (oldLogs.Count > 0)
        {
            db.OtpSendLogs.RemoveRange(oldLogs);
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private static OtpChallengeRecord MapToRecord(OtpChallenge c)
    {
        byte[] digest = [];
        try
        {
            digest = Convert.FromHexString(c.CodeHash);
        }
        catch
        {
            // fallback if not hex string
        }

        return new OtpChallengeRecord
        {
            ChallengeId = c.Id,
            RegistrationBindingId = c.RegistrationBindingId,
            PhoneNumberE164 = c.PhoneNumber,
            OtpDigest = digest,
            HmacKeyVersion = c.HmacKeyVersion,
            CreatedAtUtc = c.CreatedAtUtc,
            ExpiresAtUtc = c.ExpiresAtUtc,
            ResendAvailableAtUtc = c.ResendAvailableAtUtc,
            FailedAttempts = c.AttemptCount,
            ResendCount = c.ResendCount,
            State = (IdentityOtpChallengeState)c.State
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
