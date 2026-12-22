using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.Application.Abstractions;

namespace Hamoola.Modules.Staff.Application.Features.Auth;

public sealed record AdminLogoutCommand(string? RefreshToken);

/// <summary>Revokes the active staff refresh token family upon explicit sign-out.</summary>
public sealed class AdminLogoutHandler(
    IStaffRefreshTokenRepository refreshTokenRepository,
    TimeProvider timeProvider)
{
    public async Task<Result<bool>> HandleAsync(
        AdminLogoutCommand command,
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
