using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record LogoutCommand(string? RefreshToken);

/// <summary>Revokes the active external user refresh token family upon explicit sign-out.</summary>
public sealed class LogoutHandler(
    IIdentityRefreshTokenRepository refreshTokenRepository,
    TimeProvider timeProvider,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
{
    public async Task<Result<bool>> HandleAsync(
        LogoutCommand command,
        CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(command.RefreshToken))
        {
            var hash = RefreshTokenCrypto.HashToken(command.RefreshToken);
            var revokedFamilyId = await refreshTokenRepository.RevokeByTokenHashAsync(
                hash,
                "LOGOUT",
                timeProvider.GetUtcNow(),
                cancellationToken);

            if (revokedFamilyId.HasValue)
            {
                securityCache?.EvictFamily(revokedFamilyId.Value);
                if (hubConnectionRegistry is not null)
                {
                    await hubConnectionRegistry.AbortFamilyConnectionsAsync(
                        revokedFamilyId.Value,
                        HamoolaAuthConstants.ErrorCodeSessionRevoked,
                        cancellationToken);
                }
            }
        }

        return Result.Success(true);
    }
}
