using Hamoola.BuildingBlocks.Contracts.Governance;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Identity.Infrastructure.Services;

/// <summary>
/// Authoritative Identity reader exposing global <see cref="AccountStatus"/> and <c>IsEnabled</c>
/// across module boundaries without leaking Identity persistence internals.
/// </summary>
public sealed class UserAccountStatusReader(
    ApplicationIdentityDbContext dbContext) : IUserAccountStatusReader
{
    public async Task<UserAccountStatusSnapshot> GetAccountStatusAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return new UserAccountStatusSnapshot(Guid.Empty, AccountStatus.Disabled, false, IsFound: false);
        }

        var row = await dbContext.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.Id, u.AccountStatus, u.IsEnabled })
            .FirstOrDefaultAsync(cancellationToken);

        return row is null
            ? new UserAccountStatusSnapshot(userId, AccountStatus.Disabled, false, IsFound: false)
            : new UserAccountStatusSnapshot(row.Id, row.AccountStatus, row.IsEnabled, IsFound: true);
    }
}

