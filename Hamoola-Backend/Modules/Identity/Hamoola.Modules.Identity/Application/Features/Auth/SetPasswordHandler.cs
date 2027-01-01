using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record SetPasswordCommand(
    string SetupToken,
    string Password,
    string ConfirmPassword,
    IdentityRefreshMetadata? ClientMetadata = null);

public sealed class SetPasswordHandler(
    IAuthRepository repository,
    ITrustedDeviceRepository trustedDeviceRepository,
    IIdentityRefreshTokenRepository refreshTokenRepository,
    IAuthPolicyProvider policyProvider,
    ISetupTokenValidator setupTokenValidator,
    IPasswordHashingService passwordHashingService,
    IAccessTokenIssuer accessTokenIssuer,
    IDeviceMetadataResolver deviceMetadataResolver,
    TimeProvider timeProvider,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
{
    public async Task<Result<AuthSessionResponse>> HandleAsync(
        SetPasswordCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.SetupToken) ||
            string.IsNullOrWhiteSpace(command.Password) ||
            string.IsNullOrWhiteSpace(command.ConfirmPassword))
        {
            return Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.AuthSetPasswordInvalidInput));
        }

        if (!string.Equals(command.Password, command.ConfirmPassword, StringComparison.Ordinal))
        {
            return Result.Failure<AuthSessionResponse>(DomainError.Validation(IdentityErrors.AuthSetPasswordPasswordMismatch));
        }

        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        if (!User.IsStrongPassword(command.Password, policy.PasswordMinLength))
        {
            return Result.Failure<AuthSessionResponse>(
                DomainError.Validation(IdentityErrors.AuthSetPasswordWeakPassword, policy.PasswordMinLength));
        }

        if (!setupTokenValidator.TryValidate(command.SetupToken, out var tokenClaims) ||
            tokenClaims is null ||
            tokenClaims.SourcePurpose != OtpPurpose.Registration)
        {
            return Result.Failure<AuthSessionResponse>(DomainError.Unauthorized(IdentityErrors.AuthSetPasswordInvalidToken));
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
                DomainError.Unauthorized(IdentityErrors.AuthSetPasswordInvalidToken)),
            SetPasswordPersistenceStatus.TokenAlreadyUsed => Result.Failure<AuthSessionResponse>(
                DomainError.Conflict(IdentityErrors.AuthSetPasswordTokenAlreadyUsed)),
            SetPasswordPersistenceStatus.PasswordAlreadySet => Result.Failure<AuthSessionResponse>(
                DomainError.Conflict(IdentityErrors.AuthSetPasswordAlreadySet)),
            SetPasswordPersistenceStatus.Completed => await BuildSessionResponseAsync(
                persistence.User!,
                persistence.PortalAccount!,
                command.ClientMetadata,
                policy,
                now,
                cancellationToken),
            _ => Result.Failure<AuthSessionResponse>(DomainError.Unexpected(IdentityErrors.AuthSetPasswordInvalidToken))
        };
    }

    private async Task<Result<AuthSessionResponse>> BuildSessionResponseAsync(
        User user,
        UserPortalAccount account,
        IdentityRefreshMetadata? metadata,
        AuthPolicy policy,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var meta = metadata ?? new IdentityRefreshMetadata("WEB", null, null, null);
        var resolved = deviceMetadataResolver.Resolve(meta);
        Guid? trustedDeviceId = null;

        if (!string.IsNullOrWhiteSpace(meta.DeviceId))
        {
            var existing = await trustedDeviceRepository.GetActiveByUserAndDeviceIdAsync(
                user.Id,
                meta.DeviceId,
                cancellationToken);

            if (existing is not null)
            {
                trustedDeviceId = existing.Id;
            }
            else
            {
                var hasPrimary = (await trustedDeviceRepository.GetActivePrimaryByUserAsync(user.Id, cancellationToken)) is not null;
                var device = TrustedDevice.Create(
                    user.Id,
                    meta.DeviceId,
                    resolved.DeviceName,
                    resolved.DeviceModel,
                    resolved.OsName,
                    resolved.ClientPlatform,
                    isPrimary: !hasPrimary,
                    trustSource: "INITIAL_REGISTRATION",
                    trustExpiresAt: null,
                    lastSeenIp: meta.ClientIp,
                    nowUtc: now);

                await trustedDeviceRepository.AddAsync(device, cancellationToken);
                trustedDeviceId = device.Id;
            }
        }

        var slidingExpiresAt = now.AddDays(policy.RefreshTokenDays);
        var absoluteExpiresAt = now.AddDays(Math.Clamp(policy.RefreshTokenDays * 2, policy.RefreshTokenDays, 90));
        var refresh = await refreshTokenRepository.CreateWithCapAsync(
            user.Id,
            account.Id,
            meta,
            slidingExpiresAt,
            absoluteExpiresAt,
            now,
            policy.ResolveMaxActiveSessions(user.PrimaryRole),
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
            policy.AccessTokenMinutes,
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
