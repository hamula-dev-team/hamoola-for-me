using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.UserManagement.Infrastructure;

/// <summary>
/// PostgreSQL implementation of IUserProfileCreationService that guarantees atomic creation
/// of UserProfile and its specialized subtype entity within a single PostgreSQL transaction (AD-023).
/// </summary>
public sealed class PostgreSqlUserProfileCreationService(
    IServiceScopeFactory scopeFactory,
    IProfileTypeResolver profileTypeResolver,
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

        try
        {
            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

            await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

            var existingProfile = await db.UserProfiles
                .Include(p => p.IndividualProfile)
                .Include(p => p.IndividualMerchantProfile)
                .Include(p => p.CompanyMerchantProfile)
                .Include(p => p.DriverProfile)
                .Include(p => p.TransportOfficeProfile)
                .Include(p => p.TransportCompanyProfile)
                .FirstOrDefaultAsync(p => p.UserId == request.IdentityUserId, cancellationToken);

            var now = timeProvider.GetUtcNow();

            if (existingProfile is not null)
            {
                if (existingProfile.AccountType != request.AccountType ||
                    existingProfile.ProfileType != profileType.Value ||
                    !string.Equals(existingProfile.FullName, request.FullName.Trim(), StringComparison.Ordinal))
                {
                    return Failed();
                }

                var existingSubtype = GetExistingSubtype(existingProfile);
                if (existingSubtype is not null)
                {
                    if (existingSubtype.Value != profileType.Value)
                    {
                        return Failed();
                    }

                    await tx.CommitAsync(cancellationToken);
                    return new ProfileCreationResult(true, existingProfile.Id);
                }

                // If specialized profile was missing from a previous partial write, complete it atomically
                AddSpecializedProfile(db, existingProfile.Id, profileType.Value, now);
                await db.SaveChangesAsync(cancellationToken);
                await tx.CommitAsync(cancellationToken);
                return new ProfileCreationResult(true, existingProfile.Id);
            }

            var profile = new UserProfile
            {
                Id = Guid.NewGuid(),
                UserId = request.IdentityUserId,
                FullName = request.FullName.Trim(),
                AccountType = request.AccountType,
                ProfileType = profileType.Value,
                VerificationStatus = "Unverified",
                VerifiedVersion = 0,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };

            db.UserProfiles.Add(profile);
            AddSpecializedProfile(db, profile.Id, profileType.Value, now);

            await db.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);

            return new ProfileCreationResult(true, profile.Id);
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            return Failed(isTransient: true);
        }
    }

    private static void AddSpecializedProfile(
        UserManagementDbContext db,
        Guid userProfileId,
        UserProfileType profileType,
        DateTimeOffset now)
    {
        switch (profileType)
        {
            case UserProfileType.Customer:
                db.IndividualProfiles.Add(new IndividualProfile
                {
                    UserProfileId = userProfileId,
                    UpdatedAtUtc = now
                });
                break;
            case UserProfileType.IndividualMerchant:
                db.IndividualMerchantProfiles.Add(new IndividualMerchantProfile
                {
                    UserProfileId = userProfileId,
                    UpdatedAtUtc = now
                });
                break;
            case UserProfileType.CompanyMerchant:
                db.CompanyMerchantProfiles.Add(new CompanyMerchantProfile
                {
                    UserProfileId = userProfileId,
                    UpdatedAtUtc = now
                });
                break;
            case UserProfileType.Driver:
                db.DriverProfiles.Add(new DriverProfile
                {
                    UserProfileId = userProfileId,
                    UpdatedAtUtc = now
                });
                break;
            case UserProfileType.TransportOffice:
                db.TransportOfficeProfiles.Add(new TransportOfficeProfile
                {
                    UserProfileId = userProfileId,
                    UpdatedAtUtc = now
                });
                break;
            case UserProfileType.TransportCompany:
                db.TransportCompanyProfiles.Add(new TransportCompanyProfile
                {
                    UserProfileId = userProfileId,
                    UpdatedAtUtc = now
                });
                break;
            default:
                throw new InvalidOperationException($"Unsupported profile type: {profileType}");
        }
    }

    private static UserProfileType? GetExistingSubtype(UserProfile profile)
    {
        UserProfileType? found = null;
        if (profile.IndividualProfile is not null) found = UserProfileType.Customer;
        if (profile.IndividualMerchantProfile is not null)
        {
            if (found is not null) return UserProfileTypeMismatch;
            found = UserProfileType.IndividualMerchant;
        }
        if (profile.CompanyMerchantProfile is not null)
        {
            if (found is not null) return UserProfileTypeMismatch;
            found = UserProfileType.CompanyMerchant;
        }
        if (profile.DriverProfile is not null)
        {
            if (found is not null) return UserProfileTypeMismatch;
            found = UserProfileType.Driver;
        }
        if (profile.TransportOfficeProfile is not null)
        {
            if (found is not null) return UserProfileTypeMismatch;
            found = UserProfileType.TransportOffice;
        }
        if (profile.TransportCompanyProfile is not null)
        {
            if (found is not null) return UserProfileTypeMismatch;
            found = UserProfileType.TransportCompany;
        }
        return found;
    }

    private static UserProfileType? UserProfileTypeMismatch => (UserProfileType)(-1);

    private static ProfileCreationResult Failed(bool isTransient = false) =>
        new(false, null, RegistrationFailure.ProfileCreationFailed, isTransient);
}

