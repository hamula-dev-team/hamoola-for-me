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

        var profileType = profileTypeResolver.Resolve(request.AccountType, request.RequesterProfileType);
        if (profileType is null)
        {
            return Failed();
        }

        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var profile = userProfileStore.FindByUserId(request.IdentityUserId);
        var now = timeProvider.GetUtcNow();
        if (profile is null)
        {
            profile = new UserProfile
            {
                Id = Guid.NewGuid(),
                UserId = request.IdentityUserId,
                FullName = request.FullName.Trim(),
                AccountType = request.AccountType,
                RequesterProfileType = request.RequesterProfileType,
                ProfileType = profileType.Value,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };

            if (!userProfileStore.TryCreate(profile))
            {
                profile = userProfileStore.FindByUserId(request.IdentityUserId);
                if (profile is null)
                {
                    return Failed();
                }
            }
        }

        if (profile.AccountType != request.AccountType ||
            profile.RequesterProfileType != request.RequesterProfileType ||
            profile.ProfileType != profileType.Value ||
            !string.Equals(profile.FullName, request.FullName.Trim(), StringComparison.Ordinal))
        {
            return Failed();
        }

        var existingSubtype = FindExistingSubtype(profile.Id);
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
                UserProfileType.IndividualRequester => individualProfileStore.TryCreate(
                    new IndividualRequesterProfile(profile.Id)),
                UserProfileType.CommercialRequester => commercialProfileStore.TryCreate(
                    new CommercialRequesterProfile(profile.Id)),
                UserProfileType.Driver => driverProfileStore.TryCreate(new DriverProfile(profile.Id)),
                UserProfileType.TransportOffice => transportOfficeProfileStore.TryCreate(
                    new TransportOfficeProfile(profile.Id)),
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

    private UserProfileType? FindExistingSubtype(Guid userProfileId)
    {
        UserProfileType? existing = null;
        if (individualProfileStore.FindByUserProfileId(userProfileId) is not null)
        {
            existing = UserProfileType.IndividualRequester;
        }

        if (commercialProfileStore.FindByUserProfileId(userProfileId) is not null)
        {
            if (existing is not null) return UserProfileTypeMismatch;
            existing = UserProfileType.CommercialRequester;
        }

        if (driverProfileStore.FindByUserProfileId(userProfileId) is not null)
        {
            if (existing is not null) return UserProfileTypeMismatch;
            existing = UserProfileType.Driver;
        }

        if (transportOfficeProfileStore.FindByUserProfileId(userProfileId) is not null)
        {
            if (existing is not null) return UserProfileTypeMismatch;
            existing = UserProfileType.TransportOffice;
        }

        return existing;
    }

    private static UserProfileType? UserProfileTypeMismatch => (UserProfileType)(-1);

    private static ProfileCreationResult Failed(bool isTransient = false) =>
        new(false, null, RegistrationFailure.ProfileCreationFailed, isTransient);
}
