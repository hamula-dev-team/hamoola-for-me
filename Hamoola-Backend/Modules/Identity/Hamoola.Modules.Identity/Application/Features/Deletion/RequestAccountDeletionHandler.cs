using Hamoola.BuildingBlocks.Realtime;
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
    TimeProvider timeProvider,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeEventPublisher? realtimePublisher = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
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

            IReadOnlyList<Guid> revokedFamilies;
            if (currentFamilyId.HasValue)
            {
                revokedFamilies = await refreshTokenRepository.RevokeAllSecondarySessionsAsync(
                    command.UserId,
                    currentFamilyId,
                    "PENDING_DELETION",
                    now,
                    cancellationToken);
            }
            else
            {
                revokedFamilies = await refreshTokenRepository.RevokeAllForUserAsync(
                    command.UserId,
                    "PENDING_DELETION",
                    now,
                    cancellationToken);
            }

            securityCache?.EvictUser(command.UserId);
            foreach (var familyId in revokedFamilies)
            {
                securityCache?.EvictFamily(familyId);
                if (hubConnectionRegistry is not null)
                {
                    await hubConnectionRegistry.AbortFamilyConnectionsAsync(
                        familyId,
                        HamoolaAuthConstants.ErrorCodeSessionRevoked,
                        cancellationToken);
                }
            }

            if (realtimePublisher is not null)
            {
                await realtimePublisher.SignalOutboxWakeupAsync("identity", cancellationToken);
            }
        }

        return result;
    }
}
