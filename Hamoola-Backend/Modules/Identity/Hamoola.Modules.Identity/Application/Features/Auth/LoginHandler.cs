using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record LoginCommand(
    string PortalCode,
    string CountryCode,
    string PhoneNumber,
    string Password);

public sealed class LoginHandler(
    IRegistrationRepository registrationRepository,
    IAuthRepository authRepository,
    IPhoneNumberValidator phoneValidator,
    IAuthPolicyProvider policyProvider,
    IPasswordHashingService passwordHashingService,
    IAccessTokenIssuer accessTokenIssuer,
    TimeProvider timeProvider)
{
    public async Task<Result<AuthSessionResponse>> HandleAsync(
        LoginCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.PortalCode) || string.IsNullOrWhiteSpace(command.Password))
        {
            return Result.Failure<AuthSessionResponse>(Error.Validation(IdentityErrors.AuthLoginInvalidInput));
        }

        if (UserPortalAccount.ResolvePortalDefaults(command.PortalCode) is null)
        {
            return Result.Failure<AuthSessionResponse>(Error.Validation(IdentityErrors.AuthLoginInvalidPortal));
        }

        var portalCode = command.PortalCode.Trim().ToUpperInvariant();
        var portal = await registrationRepository.GetActiveTransactionalPortalAsync(portalCode, cancellationToken);
        if (portal is null)
        {
            return Result.Failure<AuthSessionResponse>(Error.Validation(IdentityErrors.AuthLoginInvalidPortal));
        }

        if (!phoneValidator.TryNormalize(command.CountryCode, command.PhoneNumber, out var phone))
        {
            return Result.Failure<AuthSessionResponse>(Error.Validation(IdentityErrors.AuthLoginInvalidPhone));
        }

        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        var now = timeProvider.GetUtcNow();

        return await authRepository.ExecuteLoginTransactionAsync(
            phone.CountryCode,
            phone.PhoneNumber,
            (user, account) => EvaluateLogin(user, account, portalCode, command.Password, policy, now),
            cancellationToken);
    }

    private LoginEvaluationOutcome<AuthSessionResponse> EvaluateLogin(
        User? user,
        UserPortalAccount? account,
        string portalCode,
        string password,
        AuthPolicy policy,
        DateTimeOffset now)
    {
        if (user is null || account is null)
        {
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(Error.Unauthorized(IdentityErrors.AuthLoginInvalidCredentials)),
                PersistChanges: false);
        }

        if (!user.IsPhoneVerified || !user.HasPassword)
        {
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(Error.Forbidden(IdentityErrors.AuthLoginRegistrationIncomplete)),
                PersistChanges: false);
        }

        if (!user.CanAccessPortal(portalCode))
        {
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(Error.Forbidden(IdentityErrors.AuthLoginWrongPortal)),
                PersistChanges: false);
        }

        if (user.GlobalStatus == UserGlobalStatus.Banned || user.GlobalStatus == UserGlobalStatus.Locked)
        {
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(Error.Forbidden(IdentityErrors.AuthLoginAccountBanned)),
                PersistChanges: false);
        }

        if (account.AccountStatus != PortalAccountStatus.Active)
        {
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(Error.Forbidden(IdentityErrors.AuthLoginAccountSuspended)),
                PersistChanges: false);
        }

        if (user.IsTemporarilyLocked(now))
        {
            var remainingMinutes = Math.Max(1, (int)Math.Ceiling((user.LockedUntil!.Value - now).TotalMinutes));
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(
                    Error.TooManyRequests(
                        IdentityErrors.AuthLoginAccountLocked,
                        new Dictionary<string, object?> { ["minutes"] = remainingMinutes })),
                PersistChanges: false);
        }

        if (!passwordHashingService.VerifyPassword(user, password, out var needsRehash))
        {
            var justLocked = user.RecordFailedLogin(
                policy.MaxFailedLoginAttempts,
                TimeSpan.FromMinutes(policy.LockoutMinutes),
                now);

            var error = justLocked
                ? Error.TooManyRequests(
                    IdentityErrors.AuthLoginAccountLocked,
                    new Dictionary<string, object?> { ["minutes"] = policy.LockoutMinutes })
                : Error.Unauthorized(IdentityErrors.AuthLoginInvalidCredentials);

            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(error),
                PersistChanges: true);
        }

        if (needsRehash)
        {
            user.SetPasswordHash(passwordHashingService.HashPassword(user, password));
        }

        user.RecordSuccessfulLogin(now);
        var token = accessTokenIssuer.IssueAccessToken(user, account, policy.AccessTokenMinutes);

        return new LoginEvaluationOutcome<AuthSessionResponse>(
            Result.Success(new AuthSessionResponse(
                token.Token,
                "Bearer",
                token.ExpiresAt,
                AuthenticatedUserDto.FromEntities(user, account))),
            PersistChanges: true);
    }
}
