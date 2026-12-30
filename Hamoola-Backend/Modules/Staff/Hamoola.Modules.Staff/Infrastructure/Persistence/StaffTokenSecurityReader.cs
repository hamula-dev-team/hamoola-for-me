using Hamoola.BuildingBlocks.Realtime;
using Hamoola.Modules.Staff.Domain.Entities;
using Hamoola.Modules.Staff.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

/// <summary>
/// Read-only database snapshot reader for internal staff token validation on L1 cache miss.
/// Always repeats <c>RevokedAt == null</c> in LINQ queries so PostgreSQL uses deterministic covering partial indexes.
/// </summary>
internal sealed class StaffTokenSecurityReader(StaffDbContext dbContext) : IStaffTokenSecurityReader
{
    public async Task<StaffTokenSecuritySnapshot?> GetStaffSnapshotAsync(
        Guid staffId,
        CancellationToken cancellationToken = default)
    {
        if (staffId == Guid.Empty)
        {
            return null;
        }

        var row = await dbContext.Set<AdminStaff>()
            .AsNoTracking()
            .Where(x => x.Id == staffId)
            .Select(x => new
            {
                x.Id,
                x.TokenVersion,
                x.EmploymentStatus,
                x.LockedUntil
            })
            .FirstOrDefaultAsync(cancellationToken);

        return row is null
            ? null
            : new StaffTokenSecuritySnapshot(
                row.Id,
                row.TokenVersion,
                AdminEnumCodec.ToDatabaseValue(row.EmploymentStatus),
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

        return await dbContext.Set<StaffRefreshToken>()
            .AsNoTracking()
            .Where(x => x.TokenFamilyId == tokenFamilyId && x.RevokedAt == null)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new TokenFamilySecuritySnapshot(
                x.TokenFamilyId,
                x.StaffId,
                null,
                x.ExpiresAt,
                x.RevokedAt))
            .FirstOrDefaultAsync(cancellationToken);
    }
}
