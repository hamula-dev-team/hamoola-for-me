using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record ChangePasswordCommand(
    Guid UserId,
    string CurrentPassword,
    string NewPassword,
    string ConfirmNewPassword,
    string? CurrentRefreshToken);

/// <summary>Changes an authenticated user's password after verifying current password and revokes other sessions.</summary>
public sealed class ChangePasswordHandler(
    IAuthRepository authRepository,
    IIdentityRefreshTokenRepository refreshTokenRepository,
    IAuthPolicyProvider policyProvider,
    IPasswordHashingService passwordHashingService,
    TimeProvider timeProvider)
{
    public async Task<Result> HandleAsync(
        ChangePasswordCommand command,
        CancellationToken cancellationToken)
    {
        if (command.UserId == Guid.Empty ||
            string.IsNullOrWhiteSpace(command.CurrentPassword) ||
            string.IsNullOrWhiteSpace(command.NewPassword) ||
            string.IsNullOrWhiteSpace(command.ConfirmNewPassword))
        {
            return Result.Failure(DomainError.Validation(IdentityErrors.AuthChangePasswordInvalidInput));
        }

        if (!string.Equals(command.NewPassword, command.ConfirmNewPassword, StringComparison.Ordinal))
        {
            return Result.Failure(DomainError.Validation(IdentityErrors.AuthChangePasswordPasswordMismatch));
        }

        if (string.Equals(command.CurrentPassword, command.NewPassword, StringComparison.Ordinal))
        {
            return Result.Failure(DomainError.Validation(IdentityErrors.AuthChangePasswordSameAsCurrent));
        }

        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        if (!User.IsStrongPassword(command.NewPassword, policy.PasswordMinLength))
        {
            return Result.Failure(DomainError.Validation(IdentityErrors.AuthChangePasswordWeakPassword, policy.PasswordMinLength));
        }

        var now = timeProvider.GetUtcNow();
        var result = await authRepository.ChangePasswordAsync(
            command.UserId,
            user => passwordHashingService.VerifyPassword(user, command.CurrentPassword, out _),
            user => passwordHashingService.HashPassword(user, command.NewPassword),
            now,
            cancellationToken);

        if (result.IsFailure)
        {
            return result;
        }

        Guid? currentFamilyId = null;
        if (!string.IsNullOrWhiteSpace(command.CurrentRefreshToken))
        {
            currentFamilyId = await refreshTokenRepository.ResolveFamilyIdByTokenHashAsync(
                RefreshTokenCrypto.HashToken(command.CurrentRefreshToken),
                cancellationToken);
        }

        await refreshTokenRepository.RevokeAllSecondarySessionsAsync(
            command.UserId,
            currentFamilyId,
            primaryDeviceId: null,
            "PASSWORD_CHANGED",
            now,
            cancellationToken);

        return Result.Success();
    }
}
