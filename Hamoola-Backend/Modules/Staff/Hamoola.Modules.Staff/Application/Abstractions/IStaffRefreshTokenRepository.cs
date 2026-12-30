namespace Hamoola.Modules.Staff.Application.Abstractions;

public sealed record StaffRefreshMetadata(
    string ClientPlatform,
    string? DeviceId,
    string? ClientIp,
    string? UserAgent);

public sealed record IssuedStaffRefreshToken(
    string RawToken,
    DateTimeOffset ExpiresAt,
    Guid TokenFamilyId = default);

public enum StaffRefreshRotationStatus
{
    Succeeded = 1,
    InvalidOrExpired = 2,
    ReuseDetected = 3,
    AccountInactive = 4,
    NoActivePermissions = 5
}

public sealed record StaffRefreshRotationResult(
    StaffRefreshRotationStatus Status,
    AdminStaffAuthContext? AuthContext = null,
    IssuedStaffRefreshToken? NewRefreshToken = null,
    Guid? RevokedTokenFamilyId = null);

public sealed record ActiveStaffSessionSnapshot(
    Guid TokenFamilyId,
    string ClientPlatform,
    string? DeviceId,
    string? ClientIp,
    string? UserAgent,
    DateTimeOffset CreatedAt,
    DateTimeOffset ExpiresAt);

/// <summary>Persistence port for rotating and revoking staff refresh token families.</summary>
public interface IStaffRefreshTokenRepository
{
    Task<IssuedStaffRefreshToken> CreateAsync(
        Guid staffId,
        StaffRefreshMetadata metadata,
        DateTimeOffset expiresAt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<StaffRefreshRotationResult> RotateAsync(
        string tokenHash,
        StaffRefreshMetadata metadata,
        DateTimeOffset newExpiresAt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<Guid?> RevokeByTokenHashAsync(
        string tokenHash,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<ActiveStaffSessionSnapshot>> ListActiveSessionsAsync(
        Guid staffId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<bool> RevokeSessionAsync(
        Guid staffId,
        Guid tokenFamilyId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<Guid>> RevokeOtherSessionsAsync(
        Guid staffId,
        Guid? currentTokenFamilyId,
        string? currentDeviceId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<Guid>> RevokeAllForStaffAsync(
        Guid staffId,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);
}
