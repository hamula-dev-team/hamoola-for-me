using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class UserProfileCreationService(
    IUserProfileStore userProfileStore,
    IProfileTypeResolver profileTypeResolver,
    IIndividualProfileStore individualProfileStore,
    ICommercialProfileStore commercialProfileStore,
    IDriverProfileStore driverProfileStore,
    ITransportOfficeProfileStore transportOfficeProfileStore,
    ITransportCompanyProfileStore transportCompanyProfileStore,
    TimeProvider timeProvider) : IUserProfileCreationService
{
    public async Task<ProfileCreationResult> CreateUserProfileAsync(
        CreateUserProfileRequest request,
        CancellationToken cancellationToken)
    {
        if (request.IdentityUserId == Guid.Empty || string.IsNullOrWhiteSpace(request.FullName))
        {
            return Failed();
        }

        var profileType = profileTypeResolver.Resolve(request.AccountType);
        if (profileType is null)
        {
            return Failed();
        }

        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var profile = await userProfileStore.FindByUserIdAsync(request.IdentityUserId, cancellationToken);
        var now = timeProvider.GetUtcNow();
        if (profile is null)
        {
            profile = new UserProfile
            {
                Id = Guid.NewGuid(),
                UserId = request.IdentityUserId,
                FullName = request.FullName.Trim(),
                AccountType = request.AccountType,
                ProfileType = profileType.Value,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };

            if (!await userProfileStore.TryCreateAsync(profile, cancellationToken))
            {
                profile = await userProfileStore.FindByUserIdAsync(request.IdentityUserId, cancellationToken);
                if (profile is null)
                {
                    return Failed();
                }
            }
        }

        if (profile.AccountType != request.AccountType ||
            profile.ProfileType != profileType.Value ||
            !string.Equals(profile.FullName, request.FullName.Trim(), StringComparison.Ordinal))
        {
            return Failed();
        }

        var existingSubtype = await FindExistingSubtypeAsync(profile.Id, cancellationToken);
        if (existingSubtype is not null)
        {
            return existingSubtype.Value == profileType.Value
                ? new ProfileCreationResult(true, profile.Id)
                : Failed();
        }

        try
        {
            var created = profileType.Value switch
            {
                UserProfileType.Customer => await individualProfileStore.TryCreateAsync(
                    new IndividualRequesterProfile(profile.Id), cancellationToken),
                UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant => await commercialProfileStore.TryCreateAsync(
                    new CommercialRequesterProfile(profile.Id), cancellationToken),
                UserProfileType.Driver => await driverProfileStore.TryCreateAsync(
                    new DriverProfile(profile.Id), cancellationToken),
                UserProfileType.TransportOffice => await transportOfficeProfileStore.TryCreateAsync(
                    new TransportOfficeProfile(profile.Id), cancellationToken),
                UserProfileType.TransportCompany => await transportCompanyProfileStore.TryCreateAsync(
                    new TransportCompanyProfile(profile.Id), cancellationToken),
                _ => false
            };

            if (!created)
            {
                return Failed();
            }

            profile.UpdatedAtUtc = timeProvider.GetUtcNow();
            return new ProfileCreationResult(true, profile.Id);
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            return Failed(isTransient: true);
        }
    }

    private async Task<UserProfileType?> FindExistingSubtypeAsync(Guid userProfileId, CancellationToken cancellationToken)
    {
        UserProfileType? existing = null;
        if (await individualProfileStore.FindByUserProfileIdAsync(userProfileId, cancellationToken) is not null)
        {
            existing = UserProfileType.Customer;
        }

        if (await commercialProfileStore.FindByUserProfileIdAsync(userProfileId, cancellationToken) is not null)
        {
            if (existing is not null) return UserProfileTypeMismatch;
            existing = UserProfileType.IndividualMerchant;
        }

        if (await driverProfileStore.FindByUserProfileIdAsync(userProfileId, cancellationToken) is not null)
        {
            if (existing is not null) return UserProfileTypeMismatch;
            existing = UserProfileType.Driver;
        }

        if (await transportOfficeProfileStore.FindByUserProfileIdAsync(userProfileId, cancellationToken) is not null)
        {
            if (existing is not null) return UserProfileTypeMismatch;
            existing = UserProfileType.TransportOffice;
        }

        if (await transportCompanyProfileStore.FindByUserProfileIdAsync(userProfileId, cancellationToken) is not null)
        {
            if (existing is not null) return UserProfileTypeMismatch;
            existing = UserProfileType.TransportCompany;
        }

        return existing;
    }

    private static UserProfileType? UserProfileTypeMismatch => (UserProfileType)(-1);

    private static ProfileCreationResult Failed(bool isTransient = false) =>
        new(false, null, RegistrationFailure.ProfileCreationFailed, isTransient);
}
