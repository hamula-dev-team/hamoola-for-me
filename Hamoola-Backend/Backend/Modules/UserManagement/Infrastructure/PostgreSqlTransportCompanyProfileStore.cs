using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class PostgreSqlTransportCompanyProfileStore(IServiceScopeFactory scopeFactory) : ITransportCompanyProfileStore
{
    public async Task<TransportCompanyProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var entity = await db.TransportCompanyProfiles
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserProfileId == userProfileId, cancellationToken);

        if (entity is null) return null;

        return new TransportCompanyProfile(entity.UserProfileId)
        {
            LegalFormId = entity.LegalFormId,
            CompanyNameAr = entity.CompanyNameAr,
            CompanyNameEn = entity.CompanyNameEn,
            CommercialRegistrationNumber = entity.CommercialRegistrationNumber,
            TaxNumber = entity.TaxNumber,
            FoundationDocumentId = entity.FoundationDocumentId,
            IsFoundationApproved = entity.IsFoundationApproved,
            AccountVerificationStatus = entity.AccountVerificationStatus,
            SelectedActivityKinds = entity.SelectedActivityKinds,
            FleetOperatorLicenseNumber = entity.FleetOperatorLicenseNumber,
            FleetOperatorLicenseExpiryDate = entity.FleetOperatorLicenseExpiryDate,
            AuthorizedManagerName = entity.AuthorizedManagerName,
            UpdatedAtUtc = entity.UpdatedAtUtc
        };
    }

    public async Task<bool> TryCreateAsync(TransportCompanyProfile profile, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var exists = await db.TransportCompanyProfiles.AnyAsync(p => p.UserProfileId == profile.UserProfileId, cancellationToken);
        if (exists) return false;

        db.TransportCompanyProfiles.Add(new TransportCompanyProfile(profile.UserProfileId)
        {
            CommercialRegistrationNumber = profile.CommercialRegistrationNumber,
            TaxNumber = profile.TaxNumber,
            FleetOperatorLicenseNumber = profile.FleetOperatorLicenseNumber,
            FleetOperatorLicenseExpiryDate = profile.FleetOperatorLicenseExpiryDate,
            AuthorizedManagerName = profile.AuthorizedManagerName,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}

