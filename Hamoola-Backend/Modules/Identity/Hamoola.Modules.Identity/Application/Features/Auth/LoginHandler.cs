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
    string Password,
    IdentityRefreshMetadata? ClientMetadata = null);

public sealed record DeviceOtpChallengeResponse(
    int OtpLength,
    int OtpExpiresInSeconds,
    int ResendCooldownSeconds,
    string DeliveryProvider,
    string? DevPreviewCode);

public sealed record LoginAttemptOutcome(
    Result<AuthSessionResponse> Result,
    DeviceOtpChallengeResponse? DeviceOtpChallenge = null);

public sealed class LoginHandler(
    IRegistrationRepository registrationRepository,
    IAuthRepository authRepository,
    IIdentityRefreshTokenRepository refreshTokenRepository,
    IPhoneNumberValidator phoneValidator,
    IAuthPolicyProvider policyProvider,
    IPasswordHashingService passwordHashingService,
    IAccessTokenIssuer accessTokenIssuer,
    OtpChallengeDispatcher otpDispatcher,
    TimeProvider timeProvider)
{
    public async Task<Result<AuthSessionResponse>> HandleAsync(
        LoginCommand command,
        CancellationToken cancellationToken)
        => (await HandleWithChallengeAsync(command, cancellationToken)).Result;

    public async Task<LoginAttemptOutcome> HandleWithChallengeAsync(
        LoginCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.PortalCode) || string.IsNullOrWhiteSpace(command.Password))
        {
            return new LoginAttemptOutcome(
                Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.AuthLoginInvalidInput)));
        }

        if (UserPortalAccount.ResolvePortalDefaults(command.PortalCode) is null)
        {
            return new LoginAttemptOutcome(
                Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.AuthLoginInvalidPortal)));
        }

        var portalCode = command.PortalCode.Trim().ToUpperInvariant();
        var portal = await registrationRepository.GetActiveTransactionalPortalAsync(portalCode, cancellationToken);
        if (portal is null)
        {
            return new LoginAttemptOutcome(
                Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.AuthLoginInvalidPortal)));
        }

        if (!phoneValidator.TryNormalize(command.CountryCode, command.PhoneNumber, out var phone))
        {
            return new LoginAttemptOutcome(
                Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.AuthLoginInvalidPhone)));
        }

        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        var now = timeProvider.GetUtcNow();

        var meta = command.ClientMetadata ?? new IdentityRefreshMetadata("WEB", null, null, null);
        var loginResult = await authRepository.ExecuteLoginTransactionAsync(
            phone.CountryCode,
            phone.PhoneNumber,
            (user, account) => EvaluateLogin(user, account, portalCode, command.Password, meta.DeviceId, policy, now),
            cancellationToken);

        if (loginResult.IsFailure)
        {
            DeviceOtpChallengeResponse? deviceOtpChallenge = null;
            if (string.Equals(loginResult.Error.Code, IdentityErrors.AuthLoginDeviceOtpRequired, StringComparison.Ordinal))
            {
                var targetUser = await registrationRepository.FindUserByPhoneAsync(phone.CountryCode, phone.PhoneNumber, cancellationToken);
                if (targetUser is not null)
                {
                    var otpResult = await otpDispatcher.IssueAndSendAsync(
                        targetUser.Id,
                        portalCode,
                        phone.CountryCode,
                        phone.PhoneNumber,
                        OtpPurpose.DeviceVerification,
                        targetUser.PreferredLanguage,
                        (otp, ct) => registrationRepository.SaveOtpChallengeAsync(otp, ct),
                        cancellationToken);
                    if (otpResult.IsFailure)
                    {
                        return new LoginAttemptOutcome(Result.Failure<AuthSessionResponse>(otpResult.Error));
                    }

                    var issued = otpResult.Value;
                    deviceOtpChallenge = new DeviceOtpChallengeResponse(
                        issued.Policy.CodeLength,
                        issued.Policy.ExpirySeconds,
                        issued.Policy.ResendCooldownSeconds,
                        issued.Policy.DeliveryProvider,
                        issued.DevPreviewCode);
                }
            }

            return new LoginAttemptOutcome(loginResult, deviceOtpChallenge);
        }

        if (!string.IsNullOrWhiteSpace(meta.DeviceId))
        {
            await authRepository.SetPrimaryDeviceIfUnsetAsync(loginResult.Value.User.UserId, meta.DeviceId, cancellationToken);
        }

        var (latestUser, _) = await authRepository.FindUserAndAccountReadOnlyAsync(loginResult.Value.User.UserId, cancellationToken);
        var maxSessions = policy.ResolveMaxActiveSessions(latestUser?.PrimaryRole ?? UserRole.Shipper);
        var slidingExpiresAt = now.AddDays(policy.RefreshTokenDays);
        var absoluteExpiresAt = now.AddDays(Math.Clamp(policy.RefreshTokenDays * 2, policy.RefreshTokenDays, 90));
        var refresh = await refreshTokenRepository.CreateWithCapAsync(
            loginResult.Value.User.UserId,
            loginResult.Value.User.PortalAccountId,
            meta,
            slidingExpiresAt,
            absoluteExpiresAt,
            now,
            maxSessions,
            latestUser?.PrimaryDeviceId ?? meta.DeviceId,
            cancellationToken);

        return new LoginAttemptOutcome(Result.Success(loginResult.Value with
        {
            RefreshToken = refresh.RawToken,
            RefreshExpiresAt = refresh.ExpiresAt
        }));
    }

    private LoginEvaluationOutcome<AuthSessionResponse> EvaluateLogin(
        User? user,
        UserPortalAccount? account,
        string portalCode,
        string password,
        string? deviceId,
        AuthPolicy policy,
        DateTimeOffset now)
    {
        if (user is null || account is null)
        {
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(DomainError.Unauthorized(IdentityErrors.AuthLoginInvalidCredentials)),
                PersistChanges: false);
        }

        if (!user.IsPhoneVerified || !user.HasPassword)
        {
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(DomainError.Forbidden(IdentityErrors.AuthLoginRegistrationIncomplete)),
                PersistChanges: false);
        }

        if (!user.CanAccessPortal(portalCode))
        {
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(DomainError.Forbidden(IdentityErrors.AuthLoginWrongPortal)),
                PersistChanges: false);
        }

        var accessError = UserAccessGuard.EvaluateLogin(user, account, now);
        if (accessError is not null)
        {
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(accessError),
                PersistChanges: false);
        }

        if (!passwordHashingService.VerifyPassword(user, password, out var needsRehash))
        {
            var justLocked = user.RecordFailedLogin(
                policy.MaxFailedLoginAttempts,
                TimeSpan.FromMinutes(policy.LockoutMinutes),
                now);

            var error = justLocked
                ? DomainError.TooManyRequests(IdentityErrors.AuthLoginAccountLocked, policy.LockoutMinutes)
                : DomainError.Unauthorized(IdentityErrors.AuthLoginInvalidCredentials);

            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(error),
                PersistChanges: true);
        }

        if (needsRehash)
        {
            user.SetPasswordHash(passwordHashingService.HashPassword(user, password));
        }

        if (!string.IsNullOrWhiteSpace(user.PrimaryDeviceId) &&
            !string.Equals(user.PrimaryDeviceId, deviceId, StringComparison.Ordinal))
        {
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(DomainError.Forbidden(IdentityErrors.AuthLoginDeviceOtpRequired)),
                PersistChanges: needsRehash);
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
