using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

/// <summary>
/// Reads the authoritative UserProfile identity and AccountType for an authenticated user ID.
/// </summary>
public sealed class UserProfileIdentityReader : IUserProfileIdentityReader
{
    private readonly UserManagementDbContext _dbContext;

    public UserProfileIdentityReader(UserManagementDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<UserProfileIdentityResult> GetByUserIdAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return new UserProfileIdentityResult(false, userId, Guid.Empty, null, null);
        }

        var profile = await _dbContext.UserProfiles
            .AsNoTracking()
            .Where(p => p.UserId == userId)
            .Select(p => new
            {
                p.Id,
                p.UserId,
                AccountType = p.AccountType.ToString(),
                p.FullName
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (profile is null)
        {
            return new UserProfileIdentityResult(false, userId, Guid.Empty, null, null);
        }

        return new UserProfileIdentityResult(
            IsFound: true,
            UserId: profile.UserId,
            UserProfileId: profile.Id,
            AccountType: profile.AccountType,
            FullName: profile.FullName);
    }
}

