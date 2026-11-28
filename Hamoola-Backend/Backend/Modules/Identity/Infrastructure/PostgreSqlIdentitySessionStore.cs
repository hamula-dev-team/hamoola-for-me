using Hamoola.Identity.Application;
using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.Identity.Infrastructure;

public sealed class PostgreSqlIdentitySessionStore(IServiceScopeFactory scopeFactory) : IIdentitySessionStore
{
    private static readonly TimeSpan SessionRetention = TimeSpan.FromDays(90);
    private readonly SemaphoreSlim _mutex = new(1, 1);

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new StoreLease(_mutex);
    }

    public async Task<IdentitySessionRecord?> FindSessionAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = await db.UserSessions.AsNoTracking().FirstOrDefaultAsync(s => s.Id == sessionId, cancellationToken);
        return entity is null ? null : MapToSessionRecord(entity);
    }

    public async Task<RefreshTokenRecord?> FindRefreshTokenAsync(byte[] tokenHash, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = await db.RefreshTokens.AsNoTracking().FirstOrDefaultAsync(r => r.TokenHash == tokenHash, cancellationToken);
        return entity is null ? null : MapToTokenRecord(entity);
    }

    public async Task<IReadOnlyList<IdentitySessionRecord>> FindSessionsForUserAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entities = await db.UserSessions.AsNoTracking()
            .Where(s => s.UserId == userId)
            .ToListAsync(cancellationToken);
        return entities.Select(MapToSessionRecord).ToArray();
    }

    public async Task<IReadOnlyList<RefreshTokenRecord>> FindRefreshTokensAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entities = await db.RefreshTokens.AsNoTracking()
            .Where(r => r.SessionId == sessionId)
            .ToListAsync(cancellationToken);
        return entities.Select(MapToTokenRecord).ToArray();
    }

    public async Task<IReadOnlyList<RefreshTokenRecord>> FindRefreshTokenFamilyAsync(Guid tokenFamilyId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entities = await db.RefreshTokens.AsNoTracking()
            .Where(r => r.TokenFamilyId == tokenFamilyId)
            .ToListAsync(cancellationToken);
        return entities.Select(MapToTokenRecord).ToArray();
    }

    public async Task CreateSessionAsync(IdentitySessionRecord session, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = new UserSession
        {
            Id = session.SessionId,
            UserId = session.UserId,
            DeviceId = "system",
            IsActive = session.RevokedAtUtc is null,
            IsAdministrativeSession = session.IsAdministrativeSession,
            CreatedAtUtc = session.CreatedAtUtc,
            LastActivityAtUtc = session.LastActivityAtUtc,
            ExpiresAtUtc = session.RefreshTokenExpiresAtUtc,
            RefreshTokenExpiresAtUtc = session.RefreshTokenExpiresAtUtc,
            RevokedAtUtc = session.RevokedAtUtc,
            RevokeReason = session.RevocationReason
        };
        db.UserSessions.Add(entity);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task CreateRefreshTokenAsync(RefreshTokenRecord token, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = new RefreshToken
        {
            Id = token.TokenId,
            SessionId = token.SessionId,
            TokenFamilyId = token.TokenFamilyId,
            TokenHash = token.TokenHash,
            CreatedAtUtc = token.IssuedAtUtc,
            ExpiresAtUtc = token.ExpiresAtUtc,
            IsRevoked = token.State == RefreshTokenState.Revoked,
            ReplacedByTokenId = token.ReplacedByTokenId,
            RotatedAtUtc = token.RotatedAtUtc,
            RevokedAtUtc = token.RevokedAtUtc
        };
        db.RefreshTokens.Add(entity);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task SaveSessionAsync(IdentitySessionRecord session, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var existing = await db.UserSessions.FirstOrDefaultAsync(s => s.Id == session.SessionId, cancellationToken);
        if (existing is not null)
        {
            existing.LastActivityAtUtc = session.LastActivityAtUtc;
            existing.RefreshTokenExpiresAtUtc = session.RefreshTokenExpiresAtUtc;
            existing.ExpiresAtUtc = session.RefreshTokenExpiresAtUtc;
            existing.RevokedAtUtc = session.RevokedAtUtc;
            existing.RevokeReason = session.RevocationReason;
            existing.IsActive = session.RevokedAtUtc is null;
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task SaveRefreshTokenAsync(RefreshTokenRecord token, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var existing = await db.RefreshTokens.FirstOrDefaultAsync(r => r.Id == token.TokenId, cancellationToken);
        if (existing is not null)
        {
            existing.IsRevoked = token.State == RefreshTokenState.Revoked;
            existing.ReplacedByTokenId = token.ReplacedByTokenId;
            existing.RotatedAtUtc = token.RotatedAtUtc;
            existing.RevokedAtUtc = token.RevokedAtUtc;
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<int> RevokeAllSessionsAsync(Guid userId, DateTimeOffset nowUtc, string reason, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var sessions = await db.UserSessions
            .Where(s => s.UserId == userId && s.RevokedAtUtc == null)
            .ToListAsync(cancellationToken);

        foreach (var s in sessions)
        {
            s.IsActive = false;
            s.RevokedAtUtc = nowUtc;
            s.RevokeReason = reason;
        }

        var sessionIds = sessions.Select(s => s.Id).ToList();
        var tokens = await db.RefreshTokens
            .Where(r => sessionIds.Contains(r.SessionId) && !r.IsRevoked)
            .ToListAsync(cancellationToken);

        foreach (var t in tokens)
        {
            t.IsRevoked = true;
            t.RevokedAtUtc = nowUtc;
        }

        await db.SaveChangesAsync(cancellationToken);
        return sessions.Count;
    }

    public async Task<bool> IsSessionActiveAsync(Guid sessionId, Guid userId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        return await db.UserSessions.AsNoTracking().AnyAsync(
            s => s.Id == sessionId &&
                 s.UserId == userId &&
                 s.IsActive &&
                 s.RevokedAtUtc == null &&
                 s.ExpiresAtUtc > nowUtc,
            cancellationToken);
    }

    public async Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var cutoff = nowUtc - SessionRetention;
        var expiredSessions = await db.UserSessions
            .Where(s => s.ExpiresAtUtc <= cutoff)
            .ToListAsync(cancellationToken);

        if (expiredSessions.Count > 0)
        {
            db.UserSessions.RemoveRange(expiredSessions);
            await db.SaveChangesAsync(cancellationToken);
        }
    }

    private static IdentitySessionRecord MapToSessionRecord(UserSession s) =>
        new()
        {
            SessionId = s.Id,
            UserId = s.UserId,
            CreatedAtUtc = s.CreatedAtUtc,
            LastActivityAtUtc = s.LastActivityAtUtc,
            RefreshTokenExpiresAtUtc = s.RefreshTokenExpiresAtUtc,
            IsAdministrativeSession = s.IsAdministrativeSession,
            RevokedAtUtc = s.RevokedAtUtc,
            RevocationReason = s.RevokeReason
        };

    private static RefreshTokenRecord MapToTokenRecord(RefreshToken r)
    {
        var state = r.IsRevoked
            ? RefreshTokenState.Revoked
            : (r.RotatedAtUtc.HasValue ? RefreshTokenState.Replaced : RefreshTokenState.Active);

        return new RefreshTokenRecord
        {
            TokenId = r.Id,
            SessionId = r.SessionId,
            TokenFamilyId = r.TokenFamilyId,
            TokenHash = r.TokenHash,
            IssuedAtUtc = r.CreatedAtUtc,
            ExpiresAtUtc = r.ExpiresAtUtc,
            State = state,
            ReplacedByTokenId = r.ReplacedByTokenId,
            RotatedAtUtc = r.RotatedAtUtc,
            RevokedAtUtc = r.RevokedAtUtc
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

