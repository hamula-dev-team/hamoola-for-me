using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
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
    ITrustedDeviceRepository trustedDeviceRepository,
    IIdentityRefreshTokenRepository refreshTokenRepository,
    IPhoneNumberValidator phoneValidator,
    IAuthPolicyProvider policyProvider,
    IPasswordHashingService passwordHashingService,
    IAccessTokenIssuer accessTokenIssuer,
    IDeviceMetadataResolver deviceMetadataResolver,
    OtpChallengeDispatcher otpDispatcher,
    TimeProvider timeProvider,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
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
            (user, account) => EvaluateLogin(user, account, portalCode, command.Password, policy, now),
            cancellationToken);

        if (loginResult.IsFailure)
        {
            return new LoginAttemptOutcome(loginResult);
        }

        var userId = loginResult.Value.User.UserId;
        var (latestUser, latestAccount) = await authRepository.FindUserAndAccountReadOnlyAsync(userId, cancellationToken);
        if (latestUser is null || latestAccount is null)
        {
            return new LoginAttemptOutcome(
                Result.Failure<AuthSessionResponse>(DomainError.Unauthorized(IdentityErrors.AuthLoginInvalidCredentials)));
        }

        var userRole = latestUser.PrimaryRole;
        var resolved = deviceMetadataResolver.Resolve(meta);
        Guid? trustedDeviceId = null;

        if (policy.DeviceTrustEnabled && !string.IsNullOrWhiteSpace(meta.DeviceId))
        {
            var trustedDevice = await trustedDeviceRepository.GetActiveByUserAndDeviceIdAsync(
                userId,
                meta.DeviceId,
                cancellationToken);

            if (trustedDevice is not null && trustedDevice.IsExpired(now))
            {
                await trustedDeviceRepository.RevokeDeviceAsync(
                    userId,
                    trustedDevice.Id,
                    allowRevokePrimary: true,
                    "TRUST_EXPIRED",
                    now,
                    cancellationToken);
                trustedDevice = null;
            }

            if (trustedDevice is not null)
            {
                trustedDevice.RecordLogin(
                    resolved.DeviceName,
                    resolved.DeviceModel,
                    resolved.OsName,
                    meta.ClientIp,
                    now);
                await trustedDeviceRepository.UpdateAsync(trustedDevice, cancellationToken);
                trustedDeviceId = trustedDevice.Id;
            }
            else
            {
                var activeCount = await trustedDeviceRepository.CountActiveByUserAsync(userId, now, cancellationToken);
                var maxDevices = policy.ResolveMaxTrustedDevices(userRole);
                if (activeCount >= maxDevices)
                {
                    return new LoginAttemptOutcome(
                        Result.Failure<AuthSessionResponse>(
                            DomainError.Forbidden(IdentityErrors.AuthLoginDeviceLimitReached)));
                }

                var otpResult = await otpDispatcher.IssueAndSendAsync(
                    userId,
                    portalCode,
                    phone.CountryCode,
                    phone.PhoneNumber,
                    OtpPurpose.DeviceVerification,
                    latestUser.PreferredLanguage,
                    (otp, ct) => registrationRepository.SaveOtpChallengeAsync(otp, ct),
                    cancellationToken);
                if (otpResult.IsFailure)
                {
                    return new LoginAttemptOutcome(Result.Failure<AuthSessionResponse>(otpResult.Error));
                }

                var issued = otpResult.Value;
                var deviceOtpChallenge = new DeviceOtpChallengeResponse(
                    issued.Policy.CodeLength,
                    issued.Policy.ExpirySeconds,
                    issued.Policy.ResendCooldownSeconds,
                    issued.Policy.DeliveryProvider,
                    issued.DevPreviewCode);

                return new LoginAttemptOutcome(
                    Result.Failure<AuthSessionResponse>(
                        DomainError.Forbidden(IdentityErrors.AuthLoginDeviceOtpRequired)),
                    deviceOtpChallenge);
            }
        }

        var maxSessions = policy.ResolveMaxActiveSessions(userRole);
        var slidingExpiresAt = now.AddDays(policy.RefreshTokenDays);
        var absoluteExpiresAt = now.AddDays(Math.Clamp(policy.RefreshTokenDays * 2, policy.RefreshTokenDays, 90));
        var refresh = await refreshTokenRepository.CreateWithCapAsync(
            userId,
            latestAccount.Id,
            meta,
            slidingExpiresAt,
            absoluteExpiresAt,
            now,
            maxSessions,
            cancellationToken,
            trustedDeviceId,
            resolved.DeviceName);

        if (refresh.RevokedTokenFamilyIds is { Count: > 0 })
        {
            foreach (var revokedFamilyId in refresh.RevokedTokenFamilyIds)
            {
                securityCache?.EvictFamily(revokedFamilyId);
                if (hubConnectionRegistry is not null)
                {
                    await hubConnectionRegistry.AbortFamilyConnectionsAsync(
                        revokedFamilyId,
                        HamoolaAuthConstants.ErrorCodeSessionRevoked,
                        cancellationToken);
                }
            }
        }

        var token = accessTokenIssuer.IssueAccessToken(
            latestUser,
            latestAccount,
            policy.AccessTokenMinutes,
            refresh.TokenFamilyId,
            trustedDeviceId);

        return new LoginAttemptOutcome(Result.Success(new AuthSessionResponse(
            token.Token,
            "Bearer",
            token.ExpiresAt,
            AuthenticatedUserDto.FromEntities(latestUser, latestAccount),
            refresh.RawToken,
            refresh.ExpiresAt)));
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

        if (user.IsTemporarilyLocked(now))
        {
            var remainingMinutes = Math.Max(1, (int)Math.Ceiling((user.LockedUntil!.Value - now).TotalMinutes));
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(
                    DomainError.TooManyRequests(IdentityErrors.AuthLoginAccountLocked, remainingMinutes)),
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

        var accessError = UserAccessGuard.EvaluateLogin(user, account, now);
        if (accessError is not null)
        {
            return new LoginEvaluationOutcome<AuthSessionResponse>(
                Result.Failure<AuthSessionResponse>(accessError),
                PersistChanges: false);
        }

        if (needsRehash)
        {
            user.SetPasswordHash(passwordHashingService.HashPassword(user, password));
        }

        user.RecordSuccessfulLogin(now);

        return new LoginEvaluationOutcome<AuthSessionResponse>(
            Result.Success(new AuthSessionResponse(
                string.Empty,
                "Bearer",
                now,
                AuthenticatedUserDto.FromEntities(user, account))),
            PersistChanges: true);
    }
}
