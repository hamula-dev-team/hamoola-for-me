namespace Hamoola.BuildingBlocks.Realtime;

public sealed record UserTokenSecuritySnapshot(
    Guid UserId,
    long TokenVersion,
    string GlobalStatus,
    DateTimeOffset? LockedUntil);

public sealed record StaffTokenSecuritySnapshot(
    Guid StaffId,
    long TokenVersion,
    string EmploymentStatus,
    DateTimeOffset? LockedUntil);

public sealed record TokenFamilySecuritySnapshot(
    Guid TokenFamilyId,
    Guid SubjectId,
    Guid? TrustedDeviceId,
    DateTimeOffset ExpiresAtUtc,
    DateTimeOffset? RevokedAtUtc);

public sealed record TrustedDeviceSecuritySnapshot(
    Guid TrustedDeviceId,
    Guid UserId,
    DateTimeOffset? TrustExpiresAtUtc,
    DateTimeOffset? RevokedAtUtc);

/// <summary>
/// Short-TTL L1 security cache with per-key stampede protection and explicit write-through eviction.
/// </summary>
public interface IRealtimeTokenSecurityCache
{
    ValueTask<UserTokenSecuritySnapshot?> GetOrCreateUserAsync(
        Guid userId,
        Func<CancellationToken, Task<UserTokenSecuritySnapshot?>> factory,
        CancellationToken cancellationToken = default);

    ValueTask<StaffTokenSecuritySnapshot?> GetOrCreateStaffAsync(
        Guid staffId,
        Func<CancellationToken, Task<StaffTokenSecuritySnapshot?>> factory,
        CancellationToken cancellationToken = default);

    ValueTask<TokenFamilySecuritySnapshot?> GetOrCreateFamilyAsync(
        Guid tokenFamilyId,
        Func<CancellationToken, Task<TokenFamilySecuritySnapshot?>> factory,
        CancellationToken cancellationToken = default);

    ValueTask<TrustedDeviceSecuritySnapshot?> GetOrCreateDeviceAsync(
        Guid trustedDeviceId,
        Func<CancellationToken, Task<TrustedDeviceSecuritySnapshot?>> factory,
        CancellationToken cancellationToken = default);

    void EvictUser(Guid userId);

    void EvictStaff(Guid staffId);

    void EvictFamily(Guid tokenFamilyId);

    void EvictDevice(Guid trustedDeviceId);
}
