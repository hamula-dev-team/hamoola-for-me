using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record VerifyDeviceOtpCommand(
    string PortalCode,
    string CountryCode,
    string PhoneNumber,
    string Code,
    IdentityRefreshMetadata? ClientMetadata = null);

/// <summary>Verifies a secondary-device login OTP challenge and opens a bounded secondary session.</summary>
public sealed class VerifyDeviceOtpHandler(
    IRegistrationRepository registrationRepository,
    IAuthRepository authRepository,
    ITrustedDeviceRepository trustedDeviceRepository,
    IIdentityRefreshTokenRepository refreshTokenRepository,
    IPhoneNumberValidator phoneValidator,
    IOtpPolicyProvider otpPolicyProvider,
    IAuthPolicyProvider authPolicyProvider,
    IOtpCodeGenerator codeGenerator,
    IAccessTokenIssuer accessTokenIssuer,
    IDeviceMetadataResolver deviceMetadataResolver,
    TimeProvider timeProvider,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
{
    public async Task<Result<AuthSessionResponse>> HandleAsync(
        VerifyDeviceOtpCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.PortalCode) || string.IsNullOrWhiteSpace(command.Code))
        {
            return Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.OtpVerifyInvalidInput));
        }

        if (UserPortalAccount.ResolvePortalDefaults(command.PortalCode) is null)
        {
            return Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.OtpVerifyInvalidPortal));
        }

        var portalCode = command.PortalCode.Trim().ToUpperInvariant();
        var portal = await registrationRepository.GetActiveTransactionalPortalAsync(portalCode, cancellationToken);
        if (portal is null)
        {
            return Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.OtpVerifyInvalidPortal));
        }

        if (!phoneValidator.TryNormalize(command.CountryCode, command.PhoneNumber, out var phone))
        {
            return Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.OtpVerifyInvalidPhone));
        }

        var otpPolicy = await otpPolicyProvider.GetPolicyAsync(cancellationToken);
        var trimmedCode = command.Code.Trim();
        if (trimmedCode.Length != otpPolicy.CodeLength)
        {
            return Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.OtpVerifyInvalidCode));
        }

        var now = timeProvider.GetUtcNow();
        var verification = await registrationRepository.VerifyLatestOtpAtomicAsync(
            phone.CountryCode,
            phone.PhoneNumber,
            portalCode,
            OtpPurpose.DeviceVerification,
            trimmedCode,
            otpPolicy.MaxAttempts,
            now,
            (userId, code, hash) => codeGenerator.VerifyHash(userId, code, hash),
            cancellationToken);

        switch (verification.Status)
        {
            case OtpVerificationStatusCode.NotFound:
                return Result.Failure<AuthSessionResponse>(DomainError.NotFound(IdentityErrors.OtpVerifyChallengeNotFound));
            case OtpVerificationStatusCode.Expired:
                return Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.OtpVerifyExpired));
            case OtpVerificationStatusCode.MaxAttemptsExceeded:
                return Result.Failure<AuthSessionResponse>(DomainError.TooManyRequests(IdentityErrors.OtpVerifyMaxAttemptsExceeded));
            case OtpVerificationStatusCode.InvalidCode:
                return Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.OtpVerifyInvalidCode, verification.RemainingAttempts));
        }

        var userId = verification.UserId ?? Guid.Empty;
        var (user, account) = await authRepository.FindUserAndAccountReadOnlyAsync(userId, cancellationToken);
        if (user is null || account is null)
        {
            return Result.Failure<AuthSessionResponse>(DomainError.NotFound(IdentityErrors.AuthMeAccountNotFound));
        }

        var accessError = UserAccessGuard.EvaluateLogin(user, account, now);
        if (accessError is not null)
        {
            return Result.Failure<AuthSessionResponse>(accessError);
        }

        var authPolicy = await authPolicyProvider.GetPolicyAsync(cancellationToken);
        var meta = command.ClientMetadata ?? new IdentityRefreshMetadata("WEB", null, null, null);
        var resolved = deviceMetadataResolver.Resolve(meta);
        Guid? trustedDeviceId = null;

        if (!string.IsNullOrWhiteSpace(meta.DeviceId))
        {
            var existing = await trustedDeviceRepository.GetActiveByUserAndDeviceIdAsync(
                user.Id,
                meta.DeviceId,
                cancellationToken);

            if (existing is not null && existing.IsExpired(now))
            {
                await trustedDeviceRepository.RevokeDeviceAsync(
                    user.Id,
                    existing.Id,
                    allowRevokePrimary: true,
                    "TRUST_EXPIRED",
                    now,
                    cancellationToken);
                existing = null;
            }

            if (existing is not null)
            {
                existing.RecordLogin(
                    resolved.DeviceName,
                    resolved.DeviceModel,
                    resolved.OsName,
                    meta.ClientIp,
                    now);
                await trustedDeviceRepository.UpdateAsync(existing, cancellationToken);
                trustedDeviceId = existing.Id;
            }
            else
            {
                var activeCount = await trustedDeviceRepository.CountActiveByUserAsync(user.Id, now, cancellationToken);
                var maxDevices = authPolicy.ResolveMaxTrustedDevices(user.PrimaryRole);
                if (activeCount >= maxDevices)
                {
                    return Result.Failure<AuthSessionResponse>(
                        DomainError.Forbidden(IdentityErrors.AuthLoginDeviceLimitReached));
                }

                var hasActivePrimary = (await trustedDeviceRepository.GetActivePrimaryByUserAsync(user.Id, cancellationToken)) is not null;
                var isPrimary = !hasActivePrimary;
                DateTimeOffset? trustExpiresAt = isPrimary ? null : now.AddDays(authPolicy.DeviceTrustTtlDays);

                var newDevice = TrustedDevice.Create(
                    user.Id,
                    meta.DeviceId,
                    resolved.DeviceName,
                    resolved.DeviceModel,
                    resolved.OsName,
                    resolved.ClientPlatform,
                    isPrimary,
                    "DEVICE_OTP",
                    trustExpiresAt,
                    meta.ClientIp,
                    now);

                await trustedDeviceRepository.AddAsync(newDevice, cancellationToken);
                trustedDeviceId = newDevice.Id;
            }
        }

        var slidingExpiresAt = now.AddDays(authPolicy.RefreshTokenDays);
        var absoluteExpiresAt = now.AddDays(Math.Clamp(authPolicy.RefreshTokenDays * 2, authPolicy.RefreshTokenDays, 90));
        var refresh = await refreshTokenRepository.CreateWithCapAsync(
            user.Id,
            account.Id,
            meta,
            slidingExpiresAt,
            absoluteExpiresAt,
            now,
            authPolicy.ResolveMaxActiveSessions(user.PrimaryRole),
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
            user,
            account,
            authPolicy.AccessTokenMinutes,
            refresh.TokenFamilyId,
            trustedDeviceId);

        return Result.Success(new AuthSessionResponse(
            token.Token,
            "Bearer",
            token.ExpiresAt,
            AuthenticatedUserDto.FromEntities(user, account),
            refresh.RawToken,
            refresh.ExpiresAt));
    }
}
