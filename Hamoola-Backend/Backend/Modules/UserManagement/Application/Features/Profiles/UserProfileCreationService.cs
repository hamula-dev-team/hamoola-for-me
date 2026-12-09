using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class UserProfileCreationService(
    IUserProfileStore userProfileStore,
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

        if (!Enum.IsDefined(request.AccountType))
        {
            return Failed();
        }

        var trimmedName = request.FullName.Trim();

        try
        {
            await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
            var profile = await userProfileStore.FindByUserIdAsync(request.IdentityUserId, cancellationToken);
            var now = timeProvider.GetUtcNow();
            if (profile is null)
            {
                profile = new UserProfile
                {
                    Id = Guid.NewGuid(),
                    UserId = request.IdentityUserId,
                    FullName = trimmedName,
                    AccountType = request.AccountType,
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
                !string.Equals(profile.FullName, trimmedName, StringComparison.Ordinal))
            {
                return Failed();
            }

            return new ProfileCreationResult(true, profile.Id);
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            return Failed(isTransient: true);
        }
    }

    private static ProfileCreationResult Failed(bool isTransient = false) =>
        new(false, null, RegistrationFailure.ProfileCreationFailed, isTransient);
}
