using Hamoola.Identity.Application;
using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.Identity.Infrastructure;

public sealed class PostgreSqlPasswordRecoveryStore(IServiceScopeFactory scopeFactory) : IPasswordRecoveryStore
{
    private readonly SemaphoreSlim _mutex = new(1, 1);

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new StoreLease(_mutex);
    }

    public async Task<PasswordRecoveryRecord?> FindByIdAsync(Guid recoveryRequestId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = await db.PasswordRecoveries.AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == recoveryRequestId, cancellationToken);

        return entity is null ? null : MapToRecord(entity);
    }

    public async Task<PasswordRecoveryRecord?> FindByTokenHashAsync(byte[] tokenHash, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = await db.PasswordRecoveries.AsNoTracking()
            .FirstOrDefaultAsync(r => r.RecoveryTokenHash == tokenHash, cancellationToken);

        return entity is null ? null : MapToRecord(entity);
    }

    public async Task<IReadOnlyList<DateTimeOffset>> GetSendTimesAsync(string phoneNumberE164, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var sendTimes = await db.PasswordRecoverySendLogs.AsNoTracking()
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
        db.PasswordRecoverySendLogs.Add(new PasswordRecoverySendLog
        {
            Id = Guid.NewGuid(),
            PhoneNumber = phoneNumberE164,
            SentAtUtc = sentAtUtc
        });
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task SaveAsync(PasswordRecoveryRecord record, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var existing = await db.PasswordRecoveries
            .FirstOrDefaultAsync(r => r.Id == record.RecoveryRequestId, cancellationToken);

        if (existing is null)
        {
            db.PasswordRecoveries.Add(new PasswordRecovery
            {
                Id = record.RecoveryRequestId,
                UserId = record.UserId,
                PhoneNumber = record.PhoneNumberE164,
                OtpHash = record.OtpDigest,
                RecoveryTokenHash = record.RecoveryTokenHash,
                CanVerifyOtp = record.CanVerifyOtp,
                FailedAttempts = record.FailedAttempts,
                IsCompleted = record.IsCompleted,
                CreatedAtUtc = record.CreatedAtUtc,
                ExpiresAtUtc = record.ExpiresAtUtc,
                ResendAvailableAtUtc = record.ResendAvailableAtUtc,
                RecoveryTokenExpiresAtUtc = record.RecoveryTokenExpiresAtUtc
            });
        }
        else
        {
            existing.OtpHash = record.OtpDigest;
            existing.RecoveryTokenHash = record.RecoveryTokenHash;
            existing.CanVerifyOtp = record.CanVerifyOtp;
            existing.FailedAttempts = record.FailedAttempts;
            existing.IsCompleted = record.IsCompleted;
            existing.ExpiresAtUtc = record.ExpiresAtUtc;
            existing.ResendAvailableAtUtc = record.ResendAvailableAtUtc;
            existing.RecoveryTokenExpiresAtUtc = record.RecoveryTokenExpiresAtUtc;
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var removeBefore = nowUtc - TimeSpan.FromHours(24);
        var expired = await db.PasswordRecoveries
            .Where(r => r.ExpiresAtUtc <= removeBefore)
            .ToListAsync(cancellationToken);

        if (expired.Count > 0)
        {
            db.PasswordRecoveries.RemoveRange(expired);
        }

        var cutoff = nowUtc - IdentityOtpPolicy.ResendWindow;
        var oldLogs = await db.PasswordRecoverySendLogs
            .Where(l => l.SentAtUtc <= cutoff)
            .ToListAsync(cancellationToken);

        if (oldLogs.Count > 0)
        {
            db.PasswordRecoverySendLogs.RemoveRange(oldLogs);
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private static PasswordRecoveryRecord MapToRecord(PasswordRecovery r) =>
        new()
        {
            RecoveryRequestId = r.Id,
            UserId = r.UserId,
            PhoneNumberE164 = r.PhoneNumber,
            OtpDigest = r.OtpHash ?? [],
            CreatedAtUtc = r.CreatedAtUtc,
            ExpiresAtUtc = r.ExpiresAtUtc,
            ResendAvailableAtUtc = r.ResendAvailableAtUtc,
            CanVerifyOtp = r.CanVerifyOtp,
            FailedAttempts = r.FailedAttempts,
            RecoveryTokenHash = r.RecoveryTokenHash,
            RecoveryTokenExpiresAtUtc = r.RecoveryTokenExpiresAtUtc,
            IsCompleted = r.IsCompleted
        };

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

