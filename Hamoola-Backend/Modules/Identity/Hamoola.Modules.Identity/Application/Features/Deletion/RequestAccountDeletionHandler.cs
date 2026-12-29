using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;

namespace Hamoola.Modules.Identity.Application.Features.Deletion;

public sealed record RequestAccountDeletionCommand(
    Guid UserId,
    string CurrentPassword,
    string? Reason,
    string? CurrentRefreshToken = null);

/// <summary>Submits a user-initiated account deletion request after verifying the current password.</summary>
public sealed class RequestAccountDeletionHandler(
    IAccountDeletionRepository deletionRepository,
    IIdentityRefreshTokenRepository refreshTokenRepository,
    IPasswordHashingService passwordHashingService,
    TimeProvider timeProvider)
{
    public async Task<Result> HandleAsync(
        RequestAccountDeletionCommand command,
        CancellationToken cancellationToken)
    {
        if (command.UserId == Guid.Empty || string.IsNullOrWhiteSpace(command.CurrentPassword))
        {
            return Result.Failure(DomainError.Validation(IdentityErrors.AccountDeletionRequestInvalidInput));
        }

        var now = timeProvider.GetUtcNow();
        var result = await deletionRepository.RequestDeletionAsync(
            command.UserId,
            command.Reason,
            user => passwordHashingService.VerifyPassword(user, command.CurrentPassword, out _),
            now,
            cancellationToken);

        if (result.IsSuccess)
        {
            Guid? currentFamilyId = null;
            if (!string.IsNullOrWhiteSpace(command.CurrentRefreshToken))
            {
                currentFamilyId = await refreshTokenRepository.ResolveFamilyIdByTokenHashAsync(
                    RefreshTokenCrypto.HashToken(command.CurrentRefreshToken),
                    cancellationToken);
            }

            if (currentFamilyId.HasValue)
            {
                await refreshTokenRepository.RevokeAllSecondarySessionsAsync(
                    command.UserId,
                    currentFamilyId,
                    primaryDeviceId: null,
                    "PENDING_DELETION",
                    now,
                    cancellationToken);
            }
            else
            {
                await refreshTokenRepository.RevokeAllForUserAsync(
                    command.UserId,
                    "PENDING_DELETION",
                    now,
                    cancellationToken);
            }
        }

        return result;
    }
}
