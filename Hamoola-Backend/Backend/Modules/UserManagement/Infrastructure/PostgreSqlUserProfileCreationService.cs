using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.UserManagement.Infrastructure;

/// <summary>
/// PostgreSQL implementation of IUserProfileCreationService that creates or resumes
/// the base UserProfile (PrimaryIntent) without auto-creating specialized subtype rows (DEC-EVO-01.3, DEC-EVO-01.4).
/// </summary>
public sealed class PostgreSqlUserProfileCreationService(
    IServiceScopeFactory scopeFactory,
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
            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

            await using var tx = await db.Database.BeginTransactionAsync(cancellationToken);

            var existingProfile = await db.UserProfiles
                .FirstOrDefaultAsync(p => p.UserId == request.IdentityUserId, cancellationToken);

            if (existingProfile is not null)
            {
                if (existingProfile.AccountType != request.AccountType ||
                    !string.Equals(existingProfile.FullName, trimmedName, StringComparison.Ordinal))
                {
                    return Failed();
                }

                await tx.CommitAsync(cancellationToken);
                return new ProfileCreationResult(true, existingProfile.Id);
            }

            var now = timeProvider.GetUtcNow();
            var profile = new UserProfile
            {
                Id = Guid.NewGuid(),
                UserId = request.IdentityUserId,
                FullName = trimmedName,
                AccountType = request.AccountType,
                VerificationStatus = "Unverified",
                VerifiedVersion = 0,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };

            db.UserProfiles.Add(profile);

            await db.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);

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
