namespace Hamoola.Modules.Staff.Application.Abstractions;

public sealed record StaffRefreshMetadata(
    string ClientPlatform,
    string? DeviceId,
    string? ClientIp,
    string? UserAgent);

public sealed record IssuedStaffRefreshToken(
    string RawToken,
    DateTimeOffset ExpiresAt);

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
    IssuedStaffRefreshToken? NewRefreshToken = null);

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

    Task RevokeByTokenHashAsync(
        string tokenHash,
        string reason,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);
}
