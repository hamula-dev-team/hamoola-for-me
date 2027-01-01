using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class IdentityRefreshTokenRepository(IdentityDbContext dbContext) : IIdentityRefreshTokenRepository
{
    public async Task<IssuedIdentityRefreshToken> CreateAsync(
        Guid userId,
        Guid portalAccountId,
        IdentityRefreshMetadata metadata,
        DateTimeOffset expiresAt,
        DateTimeOffset absoluteExpiresAt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken,
        Guid? trustedDeviceId = null,
        string? deviceName = null)
    {
        var rawToken = RefreshTokenCrypto.GenerateOpaqueToken();
        var hash = RefreshTokenCrypto.HashToken(rawToken);
        var entity = IdentityRefreshToken.Create(
            userId,
            portalAccountId,
            hash,
            metadata.ClientPlatform,
            metadata.DeviceId,
            expiresAt,
            absoluteExpiresAt,
            nowUtc,
            metadata.ClientIp,
            metadata.UserAgent,
            trustedDeviceId: trustedDeviceId,
            deviceName: deviceName ?? metadata.DeviceName);

        dbContext.Set<IdentityRefreshToken>().Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new IssuedIdentityRefreshToken(rawToken, entity.ExpiresAt, entity.TokenFamilyId, entity.TrustedDeviceId);
    }

    public async Task<IdentityRefreshRotationResult> RotateAsync(
        string tokenHash,
        IdentityRefreshMetadata metadata,
        DateTimeOffset newExpiresAt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var ownsTx = dbContext.Database.CurrentTransaction is null;
        var tx = ownsTx
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : dbContext.Database.CurrentTransaction!;

        try
        {
            var token = await dbContext.Set<IdentityRefreshToken>()
                .FromSqlInterpolated(
                    $"""
                    SELECT *
                    FROM identity.refresh_tokens
                    WHERE token_hash = {tokenHash}
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync(cancellationToken);

            if (token is null)
            {
                if (ownsTx) await tx.RollbackAsync(cancellationToken);
                return new IdentityRefreshRotationResult(IdentityRefreshRotationStatus.InvalidOrExpired);
            }

            if (token.RevokedAt.HasValue)
            {
                if (string.Equals(token.RevokeReason, "ROTATED", StringComparison.Ordinal))
                {
                    // Replay of an already-rotated token revokes the entire device session family.
                    await RevokeFamilySqlAsync(token.TokenFamilyId, "REUSE_DETECTED", nowUtc, cancellationToken);
                    if (ownsTx) await tx.CommitAsync(cancellationToken);
                    return new IdentityRefreshRotationResult(
                        IdentityRefreshRotationStatus.ReuseDetected,
                        RevokedTokenFamilyId: token.TokenFamilyId,
                        TrustedDeviceId: token.TrustedDeviceId);
                }

                // Token was already explicitly revoked (e.g. LOGOUT or PASSWORD_RESET); preserve its original audit reason.
                if (ownsTx) await tx.RollbackAsync(cancellationToken);
                return new IdentityRefreshRotationResult(IdentityRefreshRotationStatus.InvalidOrExpired);
            }

            if (token.ExpiresAt <= nowUtc || token.AbsoluteExpiresAt <= nowUtc)
            {
                token.Revoke("EXPIRED", nowUtc);
                await dbContext.SaveChangesAsync(cancellationToken);
                if (ownsTx) await tx.CommitAsync(cancellationToken);
                return new IdentityRefreshRotationResult(IdentityRefreshRotationStatus.InvalidOrExpired);
            }

            var user = await dbContext.Set<User>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.Id == token.UserId, cancellationToken);
            var account = await dbContext.Set<UserPortalAccount>()
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.Id == token.PortalAccountId && x.UserId == token.UserId, cancellationToken);

            if (user is null ||
                account is null ||
                !user.IsPhoneVerified ||
                !user.HasPassword ||
                (user.GlobalStatus != UserGlobalStatus.Active &&
                    user.GlobalStatus != UserGlobalStatus.PendingDeletion) ||
                user.IsTemporarilyLocked(nowUtc) ||
                account.AccountStatus != PortalAccountStatus.Active)
            {
                await RevokeFamilySqlAsync(token.TokenFamilyId, "ACTOR_SUSPENDED", nowUtc, cancellationToken);
                if (ownsTx) await tx.CommitAsync(cancellationToken);
                return new IdentityRefreshRotationResult(
                    IdentityRefreshRotationStatus.AccountInactive,
                    user,
                    account,
                    RevokedTokenFamilyId: token.TokenFamilyId,
                    TrustedDeviceId: token.TrustedDeviceId);
            }

            if (token.TrustedDeviceId.HasValue)
            {
                var activeDevice = await dbContext.TrustedDevices
                    .AsNoTracking()
                    .Where(x => x.Id == token.TrustedDeviceId.Value && x.RevokedAt == null)
                    .Select(x => new { x.Id, x.TrustExpiresAt })
                    .FirstOrDefaultAsync(cancellationToken);

                if (activeDevice is null ||
                    (activeDevice.TrustExpiresAt.HasValue && activeDevice.TrustExpiresAt.Value <= nowUtc))
                {
                    await RevokeFamilySqlAsync(token.TokenFamilyId, "DEVICE_UNTRUSTED", nowUtc, cancellationToken);
                    if (ownsTx) await tx.CommitAsync(cancellationToken);
                    return new IdentityRefreshRotationResult(
                        IdentityRefreshRotationStatus.DeviceUntrusted,
                        user,
                        account,
                        RevokedTokenFamilyId: token.TokenFamilyId,
                        TrustedDeviceId: token.TrustedDeviceId);
                }
            }

            var rawReplacement = RefreshTokenCrypto.GenerateOpaqueToken();
            var replacementHash = RefreshTokenCrypto.HashToken(rawReplacement);
            var cappedExpiresAt = newExpiresAt <= token.AbsoluteExpiresAt ? newExpiresAt : token.AbsoluteExpiresAt;
            var replacement = IdentityRefreshToken.Create(
                token.UserId,
                token.PortalAccountId,
                replacementHash,
                metadata.ClientPlatform,
                metadata.DeviceId ?? token.DeviceId,
                cappedExpiresAt,
                token.AbsoluteExpiresAt,
                nowUtc,
                metadata.ClientIp,
                metadata.UserAgent,
                token.TokenFamilyId,
                token.TrustedDeviceId,
                metadata.DeviceName ?? token.DeviceName);

            token.MarkRotated(replacement.Id, nowUtc);
            dbContext.Set<IdentityRefreshToken>().Add(replacement);
            await dbContext.SaveChangesAsync(cancellationToken);
            if (ownsTx) await tx.CommitAsync(cancellationToken);

            return new IdentityRefreshRotationResult(
                IdentityRefreshRotationStatus.Succeeded,
                user,
                account,
                new IssuedIdentityRefreshToken(rawReplacement, replacement.ExpiresAt, replacement.TokenFamilyId, replacement.TrustedDeviceId),
                replacement.TokenFamilyId,
                replacement.TrustedDeviceId);
        }
        catch
        {
            if (ownsTx) await tx.RollbackAsync(cancellationToken);
            throw;
        }
        finally
        {
            if (ownsTx) await tx.DisposeAsync();
        }
    }

    public async Task<Guid?> RevokeByTokenHashAsync(
        string tokenHash,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var token = await dbContext.Set<IdentityRefreshToken>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.TokenHash == tokenHash, cancellationToken);

        if (token is null)
        {
            return null;
        }

        await RevokeFamilySqlAsync(token.TokenFamilyId, reason, nowUtc, cancellationToken);
        return token.TokenFamilyId;
    }

    public async Task<IReadOnlyList<Guid>> RevokeAllForUserAsync(
        Guid userId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<IdentityRefreshToken>()
            .Where(x => x.UserId == userId && x.RevokedAt == null);

        var familyIds = await query
            .Select(x => x.TokenFamilyId)
            .Distinct()
            .ToListAsync(cancellationToken);

        if (familyIds.Count == 0)
        {
            return Array.Empty<Guid>();
        }

        await query.ExecuteUpdateAsync(
            setters => setters
                .SetProperty(x => x.RevokedAt, nowUtc)
                .SetProperty(x => x.RevokeReason, reason),
            cancellationToken);

        DetachTrackedTokens();
        return familyIds;
    }

    public async Task<IssuedIdentityRefreshToken> CreateWithCapAsync(
        Guid userId,
        Guid portalAccountId,
        IdentityRefreshMetadata metadata,
        DateTimeOffset expiresAt,
        DateTimeOffset absoluteExpiresAt,
        DateTimeOffset nowUtc,
        int maxActiveSessions,
        CancellationToken cancellationToken,
        Guid? trustedDeviceId = null,
        string? deviceName = null)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var revokedFamilyIds = new List<Guid>();

            if (dbContext.Database.IsNpgsql())
            {
                var userIdText = userId.ToString();
                var portalAccountIdText = portalAccountId.ToString();
                await dbContext.Database.ExecuteSqlInterpolatedAsync(
                    $"SELECT pg_advisory_xact_lock(hashtext({userIdText}), hashtext({portalAccountIdText}))",
                    cancellationToken);
            }

            var trimmedDeviceId = string.IsNullOrWhiteSpace(metadata.DeviceId) ? null : metadata.DeviceId.Trim();
            if (trustedDeviceId.HasValue || trimmedDeviceId is not null)
            {
                var sameDeviceQuery = dbContext.Set<IdentityRefreshToken>()
                    .Where(x => x.UserId == userId &&
                                x.PortalAccountId == portalAccountId &&
                                x.RevokedAt == null);

                sameDeviceQuery = trustedDeviceId.HasValue
                    ? sameDeviceQuery.Where(x => x.TrustedDeviceId == trustedDeviceId.Value)
                    : sameDeviceQuery.Where(x => x.TrustedDeviceId == null && x.DeviceId == trimmedDeviceId);

                var sameDeviceFamilyIds = await sameDeviceQuery
                    .Select(x => x.TokenFamilyId)
                    .Distinct()
                    .ToListAsync(cancellationToken);

                if (sameDeviceFamilyIds.Count > 0)
                {
                    if (dbContext.Database.IsRelational())
                    {
                        await sameDeviceQuery.ExecuteUpdateAsync(
                            setters => setters
                                .SetProperty(x => x.RevokedAt, nowUtc)
                                .SetProperty(x => x.RevokeReason, "DEVICE_SESSION_REPLACED"),
                            cancellationToken);
                        DetachTrackedTokens();
                    }
                    else
                    {
                        var tokensToRevoke = await sameDeviceQuery.ToListAsync(cancellationToken);
                        foreach (var token in tokensToRevoke)
                        {
                            token.Revoke("DEVICE_SESSION_REPLACED", nowUtc);
                        }

                        await dbContext.SaveChangesAsync(cancellationToken);
                    }

                    revokedFamilyIds.AddRange(sameDeviceFamilyIds);
                }
            }

            var issued = await CreateAsync(
                userId,
                portalAccountId,
                metadata,
                expiresAt,
                absoluteExpiresAt,
                nowUtc,
                cancellationToken,
                trustedDeviceId,
                deviceName);

            if (maxActiveSessions > 0)
            {
                var primaryDeviceIds = await dbContext.TrustedDevices
                    .AsNoTracking()
                    .Where(x => x.UserId == userId && x.IsPrimary && x.RevokedAt == null)
                    .Select(x => x.Id)
                    .ToListAsync(cancellationToken);

                var activeTokens = await dbContext.Set<IdentityRefreshToken>()
                    .AsNoTracking()
                    .Where(x => x.UserId == userId && x.RevokedAt == null && x.ExpiresAt > nowUtc)
                    .OrderBy(x => x.CreatedAt)
                    .ToListAsync(cancellationToken);

                var excess = activeTokens.Count - maxActiveSessions;
                if (excess > 0)
                {
                    var secondaryToRevoke = activeTokens
                        .Where(x => !x.TrustedDeviceId.HasValue || !primaryDeviceIds.Contains(x.TrustedDeviceId.Value))
                        .Take(excess)
                        .Select(x => x.TokenFamilyId)
                        .Distinct()
                        .ToList();

                    foreach (var familyId in secondaryToRevoke)
                    {
                        await RevokeFamilySqlAsync(familyId, "MAX_SESSIONS_EXCEEDED", nowUtc, cancellationToken);
                        revokedFamilyIds.Add(familyId);
                    }
                }
            }

            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            return issued with
            {
                RevokedTokenFamilyIds = revokedFamilyIds.Count == 0
                    ? Array.Empty<Guid>()
                    : revokedFamilyIds.Distinct().ToArray()
            };
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task<IReadOnlyList<ActiveUserSessionSnapshot>> ListActiveSessionsAsync(
        Guid userId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        return await dbContext.Set<IdentityRefreshToken>()
            .AsNoTracking()
            .Where(x => x.UserId == userId && x.RevokedAt == null && x.ExpiresAt > nowUtc)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new ActiveUserSessionSnapshot(
                x.TokenFamilyId,
                x.ClientPlatform,
                x.DeviceId,
                x.ClientIp,
                x.UserAgent,
                x.CreatedAt,
                x.ExpiresAt))
            .ToListAsync(cancellationToken);
    }

    public async Task<Guid?> ResolveFamilyIdByTokenHashAsync(
        string tokenHash,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(tokenHash))
        {
            return null;
        }

        return await dbContext.Set<IdentityRefreshToken>()
            .AsNoTracking()
            .Where(x => x.TokenHash == tokenHash && x.RevokedAt == null)
            .Select(x => (Guid?)x.TokenFamilyId)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<RevokeSecondarySessionStatus> RevokeSecondarySessionByFamilyAsync(
        Guid userId,
        Guid tokenFamilyId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var active = await dbContext.Set<IdentityRefreshToken>()
            .AsNoTracking()
            .Where(x => x.UserId == userId &&
                        x.TokenFamilyId == tokenFamilyId &&
                        x.RevokedAt == null &&
                        x.ExpiresAt > nowUtc)
            .Select(x => new { x.TrustedDeviceId })
            .FirstOrDefaultAsync(cancellationToken);

        if (active is null)
        {
            return RevokeSecondarySessionStatus.NotFound;
        }

        if (active.TrustedDeviceId.HasValue)
        {
            var isPrimary = await dbContext.TrustedDevices
                .AsNoTracking()
                .AnyAsync(x => x.Id == active.TrustedDeviceId.Value && x.IsPrimary && x.RevokedAt == null, cancellationToken);

            if (isPrimary)
            {
                return RevokeSecondarySessionStatus.IsPrimaryProtected;
            }
        }

        await RevokeFamilySqlAsync(tokenFamilyId, reason, nowUtc, cancellationToken);
        return RevokeSecondarySessionStatus.Succeeded;
    }

    public async Task<IReadOnlyList<Guid>> RevokeAllSecondarySessionsAsync(
        Guid userId,
        Guid? exceptFamilyId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var primaryDeviceIds = await dbContext.TrustedDevices
            .AsNoTracking()
            .Where(x => x.UserId == userId && x.IsPrimary && x.RevokedAt == null)
            .Select(x => x.Id)
            .ToListAsync(cancellationToken);

        var query = dbContext.Set<IdentityRefreshToken>()
            .Where(x => x.UserId == userId && x.RevokedAt == null);

        if (exceptFamilyId.HasValue)
        {
            query = query.Where(x => x.TokenFamilyId != exceptFamilyId.Value);
        }

        if (primaryDeviceIds.Count > 0)
        {
            query = query.Where(x => !x.TrustedDeviceId.HasValue || !primaryDeviceIds.Contains(x.TrustedDeviceId.Value));
        }

        var familyIds = await query
            .Select(x => x.TokenFamilyId)
            .Distinct()
            .ToListAsync(cancellationToken);

        if (familyIds.Count == 0)
        {
            return Array.Empty<Guid>();
        }

        await query.ExecuteUpdateAsync(
            setters => setters
                .SetProperty(x => x.RevokedAt, nowUtc)
                .SetProperty(x => x.RevokeReason, reason),
            cancellationToken);

        DetachTrackedTokens();
        return familyIds;
    }

    public async Task<IReadOnlyList<Guid>> RevokeByTrustedDeviceAsync(
        Guid trustedDeviceId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<IdentityRefreshToken>()
            .Where(x => x.TrustedDeviceId == trustedDeviceId && x.RevokedAt == null);

        var familyIds = await query
            .Select(x => x.TokenFamilyId)
            .Distinct()
            .ToListAsync(cancellationToken);

        if (familyIds.Count == 0)
        {
            return Array.Empty<Guid>();
        }

        await query.ExecuteUpdateAsync(
            setters => setters
                .SetProperty(x => x.RevokedAt, nowUtc)
                .SetProperty(x => x.RevokeReason, reason),
            cancellationToken);

        DetachTrackedTokens();
        return familyIds;
    }

    public async Task<IReadOnlyList<Guid>> RevokeOtherDevicesSessionsAsync(
        Guid userId,
        Guid? currentTokenFamilyId,
        Guid? currentTrustedDeviceId,
        string? currentDeviceId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var hasFamily = currentTokenFamilyId.HasValue && currentTokenFamilyId.Value != Guid.Empty;
        var hasTrustedDevice = currentTrustedDeviceId.HasValue && currentTrustedDeviceId.Value != Guid.Empty;
        var hasDeviceId = !string.IsNullOrWhiteSpace(currentDeviceId);

        if (!hasFamily && !hasTrustedDevice && !hasDeviceId)
        {
            throw new InvalidOperationException(
                "At least one current session or device identifier (tokenFamilyId, trustedDeviceId, or deviceId) is required to revoke other sessions.");
        }

        var query = dbContext.Set<IdentityRefreshToken>()
            .Where(x => x.UserId == userId && x.RevokedAt == null);

        if (hasFamily)
        {
            var familyId = currentTokenFamilyId!.Value;
            query = query.Where(x => x.TokenFamilyId != familyId);
        }

        if (hasTrustedDevice)
        {
            var trustedId = currentTrustedDeviceId!.Value;
            query = query.Where(x => x.TrustedDeviceId == null || x.TrustedDeviceId != trustedId);
        }
        else if (hasDeviceId)
        {
            var trimmedDeviceId = currentDeviceId!.Trim();
            query = query.Where(x => x.DeviceId == null || x.DeviceId != trimmedDeviceId);
        }

        var familyIds = await query
            .Select(x => x.TokenFamilyId)
            .Distinct()
            .ToListAsync(cancellationToken);

        if (familyIds.Count == 0)
        {
            return Array.Empty<Guid>();
        }

        await query.ExecuteUpdateAsync(
            setters => setters
                .SetProperty(x => x.RevokedAt, nowUtc)
                .SetProperty(x => x.RevokeReason, reason),
            cancellationToken);

        DetachTrackedTokens();
        return familyIds;
    }

    public async Task<HashSet<Guid>> GetActiveTrustedDeviceIdsAsync(
        Guid userId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var ids = await dbContext.Set<IdentityRefreshToken>()
            .AsNoTracking()
            .Where(x => x.UserId == userId &&
                        x.TrustedDeviceId.HasValue &&
                        x.RevokedAt == null &&
                        x.ExpiresAt > nowUtc)
            .Select(x => x.TrustedDeviceId!.Value)
            .Distinct()
            .ToListAsync(cancellationToken);

        return ids.ToHashSet();
    }

    private async Task<int> RevokeFamilySqlAsync(
        Guid tokenFamilyId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var updated = await dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            UPDATE identity.refresh_tokens
            SET revoked_at = {nowUtc},
                revoke_reason = {reason}
            WHERE token_family_id = {tokenFamilyId}
              AND revoked_at IS NULL
            """,
            cancellationToken);

        DetachTrackedTokens();
        return updated;
    }

    private void DetachTrackedTokens()
    {
        foreach (var entry in dbContext.ChangeTracker.Entries<IdentityRefreshToken>().ToList())
        {
            entry.State = EntityState.Detached;
        }
    }
}
