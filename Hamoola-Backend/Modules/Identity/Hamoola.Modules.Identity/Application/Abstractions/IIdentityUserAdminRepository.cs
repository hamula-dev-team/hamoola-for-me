using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record AdminPagedResult<T>(
    IReadOnlyList<T> Items,
    int Page,
    int PageSize,
    int TotalCount);

public sealed record AdminIdentitySegmentCountsDto(
    int New,
    int Verified,
    int PendingDeletion,
    int LockedBanned,
    int Archived);

public sealed record AdminIdentityUsersPageDto(
    IReadOnlyList<AdminIdentityUserListItemDto> Items,
    int Page,
    int PageSize,
    int TotalCount,
    AdminIdentitySegmentCountsDto SegmentCounts);

public sealed record AdminIdentityUserListItemDto(
    Guid UserId,
    string CustomerCode,
    string FullName,
    string CountryCode,
    string PhoneNumber,
    string PrimaryRole,
    string GlobalStatus,
    string? PortalCode,
    string? AccountStatus,
    string? VerificationStatus,
    DateTimeOffset? LastLoginAt,
    DateTimeOffset CreatedAt,
    string RowVersion);

public sealed record AdminPortalAccountItemDto(
    Guid AccountId,
    string PortalCode,
    string AccountType,
    string VerificationStatus,
    string AccountStatus,
    DateTimeOffset? VerifiedAt,
    DateTimeOffset CreatedAt,
    string RowVersion);

public sealed record AdminTrustedDeviceItemDto(
    Guid DeviceRecordId,
    string DeviceName,
    string? DeviceModel,
    string? OsName,
    string ClientPlatform,
    bool IsPrimary,
    string TrustSource,
    DateTimeOffset? TrustExpiresAt,
    DateTimeOffset FirstTrustedAt,
    DateTimeOffset LastLoginAt,
    string? LastSeenIp,
    DateTimeOffset? RevokedAt,
    string? RevokeReason,
    bool HasActiveSession);

public sealed record AdminIdentityUserDetailDto(
    Guid UserId,
    string CustomerCode,
    string FullName,
    string CountryCode,
    string PhoneNumber,
    string? Email,
    string PrimaryRole,
    string GlobalStatus,
    string PreferredLanguage,
    short FailedLoginAttempts,
    DateTimeOffset? LockedUntil,
    DateTimeOffset? LastLoginAt,
    string? PrimaryDeviceName,
    DateTimeOffset CreatedAt,
    string RowVersion,
    IReadOnlyList<AdminPortalAccountItemDto> PortalAccounts,
    IReadOnlyList<AdminTrustedDeviceItemDto> TrustedDevices);

/// <summary>ISP-segregated repository for AdminWeb identity user directory, profile, and account actions.</summary>
public interface IIdentityUserAdminRepository
{
    Task<AdminIdentityUsersPageDto> ListUsersAsync(
        string? search,
        string? role,
        string? globalStatus,
        int page,
        int pageSize,
        CancellationToken cancellationToken,
        string? segment = null,
        string? verificationStatus = null);

    Task<AdminIdentityUserDetailDto?> GetUserDetailAsync(
        Guid userId,
        CancellationToken cancellationToken);

    Task<Result> LockUserAsync(Guid userId, uint expectedRowVersion, DateTimeOffset? lockedUntil, DateTimeOffset nowUtc, CancellationToken cancellationToken);
    Task<Result> UnlockUserAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken);
    Task<Result> ResetLoginLockoutAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken);
    Task<Result> BanUserAsync(Guid userId, uint expectedRowVersion, DateTimeOffset nowUtc, CancellationToken cancellationToken);
    Task<Result> UnbanUserAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken);
    Task<Result<string>> ChangePhoneAsync(Guid userId, uint expectedRowVersion, string countryCode, string phoneNumber, DateTimeOffset nowUtc, CancellationToken cancellationToken);

    Task<Result> SuspendPortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, DateTimeOffset nowUtc, CancellationToken cancellationToken);
    Task<Result> UnsuspendPortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, CancellationToken cancellationToken);
    Task<Result> RevokePortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, DateTimeOffset nowUtc, CancellationToken cancellationToken);
    Task<Result> RestorePortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, CancellationToken cancellationToken);
}
