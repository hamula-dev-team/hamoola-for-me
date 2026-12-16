using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record SetPasswordCommand(
    string SetupToken,
    string Password,
    string ConfirmPassword);

public sealed class SetPasswordHandler(
    IAuthRepository repository,
    IAuthPolicyProvider policyProvider,
    ISetupTokenValidator setupTokenValidator,
    IPasswordHashingService passwordHashingService,
    IAccessTokenIssuer accessTokenIssuer,
    TimeProvider timeProvider)
{
    public async Task<Result<AuthSessionResponse>> HandleAsync(
        SetPasswordCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.SetupToken) ||
            string.IsNullOrWhiteSpace(command.Password) ||
            string.IsNullOrWhiteSpace(command.ConfirmPassword))
        {
            return Result.Failure<AuthSessionResponse>(Error.Validation(IdentityErrors.AuthSetPasswordInvalidInput));
        }

        if (!string.Equals(command.Password, command.ConfirmPassword, StringComparison.Ordinal))
        {
            return Result.Failure<AuthSessionResponse>(Error.Validation(IdentityErrors.AuthSetPasswordPasswordMismatch));
        }

        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        if (!User.IsStrongPassword(command.Password, policy.PasswordMinLength))
        {
            return Result.Failure<AuthSessionResponse>(
                Error.Validation(
                    IdentityErrors.AuthSetPasswordWeakPassword,
                    new Dictionary<string, object?> { ["minLength"] = policy.PasswordMinLength }));
        }

        if (!setupTokenValidator.TryValidate(command.SetupToken, out var tokenClaims) ||
            tokenClaims is null ||
            tokenClaims.SourcePurpose != OtpPurpose.Registration)
        {
            return Result.Failure<AuthSessionResponse>(Error.Unauthorized(IdentityErrors.AuthSetPasswordInvalidToken));
        }

        var now = timeProvider.GetUtcNow();
        var persistence = await repository.CompleteRegistrationPasswordAsync(
            tokenClaims.UserId,
            tokenClaims.PortalAccountId,
            tokenClaims.OtpId,
            user => passwordHashingService.HashPassword(user, command.Password),
            now,
            cancellationToken);

        return persistence.Status switch
        {
            SetPasswordPersistenceStatus.InvalidChallenge => Result.Failure<AuthSessionResponse>(
                Error.Unauthorized(IdentityErrors.AuthSetPasswordInvalidToken)),
            SetPasswordPersistenceStatus.TokenAlreadyUsed => Result.Failure<AuthSessionResponse>(
                Error.Conflict(IdentityErrors.AuthSetPasswordTokenAlreadyUsed)),
            SetPasswordPersistenceStatus.PasswordAlreadySet => Result.Failure<AuthSessionResponse>(
                Error.Conflict(IdentityErrors.AuthSetPasswordAlreadySet)),
            SetPasswordPersistenceStatus.Completed => BuildSessionResponse(
                persistence.User!,
                persistence.PortalAccount!,
                policy.AccessTokenMinutes),
            _ => Result.Failure<AuthSessionResponse>(Error.Unexpected(IdentityErrors.AuthSetPasswordInvalidToken))
        };
    }

    private Result<AuthSessionResponse> BuildSessionResponse(
        User user,
        UserPortalAccount account,
        int accessTokenMinutes)
    {
        var token = accessTokenIssuer.IssueAccessToken(user, account, accessTokenMinutes);
        return Result.Success(new AuthSessionResponse(
            token.Token,
            "Bearer",
            token.ExpiresAt,
            AuthenticatedUserDto.FromEntities(user, account)));
    }
}
