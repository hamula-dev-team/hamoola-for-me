using Hamoola.Modules.Identity.Domain.Entities;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record IdentityRefreshMetadata(
    string ClientPlatform,
    string? DeviceId,
    string? ClientIp,
    string? UserAgent,
    string? DeviceName = null,
    string? DeviceModel = null,
    string? OsName = null,
    string? SecChUaModel = null);

public sealed record IssuedIdentityRefreshToken(
    string RawToken,
    DateTimeOffset ExpiresAt,
    Guid TokenFamilyId = default,
    Guid? TrustedDeviceId = null,
    IReadOnlyList<Guid>? RevokedTokenFamilyIds = null);

public enum IdentityRefreshRotationStatus
{
    Succeeded = 1,
    InvalidOrExpired = 2,
    ReuseDetected = 3,
    AccountInactive = 4,
    DeviceUntrusted = 5
}

public sealed record IdentityRefreshRotationResult(
    IdentityRefreshRotationStatus Status,
    User? User = null,
    UserPortalAccount? PortalAccount = null,
    IssuedIdentityRefreshToken? NewRefreshToken = null,
    Guid? RevokedTokenFamilyId = null,
    Guid? TrustedDeviceId = null);

public enum RevokeSecondarySessionStatus
{
    Succeeded = 1,
    NotFound = 2,
    IsPrimaryProtected = 3
}

public sealed record ActiveUserSessionSnapshot(
    Guid TokenFamilyId,
    string ClientPlatform,
    string? DeviceId,
    string? ClientIp,
    string? UserAgent,
    DateTimeOffset CreatedAt,
    DateTimeOffset ExpiresAt);

/// <summary>Persistence port for rotating and revoking external user refresh token families.</summary>
public interface IIdentityRefreshTokenRepository
{
    Task<IssuedIdentityRefreshToken> CreateAsync(
        Guid userId,
        Guid portalAccountId,
        IdentityRefreshMetadata metadata,
        DateTimeOffset expiresAt,
        DateTimeOffset absoluteExpiresAt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken,
        Guid? trustedDeviceId = null,
        string? deviceName = null);

    Task<IssuedIdentityRefreshToken> CreateWithCapAsync(
        Guid userId,
        Guid portalAccountId,
        IdentityRefreshMetadata metadata,
        DateTimeOffset expiresAt,
        DateTimeOffset absoluteExpiresAt,
        DateTimeOffset nowUtc,
        int maxActiveSessions,
        CancellationToken cancellationToken,
        Guid? trustedDeviceId = null,
        string? deviceName = null);

    Task<IdentityRefreshRotationResult> RotateAsync(
        string tokenHash,
        IdentityRefreshMetadata metadata,
        DateTimeOffset newExpiresAt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<Guid?> RevokeByTokenHashAsync(
        string tokenHash,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<Guid>> RevokeAllForUserAsync(
        Guid userId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<ActiveUserSessionSnapshot>> ListActiveSessionsAsync(
        Guid userId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<Guid?> ResolveFamilyIdByTokenHashAsync(
        string tokenHash,
        CancellationToken cancellationToken);

    Task<RevokeSecondarySessionStatus> RevokeSecondarySessionByFamilyAsync(
        Guid userId,
        Guid tokenFamilyId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<Guid>> RevokeAllSecondarySessionsAsync(
        Guid userId,
        Guid? exceptFamilyId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<Guid>> RevokeByTrustedDeviceAsync(
        Guid trustedDeviceId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<Guid>> RevokeOtherDevicesSessionsAsync(
        Guid userId,
        Guid? currentTokenFamilyId,
        Guid? currentTrustedDeviceId,
        string? currentDeviceId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<HashSet<Guid>> GetActiveTrustedDeviceIdsAsync(
        Guid userId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);
}
