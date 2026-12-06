using System.Collections.Concurrent;
using Hamoola.Identity.Application;

namespace Hamoola.Identity.Infrastructure;

public sealed class InMemoryIdentitySessionStore : IIdentitySessionStore
{
    private static readonly TimeSpan SessionRetention = TimeSpan.FromDays(90);
    private readonly ConcurrentDictionary<Guid, IdentitySessionRecord> _sessions = new();
    private readonly ConcurrentDictionary<Guid, RefreshTokenRecord> _refreshTokensById = new();
    private readonly ConcurrentDictionary<string, Guid> _refreshTokenIdByHash = new(StringComparer.Ordinal);
    private readonly SemaphoreSlim _mutex = new(1, 1);

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new StoreLease(_mutex);
    }

    public Task<IdentitySessionRecord?> FindSessionAsync(Guid sessionId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindSession(sessionId));

    public Task<RefreshTokenRecord?> FindRefreshTokenAsync(byte[] tokenHash, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindRefreshToken(tokenHash));

    public Task<IReadOnlyList<IdentitySessionRecord>> FindSessionsForUserAsync(Guid userId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindSessionsForUser(userId));

    public Task<IReadOnlyList<RefreshTokenRecord>> FindRefreshTokensAsync(Guid sessionId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindRefreshTokens(sessionId));

    public Task<IReadOnlyList<RefreshTokenRecord>> FindRefreshTokenFamilyAsync(Guid tokenFamilyId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindRefreshTokenFamily(tokenFamilyId));

    public Task CreateSessionAsync(IdentitySessionRecord session, CancellationToken cancellationToken = default)
    {
        CreateSession(session);
        return Task.CompletedTask;
    }

    public Task CreateRefreshTokenAsync(RefreshTokenRecord token, CancellationToken cancellationToken = default)
    {
        CreateRefreshToken(token);
        return Task.CompletedTask;
    }

    public Task SaveSessionAsync(IdentitySessionRecord session, CancellationToken cancellationToken = default)
    {
        SaveSession(session);
        return Task.CompletedTask;
    }

    public Task SaveRefreshTokenAsync(RefreshTokenRecord token, CancellationToken cancellationToken = default)
    {
        SaveRefreshToken(token);
        return Task.CompletedTask;
    }

    public Task<int> RevokeAllSessionsAsync(Guid userId, DateTimeOffset nowUtc, string reason, CancellationToken cancellationToken = default) =>
        Task.FromResult(RevokeAllSessions(userId, nowUtc, reason));

    public Task<bool> IsSessionActiveAsync(Guid sessionId, Guid userId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default) =>
        Task.FromResult(IsSessionActive(sessionId, userId, nowUtc));

    public Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default)
    {
        RemoveExpired(nowUtc);
        return Task.CompletedTask;
    }

    public IdentitySessionRecord? FindSession(Guid sessionId) => _sessions.GetValueOrDefault(sessionId);

    public RefreshTokenRecord? FindRefreshToken(ReadOnlySpan<byte> tokenHash)
    {
        var hashKey = Convert.ToHexString(tokenHash);
        return _refreshTokenIdByHash.TryGetValue(hashKey, out var id)
            ? _refreshTokensById.GetValueOrDefault(id)
            : null;
    }

    public IReadOnlyList<IdentitySessionRecord> FindSessionsForUser(Guid userId) =>
        _sessions.Values.Where(session => session.UserId == userId).ToArray();

    public IReadOnlyList<RefreshTokenRecord> FindRefreshTokens(Guid sessionId) =>
        _refreshTokensById.Values.Where(token => token.SessionId == sessionId).ToArray();

    public IReadOnlyList<RefreshTokenRecord> FindRefreshTokenFamily(Guid tokenFamilyId) =>
        _refreshTokensById.Values.Where(token => token.TokenFamilyId == tokenFamilyId).ToArray();

    public void CreateSession(IdentitySessionRecord session) => _sessions.TryAdd(session.SessionId, session);

    public void CreateRefreshToken(RefreshTokenRecord token)
    {
        var hashKey = Convert.ToHexString(token.TokenHash);
        if (!_refreshTokenIdByHash.TryAdd(hashKey, token.TokenId))
        {
            throw new InvalidOperationException("Refresh token hash must be unique.");
        }

        if (!_refreshTokensById.TryAdd(token.TokenId, token))
        {
            _refreshTokenIdByHash.TryRemove(hashKey, out _);
            throw new InvalidOperationException("Refresh token id must be unique.");
        }
    }

    public void SaveSession(IdentitySessionRecord session) => _sessions[session.SessionId] = session;

    public void SaveRefreshToken(RefreshTokenRecord token) => _refreshTokensById[token.TokenId] = token;

    public int RevokeAllSessions(Guid userId, DateTimeOffset nowUtc, string reason)
    {
        var active = FindSessionsForUser(userId).Where(session => session.RevokedAtUtc is null).ToArray();
        foreach (var session in active)
        {
            RevokeSession(session, nowUtc, reason);
        }

        return active.Length;
    }

    public bool IsSessionActive(Guid sessionId, Guid userId, DateTimeOffset nowUtc)
    {
        var session = FindSession(sessionId);
        return session is not null
            && session.UserId == userId
            && session.RevokedAtUtc is null
            && session.RefreshTokenExpiresAtUtc > nowUtc;
    }

    public void RemoveExpired(DateTimeOffset nowUtc)
    {
        foreach (var session in _sessions.Values)
        {
            if (session.RevokedAtUtc is null && session.RefreshTokenExpiresAtUtc <= nowUtc)
            {
                RevokeSession(session, session.RefreshTokenExpiresAtUtc, "Expired");
            }
        }

        var removeSessions = _sessions.Values
            .Where(session => session.RevokedAtUtc is { } revokedAt && revokedAt + SessionRetention <= nowUtc)
            .Select(session => session.SessionId)
            .ToHashSet();
        foreach (var token in _refreshTokensById.Values)
        {
            if (removeSessions.Contains(token.SessionId) || token.ExpiresAtUtc + SessionRetention <= nowUtc)
            {
                _refreshTokensById.TryRemove(token.TokenId, out _);
                _refreshTokenIdByHash.TryRemove(Convert.ToHexString(token.TokenHash), out _);
            }
            else if (token.State == RefreshTokenState.Active && token.ExpiresAtUtc <= nowUtc)
            {
                token.State = RefreshTokenState.Expired;
                SaveRefreshToken(token);
            }
        }

        foreach (var sessionId in removeSessions)
        {
            _sessions.TryRemove(sessionId, out _);
        }
    }

    private void RevokeSession(IdentitySessionRecord session, DateTimeOffset nowUtc, string reason)
    {
        session.RevokedAtUtc ??= nowUtc;
        session.RevocationReason ??= reason;
        SaveSession(session);
        foreach (var token in FindRefreshTokens(session.SessionId))
        {
            if (token.State is RefreshTokenState.Active or RefreshTokenState.Replaced)
            {
                token.State = RefreshTokenState.Revoked;
                token.RevokedAtUtc = nowUtc;
                SaveRefreshToken(token);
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
