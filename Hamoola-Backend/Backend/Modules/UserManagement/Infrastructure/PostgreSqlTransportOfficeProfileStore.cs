using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class PostgreSqlTransportOfficeProfileStore(IServiceScopeFactory scopeFactory) : ITransportOfficeProfileStore
{
    public async Task<TransportOfficeProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var entity = await db.TransportOfficeProfiles
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserProfileId == userProfileId, cancellationToken);

        if (entity is null) return null;

        return new TransportOfficeProfile(entity.UserProfileId)
        {
            CommercialRegistrationNumber = entity.CommercialRegistrationNumber,
            BrokerLicenseNumber = entity.BrokerLicenseNumber,
            BrokerLicenseExpiryDate = entity.BrokerLicenseExpiryDate,
            OfficeManagerName = entity.OfficeManagerName,
            UpdatedAtUtc = entity.UpdatedAtUtc
        };
    }

    public async Task<bool> TryCreateAsync(TransportOfficeProfile profile, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var exists = await db.TransportOfficeProfiles.AnyAsync(p => p.UserProfileId == profile.UserProfileId, cancellationToken);
        if (exists) return false;

        db.TransportOfficeProfiles.Add(new TransportOfficeProfile
        {
            UserProfileId = profile.UserProfileId,
            CommercialRegistrationNumber = profile.CommercialRegistrationNumber,
            BrokerLicenseNumber = profile.BrokerLicenseNumber,
            BrokerLicenseExpiryDate = profile.BrokerLicenseExpiryDate,
            OfficeManagerName = profile.OfficeManagerName,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}

