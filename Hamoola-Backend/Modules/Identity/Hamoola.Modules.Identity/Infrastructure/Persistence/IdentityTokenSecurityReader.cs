using Hamoola.BuildingBlocks.Realtime;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

/// <summary>
/// Read-only database snapshot reader for external portal user token validation on L1 cache miss.
/// Always repeats <c>RevokedAt == null</c> in LINQ queries so PostgreSQL uses deterministic covering partial indexes.
/// </summary>
internal sealed class IdentityTokenSecurityReader(IdentityDbContext dbContext) : IIdentityTokenSecurityReader
{
    public async Task<UserTokenSecuritySnapshot?> GetUserSnapshotAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return null;
        }

        var row = await dbContext.Set<User>()
            .AsNoTracking()
            .Where(x => x.Id == userId)
            .Select(x => new
            {
                x.Id,
                x.TokenVersion,
                x.GlobalStatus,
                x.LockedUntil
            })
            .FirstOrDefaultAsync(cancellationToken);

        return row is null
            ? null
            : new UserTokenSecuritySnapshot(
                row.Id,
                row.TokenVersion,
                IdentityEnumCodec.ToDatabaseValue(row.GlobalStatus),
                row.LockedUntil);
    }

    public async Task<TokenFamilySecuritySnapshot?> GetFamilySnapshotAsync(
        Guid tokenFamilyId,
        CancellationToken cancellationToken = default)
    {
        if (tokenFamilyId == Guid.Empty)
        {
            return null;
        }

        return await dbContext.Set<IdentityRefreshToken>()
            .AsNoTracking()
            .Where(x => x.TokenFamilyId == tokenFamilyId && x.RevokedAt == null)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new TokenFamilySecuritySnapshot(
                x.TokenFamilyId,
                x.UserId,
                x.TrustedDeviceId,
                x.ExpiresAt,
                x.RevokedAt))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<TrustedDeviceSecuritySnapshot?> GetDeviceSnapshotAsync(
        Guid trustedDeviceId,
        CancellationToken cancellationToken = default)
    {
        if (trustedDeviceId == Guid.Empty)
        {
            return null;
        }

        return await dbContext.TrustedDevices
            .AsNoTracking()
            .Where(x => x.Id == trustedDeviceId && x.RevokedAt == null)
            .Select(x => new TrustedDeviceSecuritySnapshot(
                x.Id,
                x.UserId,
                x.TrustExpiresAt,
                x.RevokedAt))
            .FirstOrDefaultAsync(cancellationToken);
    }
}
