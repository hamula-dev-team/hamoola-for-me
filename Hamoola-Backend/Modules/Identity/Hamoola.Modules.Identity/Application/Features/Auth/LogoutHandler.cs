using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record LogoutCommand(string? RefreshToken);

/// <summary>Revokes the active external user refresh token family upon explicit sign-out.</summary>
public sealed class LogoutHandler(
    IIdentityRefreshTokenRepository refreshTokenRepository,
    TimeProvider timeProvider)
{
    public async Task<Result<bool>> HandleAsync(
        LogoutCommand command,
        CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(command.RefreshToken))
        {
            var hash = RefreshTokenCrypto.HashToken(command.RefreshToken);
            await refreshTokenRepository.RevokeByTokenHashAsync(
                hash,
                "LOGOUT",
                timeProvider.GetUtcNow(),
                cancellationToken);
        }

        return Result.Success(true);
    }
}
