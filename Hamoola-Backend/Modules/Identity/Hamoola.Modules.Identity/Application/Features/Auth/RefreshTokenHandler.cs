using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record RefreshTokenCommand(
    string? RefreshToken,
    IdentityRefreshMetadata ClientMetadata);

/// <summary>Rotates a valid external user refresh token and re-issues an access token with live verification claims.</summary>
public sealed class RefreshTokenHandler(
    IIdentityRefreshTokenRepository refreshTokenRepository,
    IAuthPolicyProvider policyProvider,
    IAccessTokenIssuer accessTokenIssuer,
    TimeProvider timeProvider,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
{
    public async Task<Result<AuthSessionResponse>> HandleAsync(
        RefreshTokenCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.RefreshToken))
        {
            return Result.Failure<AuthSessionResponse>(DomainError.Unauthorized(IdentityErrors.AuthRefreshInvalidToken));
        }

        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        var now = timeProvider.GetUtcNow();
        var hash = RefreshTokenCrypto.HashToken(command.RefreshToken);
        var rotation = await refreshTokenRepository.RotateAsync(
            hash,
            command.ClientMetadata,
            now.AddDays(policy.RefreshTokenDays),
            now,
            cancellationToken);

        if (rotation.Status == IdentityRefreshRotationStatus.DeviceUntrusted)
        {
            await EvictAndAbortAsync(rotation, HamoolaAuthConstants.ErrorCodeDeviceUntrusted, cancellationToken);
            return Result.Failure<AuthSessionResponse>(
                DomainError.Forbidden(HamoolaAuthConstants.ErrorCodeDeviceUntrusted));
        }

        if (rotation.Status is IdentityRefreshRotationStatus.ReuseDetected or IdentityRefreshRotationStatus.AccountInactive)
        {
            await EvictAndAbortAsync(rotation, HamoolaAuthConstants.ErrorCodeSessionRevoked, cancellationToken);
        }

        return rotation.Status switch
        {
            IdentityRefreshRotationStatus.Succeeded when rotation.User is not null &&
                                                       rotation.PortalAccount is not null &&
                                                       rotation.NewRefreshToken is not null =>
                BuildSuccessResponse(rotation.User, rotation.PortalAccount, rotation.NewRefreshToken, policy.AccessTokenMinutes),
            IdentityRefreshRotationStatus.AccountInactive =>
                Result.Failure<AuthSessionResponse>(UserAccessGuard.EvaluateRefreshFailure(rotation.User, rotation.PortalAccount, now)),
            _ =>
                Result.Failure<AuthSessionResponse>(DomainError.Unauthorized(IdentityErrors.AuthRefreshInvalidToken))
        };
    }

    private async Task EvictAndAbortAsync(
        IdentityRefreshRotationResult rotation,
        string reasonCode,
        CancellationToken cancellationToken)
    {
        if (rotation.RevokedTokenFamilyId.HasValue)
        {
            securityCache?.EvictFamily(rotation.RevokedTokenFamilyId.Value);
            if (hubConnectionRegistry is not null)
            {
                await hubConnectionRegistry.AbortFamilyConnectionsAsync(
                    rotation.RevokedTokenFamilyId.Value,
                    reasonCode,
                    cancellationToken);
            }
        }

        if (rotation.TrustedDeviceId.HasValue)
        {
            securityCache?.EvictDevice(rotation.TrustedDeviceId.Value);
            if (hubConnectionRegistry is not null &&
                string.Equals(reasonCode, HamoolaAuthConstants.ErrorCodeDeviceUntrusted, StringComparison.Ordinal))
            {
                await hubConnectionRegistry.AbortDeviceConnectionsAsync(
                    rotation.TrustedDeviceId.Value,
                    reasonCode,
                    cancellationToken);
            }
        }
    }

    private Result<AuthSessionResponse> BuildSuccessResponse(
        User user,
        UserPortalAccount account,
        IssuedIdentityRefreshToken refreshToken,
        int accessTokenMinutes)
    {
        var accessToken = accessTokenIssuer.IssueAccessToken(
            user,
            account,
            accessTokenMinutes,
            refreshToken.TokenFamilyId,
            refreshToken.TrustedDeviceId);
        return Result.Success(new AuthSessionResponse(
            accessToken.Token,
            "Bearer",
            accessToken.ExpiresAt,
            AuthenticatedUserDto.FromEntities(user, account),
            refreshToken.RawToken,
            refreshToken.ExpiresAt));
    }
}
