using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record AdminUserSessionItemDto(
    Guid TokenFamilyId,
    string ClientPlatform,
    string? DeviceId,
    string PortalCode,
    string? ClientIp,
    DateTimeOffset CreatedAt,
    DateTimeOffset ExpiresAt,
    DateTimeOffset? RevokedAt,
    string? RevokeReason,
    bool IsPrimaryDevice,
    string? UserAgent = null,
    string? DeviceName = null);

public sealed record AdminOtpLogItemDto(
    Guid OtpId,
    string Purpose,
    string PortalCode,
    string CountryCode,
    string PhoneNumber,
    DateTimeOffset CreatedAt,
    DateTimeOffset ExpiresAt,
    short AttemptCount,
    DateTimeOffset? VerifiedAt,
    DateTimeOffset? ConsumedAt,
    int MaxAttempts = 5);

public sealed record AdminUserTermsAcceptanceItemDto(
    string VersionCode,
    string TitleAr,
    string TitleEn,
    string TargetRole,
    bool IsVersionActive,
    DateTimeOffset AcceptedAt);

/// <summary>ISP-segregated repository for AdminWeb session, OTP diagnostic, and terms acceptance views.</summary>
public interface IIdentitySessionAdminRepository
{
    Task<AdminPagedResult<AdminUserSessionItemDto>> ListUserSessionsAsync(
        Guid userId,
        string? filter,
        int page,
        int pageSize,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);

    Task<Result> RevokeSessionAsync(Guid userId, Guid tokenFamilyId, DateTimeOffset nowUtc, CancellationToken cancellationToken);
    Task<Result> RevokeAllSessionsAsync(Guid userId, DateTimeOffset nowUtc, CancellationToken cancellationToken);

    Task<AdminPagedResult<AdminOtpLogItemDto>> ListOtpLogsAsync(
        Guid userId,
        string? purpose,
        int page,
        int pageSize,
        CancellationToken cancellationToken);

    Task<Result> ResetOtpRateLimitAsync(Guid userId, DateTimeOffset nowUtc, CancellationToken cancellationToken);

    Task<AdminPagedResult<AdminUserTermsAcceptanceItemDto>> ListTermsAcceptancesAsync(
        Guid userId,
        int page,
        int pageSize,
        CancellationToken cancellationToken);
}
