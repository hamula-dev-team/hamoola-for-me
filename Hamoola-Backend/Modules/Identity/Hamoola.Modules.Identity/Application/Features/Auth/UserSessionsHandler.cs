using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

public sealed record UserSessionDto(
    Guid TokenFamilyId,
    string ClientPlatform,
    string? DeviceId,
    string? ClientIp,
    string? UserAgent,
    DateTimeOffset CreatedAt,
    DateTimeOffset ExpiresAt,
    bool IsPrimaryDevice,
    bool IsCurrentSession);

public sealed record SetPrimaryDeviceCommand(
    Guid UserId,
    string CurrentPassword,
    string? DeviceId);

/// <summary>Manages active device sessions, secondary session revocation, and primary device assignment.</summary>
public sealed class UserSessionsHandler(
    IAuthRepository authRepository,
    ITrustedDeviceRepository trustedDeviceRepository,
    IIdentityRefreshTokenRepository refreshTokenRepository,
    TimeProvider timeProvider,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
{
    public async Task<Result<IReadOnlyList<UserSessionDto>>> ListAsync(
        Guid userId,
        string? currentRefreshToken,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return Result.Failure<IReadOnlyList<UserSessionDto>>(DomainError.Unauthorized(IdentityErrors.AuthMeUnauthorized));
        }

        var (user, account) = await authRepository.FindUserAndAccountReadOnlyAsync(userId, cancellationToken);
        if (user is null || account is null)
        {
            return Result.Failure<IReadOnlyList<UserSessionDto>>(DomainError.NotFound(IdentityErrors.AuthMeAccountNotFound));
        }

        var now = timeProvider.GetUtcNow();
        var accessError = UserAccessGuard.EvaluateMe(user, account, now);
        if (accessError is not null)
        {
            return Result.Failure<IReadOnlyList<UserSessionDto>>(accessError);
        }

        var sessions = await refreshTokenRepository.ListActiveSessionsAsync(userId, now, cancellationToken);
        var primaryDevice = await trustedDeviceRepository.GetActivePrimaryByUserAsync(userId, cancellationToken);
        Guid? currentFamilyId = null;
        if (!string.IsNullOrWhiteSpace(currentRefreshToken))
        {
            currentFamilyId = await refreshTokenRepository.ResolveFamilyIdByTokenHashAsync(
                RefreshTokenCrypto.HashToken(currentRefreshToken),
                cancellationToken);
        }

        var items = sessions.Select(s => new UserSessionDto(
            s.TokenFamilyId,
            s.ClientPlatform,
            s.DeviceId,
            s.ClientIp,
            s.UserAgent,
            s.CreatedAt,
            s.ExpiresAt,
            primaryDevice is not null &&
            string.Equals(s.DeviceId, primaryDevice.DeviceId, StringComparison.Ordinal),
            currentFamilyId.HasValue && s.TokenFamilyId == currentFamilyId.Value))
            .ToList();

        return Result.Success<IReadOnlyList<UserSessionDto>>(items);
    }

    public async Task<Result> RevokeSecondaryAsync(
        Guid userId,
        Guid tokenFamilyId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty || tokenFamilyId == Guid.Empty)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AuthSessionNotFound));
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

        var status = await refreshTokenRepository.RevokeSecondarySessionByFamilyAsync(
            userId,
            tokenFamilyId,
            "USER_SESSION_REVOKED",
            now,
            cancellationToken);

        if (status == RevokeSecondarySessionStatus.Succeeded)
        {
            securityCache?.EvictFamily(tokenFamilyId);
            if (hubConnectionRegistry is not null)
            {
                await hubConnectionRegistry.AbortFamilyConnectionsAsync(
                    tokenFamilyId,
                    HamoolaAuthConstants.ErrorCodeSessionRevoked,
                    cancellationToken);
            }
            return Result.Success();
        }

        return status switch
        {
            RevokeSecondarySessionStatus.IsPrimaryProtected => Result.Failure(
                DomainError.Conflict(IdentityErrors.AuthSessionCannotRevokePrimary)),
            _ => Result.Failure(DomainError.NotFound(IdentityErrors.AuthSessionNotFound))
        };
    }

    public async Task<Result> RevokeAllSecondaryAsync(
        Guid userId,
        string? currentRefreshToken,
        CancellationToken cancellationToken)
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

        Guid? currentFamilyId = null;
        if (!string.IsNullOrWhiteSpace(currentRefreshToken))
        {
            currentFamilyId = await refreshTokenRepository.ResolveFamilyIdByTokenHashAsync(
                RefreshTokenCrypto.HashToken(currentRefreshToken),
                cancellationToken);
        }

        var revokedFamilies = await refreshTokenRepository.RevokeAllSecondarySessionsAsync(
            userId,
            currentFamilyId,
            "USER_SESSION_REVOKED",
            timeProvider.GetUtcNow(),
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

    public async Task<Result> SetPrimaryDeviceAsync(
        SetPrimaryDeviceCommand command,
        CancellationToken cancellationToken)
    {
        return Result.Failure(DomainError.Validation(IdentityErrors.AuthSessionSetPrimaryDeviceMissing));
    }
}
