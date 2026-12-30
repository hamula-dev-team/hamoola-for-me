using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record ForgotPasswordResetCommand(
    string SetupToken,
    string Password,
    string ConfirmPassword);

public sealed record ForgotPasswordResetResponse(
    DateTimeOffset ResetAt);

/// <summary>Completes a password reset using a verified OTP setup token and revokes all existing sessions.</summary>
public sealed class ForgotPasswordResetHandler(
    IAuthRepository authRepository,
    ITrustedDeviceRepository trustedDeviceRepository,
    IIdentityRefreshTokenRepository refreshTokenRepository,
    IAuthPolicyProvider policyProvider,
    ISetupTokenValidator setupTokenValidator,
    IPasswordHashingService passwordHashingService,
    TimeProvider timeProvider,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeEventPublisher? realtimePublisher = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
{
    public async Task<Result<ForgotPasswordResetResponse>> HandleAsync(
        ForgotPasswordResetCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.SetupToken) ||
            string.IsNullOrWhiteSpace(command.Password) ||
            string.IsNullOrWhiteSpace(command.ConfirmPassword))
        {
            return Result.Failure<ForgotPasswordResetResponse>(
                DomainError.Validation(IdentityErrors.PasswordResetResetInvalidInput));
        }

        if (!string.Equals(command.Password, command.ConfirmPassword, StringComparison.Ordinal))
        {
            return Result.Failure<ForgotPasswordResetResponse>(
                DomainError.Validation(IdentityErrors.PasswordResetResetPasswordMismatch));
        }

        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        if (!User.IsStrongPassword(command.Password, policy.PasswordMinLength))
        {
            return Result.Failure<ForgotPasswordResetResponse>(
                DomainError.Validation(IdentityErrors.PasswordResetResetWeakPassword, policy.PasswordMinLength));
        }

        if (!setupTokenValidator.TryValidate(command.SetupToken, out var tokenClaims) ||
            tokenClaims is null ||
            tokenClaims.SourcePurpose != OtpPurpose.PasswordReset)
        {
            return Result.Failure<ForgotPasswordResetResponse>(
                DomainError.Unauthorized(IdentityErrors.PasswordResetResetInvalidToken));
        }

        var now = timeProvider.GetUtcNow();
        var persistence = await authRepository.CompletePasswordResetAsync(
            tokenClaims.UserId,
            tokenClaims.PortalAccountId,
            tokenClaims.OtpId,
            user => passwordHashingService.HashPassword(user, command.Password),
            now,
            cancellationToken);

        if (persistence.Status == SetPasswordPersistenceStatus.TokenAlreadyUsed)
        {
            return Result.Failure<ForgotPasswordResetResponse>(
                DomainError.Conflict(IdentityErrors.PasswordResetResetTokenAlreadyUsed));
        }

        if (persistence.Status != SetPasswordPersistenceStatus.Completed)
        {
            return Result.Failure<ForgotPasswordResetResponse>(
                DomainError.Unauthorized(IdentityErrors.PasswordResetResetInvalidToken));
        }

        // Revoke every active device/portal refresh token family so old sessions cannot survive a password reset.
        var revokedFamilies = await refreshTokenRepository.RevokeAllForUserAsync(
            tokenClaims.UserId,
            "PASSWORD_RESET",
            now,
            cancellationToken);

        if (policy.RevokeDeviceTrustOnPasswordReset)
        {
            await trustedDeviceRepository.RevokeSecondaryDevicesAsync(
                tokenClaims.UserId,
                "PASSWORD_RESET",
                now,
                cancellationToken);
        }

        securityCache?.EvictUser(tokenClaims.UserId);
        foreach (var familyId in revokedFamilies)
        {
            securityCache?.EvictFamily(familyId);
        }

        if (realtimePublisher is not null)
        {
            await realtimePublisher.SignalOutboxWakeupAsync("identity", cancellationToken);
        }

        if (hubConnectionRegistry is not null)
        {
            await hubConnectionRegistry.AbortUserConnectionsAsync(
                tokenClaims.UserId,
                HamoolaAuthConstants.ErrorCodeSessionRevoked,
                cancellationToken);
        }

        return Result.Success(new ForgotPasswordResetResponse(now));
    }
}
