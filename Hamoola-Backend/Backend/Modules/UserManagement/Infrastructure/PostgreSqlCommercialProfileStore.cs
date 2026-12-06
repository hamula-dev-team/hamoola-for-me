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

        var accountType = await db.UserProfiles
            .AsNoTracking()
            .Where(p => p.Id == userProfileId)
            .Select(p => (UserAccountType?)p.AccountType)
            .FirstOrDefaultAsync(cancellationToken);

        if (accountType == UserAccountType.IndividualMerchant)
        {
            var entity = await db.IndividualMerchantProfiles
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.UserProfileId == userProfileId, cancellationToken);

            if (entity is null) return null;

            return new CommercialRequesterProfile(entity.UserProfileId)
            {
                RegistryData = entity.CommercialRegistrationNumber is null ? null : new CommercialRegistryData
                {
                    BusinessName = entity.BusinessName,
                    RegistrationNumber = entity.CommercialRegistrationNumber,
                    BusinessActivity = entity.BusinessActivityName,
                    IssuingOffice = entity.IssuingOffice,
                    RegistrationDate = entity.RegistrationDate,
                    RenewalOrExpiryDate = entity.RenewalOrExpiryDate,
                    RegisteredAddress = entity.RegisteredAddress,
                    BusinessDescription = entity.BusinessDescription,
                    TaxNumber = entity.TaxNumber
                }
            };
        }

        if (accountType == UserAccountType.CompanyMerchant)
        {
            var entity = await db.CompanyMerchantProfiles
                .AsNoTracking()
                .Include(p => p.Representative)
                .FirstOrDefaultAsync(p => p.UserProfileId == userProfileId, cancellationToken);

            if (entity is null) return null;

            return new CommercialRequesterProfile(entity.UserProfileId)
            {
                RegistryData = entity.CommercialRegistrationNumber is null ? null : new CommercialRegistryData
                {
                    BusinessName = entity.CompanyLegalName,
                    RegistrationNumber = entity.CommercialRegistrationNumber,
                    LegalForm = entity.LegalForm,
                    IssuingOffice = entity.IssuingOffice,
                    RegistrationDate = entity.RegistrationDate,
                    RenewalOrExpiryDate = entity.RenewalOrExpiryDate,
                    RegisteredAddress = entity.RegisteredAddress,
                    BusinessDescription = entity.BusinessDescription,
                    TaxNumber = entity.TaxNumber
                },
                RepresentativeData = entity.Representative is null ? null : new AuthorizedRepresentativeData
                {
                    FullName = entity.Representative.FullName,
                    IdentityDocumentType = entity.Representative.IdentityDocumentType,
                    IdentityDocumentNumber = entity.Representative.IdentityDocumentNumber,
                    AuthorizationDocumentId = entity.Representative.AuthorizationDocumentId
                }
            };
        }

        return null;
    }

    public async Task<bool> TryCreateAsync(CommercialRequesterProfile profile, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var accountType = await db.UserProfiles
            .AsNoTracking()
            .Where(p => p.Id == profile.UserProfileId)
            .Select(p => (UserAccountType?)p.AccountType)
            .FirstOrDefaultAsync(cancellationToken);

        if (accountType == UserAccountType.IndividualMerchant)
        {
            if (await db.IndividualMerchantProfiles.AnyAsync(p => p.UserProfileId == profile.UserProfileId, cancellationToken))
                return false;

            db.IndividualMerchantProfiles.Add(new IndividualMerchantProfile
            {
                UserProfileId = profile.UserProfileId,
                BusinessName = profile.RegistryData?.BusinessName,
                CommercialRegistrationNumber = profile.RegistryData?.RegistrationNumber,
                BusinessActivityName = profile.RegistryData?.BusinessActivity,
                IssuingOffice = profile.RegistryData?.IssuingOffice,
                RegistrationDate = profile.RegistryData?.RegistrationDate,
                RenewalOrExpiryDate = profile.RegistryData?.RenewalOrExpiryDate,
                RegisteredAddress = profile.RegistryData?.RegisteredAddress,
                BusinessDescription = profile.RegistryData?.BusinessDescription,
                TaxNumber = profile.RegistryData?.TaxNumber,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            });
            await db.SaveChangesAsync(cancellationToken);
            return true;
        }

        if (accountType == UserAccountType.CompanyMerchant)
        {
            if (await db.CompanyMerchantProfiles.AnyAsync(p => p.UserProfileId == profile.UserProfileId, cancellationToken))
                return false;

            db.CompanyMerchantProfiles.Add(new CompanyMerchantProfile
            {
                UserProfileId = profile.UserProfileId,
                CompanyLegalName = profile.RegistryData?.BusinessName,
                CommercialRegistrationNumber = profile.RegistryData?.RegistrationNumber,
                LegalForm = profile.RegistryData?.LegalForm,
                IssuingOffice = profile.RegistryData?.IssuingOffice,
                RegistrationDate = profile.RegistryData?.RegistrationDate,
                RenewalOrExpiryDate = profile.RegistryData?.RenewalOrExpiryDate,
                RegisteredAddress = profile.RegistryData?.RegisteredAddress,
                BusinessDescription = profile.RegistryData?.BusinessDescription,
                TaxNumber = profile.RegistryData?.TaxNumber,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            });
            await db.SaveChangesAsync(cancellationToken);
            return true;
        }

        return false;
    }

    public async Task<bool> TryUpdateAsync(CommercialRequesterProfile profile, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var indEntity = await db.IndividualMerchantProfiles.FirstOrDefaultAsync(p => p.UserProfileId == profile.UserProfileId, cancellationToken);
        if (indEntity is not null)
        {
            indEntity.BusinessName = profile.RegistryData?.BusinessName;
            indEntity.CommercialRegistrationNumber = profile.RegistryData?.RegistrationNumber;
            indEntity.BusinessActivityName = profile.RegistryData?.BusinessActivity;
            indEntity.IssuingOffice = profile.RegistryData?.IssuingOffice;
            indEntity.RegistrationDate = profile.RegistryData?.RegistrationDate;
            indEntity.RenewalOrExpiryDate = profile.RegistryData?.RenewalOrExpiryDate;
            indEntity.RegisteredAddress = profile.RegistryData?.RegisteredAddress;
            indEntity.BusinessDescription = profile.RegistryData?.BusinessDescription;
            indEntity.TaxNumber = profile.RegistryData?.TaxNumber;
            indEntity.UpdatedAtUtc = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
            return true;
        }

        var compEntity = await db.CompanyMerchantProfiles
            .Include(p => p.Representative)
            .FirstOrDefaultAsync(p => p.UserProfileId == profile.UserProfileId, cancellationToken);
        if (compEntity is not null)
        {
            compEntity.CompanyLegalName = profile.RegistryData?.BusinessName;
            compEntity.CommercialRegistrationNumber = profile.RegistryData?.RegistrationNumber;
            compEntity.LegalForm = profile.RegistryData?.LegalForm;
            compEntity.IssuingOffice = profile.RegistryData?.IssuingOffice;
            compEntity.RegistrationDate = profile.RegistryData?.RegistrationDate;
            compEntity.RenewalOrExpiryDate = profile.RegistryData?.RenewalOrExpiryDate;
            compEntity.RegisteredAddress = profile.RegistryData?.RegisteredAddress;
            compEntity.BusinessDescription = profile.RegistryData?.BusinessDescription;
            compEntity.TaxNumber = profile.RegistryData?.TaxNumber;
            compEntity.UpdatedAtUtc = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(cancellationToken);
            return true;
        }

        return false;
    }
}
