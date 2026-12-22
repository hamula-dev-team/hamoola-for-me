using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

internal sealed class StaffRefreshTokenRepository(
    StaffDbContext dbContext,
    IAdminAuthRepository adminAuthRepository) : IStaffRefreshTokenRepository
{
    public async Task<IssuedStaffRefreshToken> CreateAsync(
        Guid staffId,
        StaffRefreshMetadata metadata,
        DateTimeOffset expiresAt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var rawToken = RefreshTokenCrypto.GenerateOpaqueToken();
        var hash = RefreshTokenCrypto.HashToken(rawToken);
        var entity = StaffRefreshToken.Create(
            staffId,
            hash,
            metadata.ClientPlatform,
            metadata.DeviceId,
            expiresAt,
            nowUtc,
            metadata.ClientIp,
            metadata.UserAgent);

        dbContext.Set<StaffRefreshToken>().Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new IssuedStaffRefreshToken(rawToken, expiresAt);
    }

    public async Task<StaffRefreshRotationResult> RotateAsync(
        string tokenHash,
        StaffRefreshMetadata metadata,
        DateTimeOffset newExpiresAt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var token = await dbContext.Set<StaffRefreshToken>()
                .FromSqlInterpolated(
                    $"""
                    SELECT *
                    FROM staff.refresh_tokens
                    WHERE token_hash = {tokenHash}
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync(cancellationToken);

            if (token is null)
            {
                if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
                return new StaffRefreshRotationResult(StaffRefreshRotationStatus.InvalidOrExpired);
            }

            if (token.RevokedAt.HasValue)
            {
                // Replay of a rotated or revoked refresh token revokes the entire token family.
                await RevokeFamilySqlAsync(token.TokenFamilyId, "REUSE_DETECTED", nowUtc, cancellationToken);
                if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);
                return new StaffRefreshRotationResult(StaffRefreshRotationStatus.ReuseDetected);
            }

            if (token.ExpiresAt <= nowUtc)
            {
                token.Revoke("EXPIRED", nowUtc);
                await dbContext.SaveChangesAsync(cancellationToken);
                if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);
                return new StaffRefreshRotationResult(StaffRefreshRotationStatus.InvalidOrExpired);
            }

            var authContext = await adminAuthRepository.GetStaffAuthContextReadOnlyAsync(token.StaffId, cancellationToken);
            if (authContext is null || !authContext.Staff.CanSignIn())
            {
                await RevokeFamilySqlAsync(token.TokenFamilyId, "ACTOR_SUSPENDED", nowUtc, cancellationToken);
                if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);
                return new StaffRefreshRotationResult(StaffRefreshRotationStatus.AccountInactive);
            }

            if (authContext.ActiveRoles.Count == 0 || authContext.EffectivePermissions.Count == 0)
            {
                await RevokeFamilySqlAsync(token.TokenFamilyId, "NO_ACTIVE_PERMISSIONS", nowUtc, cancellationToken);
                if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);
                return new StaffRefreshRotationResult(StaffRefreshRotationStatus.NoActivePermissions);
            }

            var rawReplacement = RefreshTokenCrypto.GenerateOpaqueToken();
            var replacementHash = RefreshTokenCrypto.HashToken(rawReplacement);
            var replacement = StaffRefreshToken.Create(
                token.StaffId,
                replacementHash,
                metadata.ClientPlatform,
                metadata.DeviceId ?? token.DeviceId,
                newExpiresAt,
                nowUtc,
                metadata.ClientIp,
                metadata.UserAgent,
                token.TokenFamilyId);

            token.MarkRotated(replacement.Id, nowUtc);
            dbContext.Set<StaffRefreshToken>().Add(replacement);
            await dbContext.SaveChangesAsync(cancellationToken);
            if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);

            return new StaffRefreshRotationResult(
                StaffRefreshRotationStatus.Succeeded,
                authContext,
                new IssuedStaffRefreshToken(rawReplacement, newExpiresAt));
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    public async Task RevokeByTokenHashAsync(
        string tokenHash,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var token = await dbContext.Set<StaffRefreshToken>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.TokenHash == tokenHash, cancellationToken);

        if (token is null)
        {
            return;
        }

        await RevokeFamilySqlAsync(token.TokenFamilyId, reason, nowUtc, cancellationToken);
    }

    private Task<int> RevokeFamilySqlAsync(
        Guid tokenFamilyId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        return dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            UPDATE staff.refresh_tokens
            SET revoked_at = {nowUtc},
                revoke_reason = {reason}
            WHERE token_family_id = {tokenFamilyId}
              AND revoked_at IS NULL
            """,
            cancellationToken);
    }
}
