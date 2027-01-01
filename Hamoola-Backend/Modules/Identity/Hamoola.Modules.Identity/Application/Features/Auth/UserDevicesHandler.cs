using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record UserTrustedDeviceDto(
    Guid DeviceRecordId,
    string DeviceName,
    string? DeviceModel,
    string? OsName,
    string ClientPlatform,
    bool IsPrimary,
    bool IsCurrentDevice,
    bool HasActiveSession,
    DateTimeOffset FirstTrustedAt,
    DateTimeOffset LastLoginAt,
    DateTimeOffset? TrustExpiresAt);

public sealed record PromotePrimaryDeviceCommand(
    Guid UserId,
    Guid DeviceRecordId,
    string CurrentPassword);

public sealed record RemoveTrustedDeviceCommand(
    Guid UserId,
    Guid DeviceRecordId,
    string CurrentPassword);

/// <summary>Manages user-facing trusted devices: listing, promoting primary, removing secondary, and logging out others.</summary>
public sealed class UserDevicesHandler(
    IAuthRepository authRepository,
    ITrustedDeviceRepository trustedDeviceRepository,
    IIdentityRefreshTokenRepository refreshTokenRepository,
    IAuthPolicyProvider authPolicyProvider,
    IPasswordHashingService passwordHashingService,
    IDeviceMetadataResolver deviceMetadataResolver,
    TimeProvider timeProvider,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeEventPublisher? realtimePublisher = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
{
    public async Task<Result<IReadOnlyList<UserTrustedDeviceDto>>> ListAsync(
        Guid userId,
        string? currentDeviceId,
        CancellationToken cancellationToken,
        IdentityRefreshMetadata? clientMetadata = null)
    {
        if (userId == Guid.Empty)
        {
            return Result.Failure<IReadOnlyList<UserTrustedDeviceDto>>(DomainError.Unauthorized(IdentityErrors.AuthMeUnauthorized));
        }

        var (user, account) = await authRepository.FindUserAndAccountReadOnlyAsync(userId, cancellationToken);
        if (user is null || account is null)
        {
            return Result.Failure<IReadOnlyList<UserTrustedDeviceDto>>(DomainError.NotFound(IdentityErrors.AuthMeAccountNotFound));
        }

        var now = timeProvider.GetUtcNow();
        var accessError = UserAccessGuard.EvaluateMe(user, account, now);
        if (accessError is not null)
        {
            return Result.Failure<IReadOnlyList<UserTrustedDeviceDto>>(accessError);
        }

        var devices = await trustedDeviceRepository.ListActiveByUserAsync(userId, now, cancellationToken);
        var activeSessionDeviceIds = await refreshTokenRepository.GetActiveTrustedDeviceIdsAsync(userId, now, cancellationToken);
        var trimmedCurrent = string.IsNullOrWhiteSpace(currentDeviceId) ? null : currentDeviceId.Trim();

        if (clientMetadata is not null && trimmedCurrent is not null)
        {
            var currentDevice = devices.FirstOrDefault(
                d => string.Equals(d.DeviceId, trimmedCurrent, StringComparison.Ordinal));
            if (currentDevice is not null)
            {
                var resolved = deviceMetadataResolver.Resolve(clientMetadata);
                var isGenericName = resolved.DeviceName is "Android Device" or "iOS Device" or "Web Browser";
                if (!isGenericName && currentDevice.RefreshMetadata(
                        resolved.DeviceName,
                        resolved.DeviceModel,
                        resolved.OsName,
                        clientMetadata.ClientIp,
                        now))
                {
                    await trustedDeviceRepository.UpdateAsync(currentDevice, cancellationToken);
                }
            }
        }

        var items = devices
            .Select(d => new UserTrustedDeviceDto(
                d.Id,
                d.DeviceName,
                d.DeviceModel,
                d.OsName,
                d.ClientPlatform,
                d.IsPrimary,
                trimmedCurrent is not null && string.Equals(d.DeviceId, trimmedCurrent, StringComparison.Ordinal),
                activeSessionDeviceIds.Contains(d.Id),
                d.FirstTrustedAt,
                d.LastLoginAt,
                d.TrustExpiresAt))
            .OrderByDescending(x => x.IsPrimary)
            .ThenByDescending(x => x.IsCurrentDevice)
            .ThenByDescending(x => x.LastLoginAt)
            .ToList();

        return Result.Success<IReadOnlyList<UserTrustedDeviceDto>>(items);
    }

    public async Task<Result> PromotePrimaryAsync(
        PromotePrimaryDeviceCommand command,
        CancellationToken cancellationToken)
    {
        if (command.UserId == Guid.Empty)
        {
            return Result.Failure(DomainError.Unauthorized(IdentityErrors.AuthMeUnauthorized));
        }

        if (command.DeviceRecordId == Guid.Empty || string.IsNullOrWhiteSpace(command.CurrentPassword))
        {
            return Result.Failure(DomainError.Validation(IdentityErrors.AuthSessionSetPrimaryInvalidInput));
        }

        var (user, account) = await authRepository.FindUserAndAccountReadOnlyAsync(command.UserId, cancellationToken);
        if (user is null || account is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AuthMeAccountNotFound));
        }

        var now = timeProvider.GetUtcNow();
        var accessError = UserAccessGuard.EvaluateMe(user, account, now);
        if (accessError is not null)
        {
            return Result.Failure(accessError);
        }

        var passwordCheck = await authRepository.VerifyCurrentPasswordAsync(
            command.UserId,
            u => passwordHashingService.VerifyPassword(u, command.CurrentPassword, out _),
            IdentityErrors.AuthDevicesPromotePrimaryInvalidPassword,
            cancellationToken);

        if (passwordCheck.IsFailure)
        {
            return passwordCheck;
        }

        var policy = await authPolicyProvider.GetPolicyAsync(cancellationToken);
        var demotedExpiry = now.AddDays(policy.DeviceTrustTtlDays);

        var result = await trustedDeviceRepository.PromoteToPrimaryAsync(
            command.UserId,
            command.DeviceRecordId,
            demotedExpiry,
            now,
            cancellationToken);

        if (result.IsSuccess && realtimePublisher is not null)
        {
            await realtimePublisher.SignalOutboxWakeupAsync("identity", cancellationToken);
        }

        return result;
    }

    public async Task<Result> RemoveSecondaryAsync(
        RemoveTrustedDeviceCommand command,
        CancellationToken cancellationToken)
    {
        if (command.UserId == Guid.Empty)
        {
            return Result.Failure(DomainError.Unauthorized(IdentityErrors.AuthMeUnauthorized));
        }

        if (command.DeviceRecordId == Guid.Empty || string.IsNullOrWhiteSpace(command.CurrentPassword))
        {
            return Result.Failure(DomainError.Validation(IdentityErrors.AuthSessionSetPrimaryInvalidInput));
        }

        var (user, account) = await authRepository.FindUserAndAccountReadOnlyAsync(command.UserId, cancellationToken);
        if (user is null || account is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AuthMeAccountNotFound));
        }

        var now = timeProvider.GetUtcNow();
        var accessError = UserAccessGuard.EvaluateMe(user, account, now);
        if (accessError is not null)
        {
            return Result.Failure(accessError);
        }

        var passwordCheck = await authRepository.VerifyCurrentPasswordAsync(
            command.UserId,
            u => passwordHashingService.VerifyPassword(u, command.CurrentPassword, out _),
            IdentityErrors.AuthDevicesRemoveInvalidPassword,
            cancellationToken);

        if (passwordCheck.IsFailure)
        {
            return passwordCheck;
        }

        var result = await trustedDeviceRepository.RevokeDeviceAsync(
            command.UserId,
            command.DeviceRecordId,
            allowRevokePrimary: false,
            "USER_REMOVED",
            now,
            cancellationToken);

        if (result.IsSuccess)
        {
            securityCache?.EvictDevice(command.DeviceRecordId);
            if (realtimePublisher is not null)
            {
                await realtimePublisher.SignalOutboxWakeupAsync("identity", cancellationToken);
            }
            if (hubConnectionRegistry is not null)
            {
                await hubConnectionRegistry.AbortDeviceConnectionsAsync(
                    command.DeviceRecordId,
                    HamoolaAuthConstants.ErrorCodeDeviceUntrusted,
                    cancellationToken);
            }
        }

        return result;
    }

    public async Task<Result> LogoutOthersAsync(
        Guid userId,
        string? currentDeviceId,
        CancellationToken cancellationToken,
        Guid? currentTokenFamilyId = null)
    {
        if (userId == Guid.Empty)
        {
            return Result.Failure(DomainError.Unauthorized(IdentityErrors.AuthMeUnauthorized));
        }

        var (user, account) = await authRepository.FindUserAndAccountReadOnlyAsync(userId, cancellationToken);
        if (user is null || account is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AuthMeAccountNotFound));
        }

        var now = timeProvider.GetUtcNow();
        var accessError = UserAccessGuard.EvaluateMe(user, account, now);
        if (accessError is not null)
        {
            return Result.Failure(accessError);
        }

        Guid? currentTrustedDeviceId = null;
        if (!string.IsNullOrWhiteSpace(currentDeviceId))
        {
            var current = await trustedDeviceRepository.GetActiveByUserAndDeviceIdAsync(userId, currentDeviceId, cancellationToken);
            currentTrustedDeviceId = current?.Id;
        }

        if (!currentTokenFamilyId.HasValue && !currentTrustedDeviceId.HasValue && string.IsNullOrWhiteSpace(currentDeviceId))
        {
            return Result.Failure(DomainError.Validation(IdentityErrors.AuthSessionNotFound));
        }

        var revokedFamilies = await refreshTokenRepository.RevokeOtherDevicesSessionsAsync(
            userId,
            currentTokenFamilyId,
            currentTrustedDeviceId,
            currentDeviceId,
            "USER_LOGOUT_OTHERS",
            now,
            cancellationToken);

        foreach (var familyId in revokedFamilies)
        {
            securityCache?.EvictFamily(familyId);
            if (hubConnectionRegistry is not null)
            {
                await hubConnectionRegistry.AbortFamilyConnectionsAsync(
                    familyId,
                    HamoolaAuthConstants.ErrorCodeSessionRevoked,
                    cancellationToken);
            }
        }

        return Result.Success();
    }
}
