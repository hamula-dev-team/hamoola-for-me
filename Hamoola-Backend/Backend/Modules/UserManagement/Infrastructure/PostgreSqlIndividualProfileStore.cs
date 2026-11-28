using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class PostgreSqlIndividualProfileStore(IServiceScopeFactory scopeFactory) : IIndividualProfileStore
{
    public async Task<IndividualRequesterProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var entity = await db.IndividualProfiles
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserProfileId == userProfileId, cancellationToken);

        return entity is null ? null : new IndividualRequesterProfile(entity.UserProfileId);
    }

    public async Task<bool> TryCreateAsync(IndividualRequesterProfile profile, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var exists = await db.IndividualProfiles.AnyAsync(p => p.UserProfileId == profile.UserProfileId, cancellationToken);
        if (exists) return false;

        db.IndividualProfiles.Add(new IndividualProfile
        {
            UserProfileId = profile.UserProfileId,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}

