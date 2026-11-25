using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class PostgreSqlCommercialProfileStore(IServiceScopeFactory scopeFactory) : ICommercialProfileStore
{
    public async Task<CommercialRequesterProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var entity = await db.CommercialProfiles
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserProfileId == userProfileId, cancellationToken);

        if (entity is null) return null;

        return new CommercialRequesterProfile(entity.UserProfileId)
        {
            RegistryData = entity.CommercialRegistrationNumber is null ? null : new CommercialRegistryData
            {
                RegistrationNumber = entity.CommercialRegistrationNumber,
                TaxNumber = entity.TaxNumber,
                BusinessName = entity.CompanyLegalName
            },
            RepresentativeData = entity.AuthorizedRepresentativeName is null ? null : new AuthorizedRepresentativeData
            {
                FullName = entity.AuthorizedRepresentativeName,
                IdentityDocumentNumber = entity.RepresentativeNationalId
            }
        };
    }

    public async Task<bool> TryCreateAsync(CommercialRequesterProfile profile, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var exists = await db.CommercialProfiles.AnyAsync(p => p.UserProfileId == profile.UserProfileId, cancellationToken);
        if (exists) return false;

        db.CommercialProfiles.Add(new CommercialProfile
        {
            UserProfileId = profile.UserProfileId,
            CommercialRegistrationNumber = profile.RegistryData?.RegistrationNumber,
            TaxNumber = profile.RegistryData?.TaxNumber,
            CompanyLegalName = profile.RegistryData?.BusinessName,
            AuthorizedRepresentativeName = profile.RepresentativeData?.FullName,
            RepresentativeNationalId = profile.RepresentativeData?.IdentityDocumentNumber,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<bool> TryUpdateAsync(CommercialRequesterProfile profile, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var entity = await db.CommercialProfiles.FirstOrDefaultAsync(p => p.UserProfileId == profile.UserProfileId, cancellationToken);
        if (entity is null) return false;

        entity.CommercialRegistrationNumber = profile.RegistryData?.RegistrationNumber;
        entity.TaxNumber = profile.RegistryData?.TaxNumber;
        entity.CompanyLegalName = profile.RegistryData?.BusinessName;
        entity.AuthorizedRepresentativeName = profile.RepresentativeData?.FullName;
        entity.RepresentativeNationalId = profile.RepresentativeData?.IdentityDocumentNumber;
        entity.UpdatedAtUtc = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}
