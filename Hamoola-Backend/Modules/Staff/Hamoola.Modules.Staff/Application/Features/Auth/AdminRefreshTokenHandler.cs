using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;

namespace Hamoola.Modules.Staff.Application.Features.Auth;

public sealed record AdminRefreshTokenCommand(
    string? RefreshToken,
    StaffRefreshMetadata ClientMetadata);

/// <summary>Rotates a valid staff refresh token and issues a fresh access token with live RBAC permissions.</summary>
public sealed class AdminRefreshTokenHandler(
    IStaffRefreshTokenRepository refreshTokenRepository,
    IAdminAuthPolicyProvider policyProvider,
    IAdminAccessTokenIssuer tokenIssuer,
    TimeProvider timeProvider)
{
    public async Task<Result<AdminLoginResponse>> HandleAsync(
        AdminRefreshTokenCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.RefreshToken))
        {
            return Result.Failure<AdminLoginResponse>(DomainError.Unauthorized(StaffErrors.AuthRefreshInvalidToken));
        }

        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        var now = timeProvider.GetUtcNow();
        var hash = RefreshTokenCrypto.HashToken(command.RefreshToken);
        var rotation = await refreshTokenRepository.RotateAsync(
            hash,
            command.ClientMetadata,
            now.AddHours(policy.RefreshTokenHours),
            now,
            cancellationToken);

        return rotation.Status switch
        {
            StaffRefreshRotationStatus.Succeeded when rotation.AuthContext is not null && rotation.NewRefreshToken is not null =>
                BuildSuccessResponse(rotation.AuthContext, rotation.NewRefreshToken, policy.AccessTokenMinutes),
            StaffRefreshRotationStatus.AccountInactive or StaffRefreshRotationStatus.NoActivePermissions =>
                Result.Failure<AdminLoginResponse>(DomainError.Unauthorized(StaffErrors.AuthRefreshAccountInactive)),
            _ =>
                Result.Failure<AdminLoginResponse>(DomainError.Unauthorized(StaffErrors.AuthRefreshInvalidToken))
        };
    }

    private Result<AdminLoginResponse> BuildSuccessResponse(
        AdminStaffAuthContext authContext,
        IssuedStaffRefreshToken refreshToken,
        int accessTokenMinutes)
    {
        var accessToken = tokenIssuer.IssueAccessToken(authContext.Staff, authContext.ActiveRoles, accessTokenMinutes);
        return Result.Success(new AdminLoginResponse(
            accessToken.Token,
            "Bearer",
            accessToken.ExpiresAt,
            AdminStaffProfileDto.FromContext(authContext),
            refreshToken.RawToken,
            refreshToken.ExpiresAt));
    }
}
