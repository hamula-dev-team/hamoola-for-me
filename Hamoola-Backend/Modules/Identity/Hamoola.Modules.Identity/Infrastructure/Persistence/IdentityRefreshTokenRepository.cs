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

        return new IssuedIdentityRefreshToken(rawToken, entity.ExpiresAt);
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
                    return new IdentityRefreshRotationResult(IdentityRefreshRotationStatus.ReuseDetected);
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
                return new IdentityRefreshRotationResult(IdentityRefreshRotationStatus.AccountInactive, user, account);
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
                new IssuedIdentityRefreshToken(rawReplacement, replacement.ExpiresAt));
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

    public async Task RevokeByTokenHashAsync(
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
            return;
        }

        await RevokeFamilySqlAsync(token.TokenFamilyId, reason, nowUtc, cancellationToken);
    }

    public async Task RevokeAllForUserAsync(
        Guid userId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            UPDATE identity.refresh_tokens
            SET revoked_at = {nowUtc},
                revoke_reason = {reason}
            WHERE user_id = {userId}
              AND revoked_at IS NULL
            """,
            cancellationToken);

        DetachTrackedTokens();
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
                    }
                }
            }

            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            return issued;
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

    public async Task RevokeAllSecondarySessionsAsync(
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

        await query.ExecuteUpdateAsync(
            setters => setters
                .SetProperty(x => x.RevokedAt, nowUtc)
                .SetProperty(x => x.RevokeReason, reason),
            cancellationToken);

        DetachTrackedTokens();
    }

    public async Task RevokeByTrustedDeviceAsync(
        Guid trustedDeviceId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            UPDATE identity.refresh_tokens
            SET revoked_at = {nowUtc},
                revoke_reason = {reason}
            WHERE trusted_device_id = {trustedDeviceId}
              AND revoked_at IS NULL
            """,
            cancellationToken);

        DetachTrackedTokens();
    }

    public async Task RevokeOtherDevicesSessionsAsync(
        Guid userId,
        Guid? currentTrustedDeviceId,
        string? currentDeviceId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<IdentityRefreshToken>()
            .Where(x => x.UserId == userId && x.RevokedAt == null);

        if (currentTrustedDeviceId.HasValue)
        {
            query = query.Where(x => x.TrustedDeviceId != currentTrustedDeviceId.Value);
        }
        else if (!string.IsNullOrWhiteSpace(currentDeviceId))
        {
            var trimmedDeviceId = currentDeviceId.Trim();
            query = query.Where(x => x.DeviceId != trimmedDeviceId);
        }

        await query.ExecuteUpdateAsync(
            setters => setters
                .SetProperty(x => x.RevokedAt, nowUtc)
                .SetProperty(x => x.RevokeReason, reason),
            cancellationToken);

        DetachTrackedTokens();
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
