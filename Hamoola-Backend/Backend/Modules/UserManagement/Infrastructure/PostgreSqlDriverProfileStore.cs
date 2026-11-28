using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class PostgreSqlDriverProfileStore(IServiceScopeFactory scopeFactory) : IDriverProfileStore
{
    public async Task<DriverProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var entity = await db.DriverProfiles
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserProfileId == userProfileId, cancellationToken);

        if (entity is null) return null;

        return new DriverProfile(entity.UserProfileId)
        {
            DriverLicenseNumber = entity.DriverLicenseNumber,
            LicenseExpiryDate = entity.LicenseExpiryDate,
            LicenseType = entity.LicenseType,
            UpdatedAtUtc = entity.UpdatedAtUtc,
            LicenseData = entity.DriverLicenseNumber is null ? null : new DriverLicenseData
            {
                LicenseNumber = entity.DriverLicenseNumber,
                ExpiryDate = entity.LicenseExpiryDate,
                Category = entity.LicenseType
            }
        };
    }

    public async Task<bool> TryCreateAsync(DriverProfile profile, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var exists = await db.DriverProfiles.AnyAsync(p => p.UserProfileId == profile.UserProfileId, cancellationToken);
        if (exists) return false;

        db.DriverProfiles.Add(new DriverProfile
        {
            UserProfileId = profile.UserProfileId,
            DriverLicenseNumber = profile.LicenseData?.LicenseNumber ?? profile.DriverLicenseNumber,
            LicenseExpiryDate = profile.LicenseData?.ExpiryDate ?? profile.LicenseExpiryDate,
            LicenseType = profile.LicenseData?.Category ?? profile.LicenseType,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<bool> TryUpdateAsync(DriverProfile profile, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var entity = await db.DriverProfiles.FirstOrDefaultAsync(p => p.UserProfileId == profile.UserProfileId, cancellationToken);
        if (entity is null) return false;

        entity.DriverLicenseNumber = profile.LicenseData?.LicenseNumber ?? profile.DriverLicenseNumber;
        entity.LicenseExpiryDate = profile.LicenseData?.ExpiryDate ?? profile.LicenseExpiryDate;
        entity.LicenseType = profile.LicenseData?.Category ?? profile.LicenseType;
        entity.UpdatedAtUtc = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}
