using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class IdentitySessionAdminRepository(
    IdentityDbContext dbContext,
    IOtpPolicyProvider? otpPolicyProvider = null) : IIdentitySessionAdminRepository
{
    public async Task<AdminPagedResult<AdminUserSessionItemDto>> ListUserSessionsAsync(
        Guid userId,
        string? filter,
        int page,
        int pageSize,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var primaryTrustedDevice = await dbContext.TrustedDevices
            .AsNoTracking()
            .Where(x => x.UserId == userId && x.IsPrimary && x.RevokedAt == null)
            .Select(x => new { x.Id, x.DeviceId })
            .FirstOrDefaultAsync(cancellationToken);

        var query = dbContext.Set<IdentityRefreshToken>()
            .AsNoTracking()
            .Where(x => x.UserId == userId && x.RevokeReason != "ROTATED");

        if (string.Equals(filter, "ACTIVE", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(x => x.RevokedAt == null && x.ExpiresAt > nowUtc);
        }
        else if (string.Equals(filter, "REVOKED", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(x => x.RevokedAt != null || x.ExpiresAt <= nowUtc);
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var rows = await (
            from rt in query
            join pa in dbContext.Set<UserPortalAccount>().AsNoTracking() on rt.PortalAccountId equals pa.Id
            join td in dbContext.TrustedDevices.AsNoTracking() on rt.TrustedDeviceId equals td.Id into tdJoin
            from td in tdJoin.DefaultIfEmpty()
            orderby rt.CreatedAt descending
            select new AdminUserSessionItemDto(
                rt.TokenFamilyId,
                rt.ClientPlatform,
                rt.DeviceId,
                pa.PortalCode,
                rt.ClientIp,
                rt.CreatedAt,
                rt.ExpiresAt,
                rt.RevokedAt,
                rt.RevokeReason,
                primaryTrustedDevice != null &&
                ((rt.TrustedDeviceId.HasValue && rt.TrustedDeviceId.Value == primaryTrustedDevice.Id) ||
                 (rt.DeviceId != null && rt.DeviceId == primaryTrustedDevice.DeviceId)),
                rt.UserAgent,
                td != null && !string.IsNullOrWhiteSpace(td.DeviceName) ? td.DeviceName : rt.DeviceName))
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new AdminPagedResult<AdminUserSessionItemDto>(rows, page, pageSize, totalCount);
    }

    public async Task<Result> RevokeSessionAsync(Guid userId, Guid tokenFamilyId, DateTimeOffset nowUtc, CancellationToken cancellationToken)
    {
        var updated = await dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            UPDATE identity.refresh_tokens
            SET revoked_at = {nowUtc},
                revoke_reason = 'ADMIN_REVOKED'
            WHERE user_id = {userId}
              AND token_family_id = {tokenFamilyId}
              AND revoked_at IS NULL
              AND expires_at > {nowUtc}
            """,
            cancellationToken);

        return updated > 0
            ? Result.Success()
            : Result.Failure(DomainError.NotFound(IdentityErrors.AuthSessionNotFound));
    }

    public async Task<Result> RevokeAllSessionsAsync(Guid userId, DateTimeOffset nowUtc, CancellationToken cancellationToken)
    {
        var userStatus = await dbContext.Set<User>()
            .AsNoTracking()
            .Where(x => x.Id == userId)
            .Select(x => (UserGlobalStatus?)x.GlobalStatus)
            .FirstOrDefaultAsync(cancellationToken);

        if (userStatus is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AdminUsersNotFound));
        }

        if (userStatus == UserGlobalStatus.Deleted)
        {
            return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
        }

        await dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            UPDATE identity.refresh_tokens
            SET revoked_at = {nowUtc},
                revoke_reason = 'ADMIN_REVOKED'
            WHERE user_id = {userId}
              AND revoked_at IS NULL
              AND expires_at > {nowUtc}
            """,
            cancellationToken);

        return Result.Success();
    }

    public async Task<AdminPagedResult<AdminOtpLogItemDto>> ListOtpLogsAsync(
        Guid userId,
        string? purpose,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var isDeleted = await dbContext.Set<User>()
            .AsNoTracking()
            .Where(x => x.Id == userId)
            .Select(x => x.GlobalStatus == UserGlobalStatus.Deleted)
            .FirstOrDefaultAsync(cancellationToken);

        var query = dbContext.Set<OtpVerification>()
            .AsNoTracking()
            .Where(x => x.UserId == userId);

        if (!string.IsNullOrWhiteSpace(purpose) && IdentityEnumCodec.TryParse<OtpPurpose>(purpose, out var parsedPurpose))
        {
            query = query.Where(x => x.Purpose == parsedPurpose);
        }

        var maxAttempts = otpPolicyProvider is not null
            ? (await otpPolicyProvider.GetPolicyAsync(cancellationToken)).MaxAttempts
            : 5;

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(x => x.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new AdminOtpLogItemDto(
                x.Id,
                IdentityEnumCodec.ToDatabaseValue(x.Purpose),
                x.PortalCode,
                isDeleted ? "***" : x.CountryCode,
                isDeleted ? "********" : x.PhoneNumber,
                x.CreatedAt,
                x.ExpiresAt,
                x.AttemptCount,
                x.VerifiedAt,
                x.ConsumedAt,
                maxAttempts))
            .ToListAsync(cancellationToken);

        return new AdminPagedResult<AdminOtpLogItemDto>(items, page, pageSize, totalCount);
    }

    public async Task<Result> ResetOtpRateLimitAsync(Guid userId, DateTimeOffset nowUtc, CancellationToken cancellationToken)
    {
        var userStatus = await dbContext.Set<User>()
            .AsNoTracking()
            .Where(x => x.Id == userId)
            .Select(x => (UserGlobalStatus?)x.GlobalStatus)
            .FirstOrDefaultAsync(cancellationToken);

        if (userStatus is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AdminUsersNotFound));
        }

        if (userStatus is UserGlobalStatus.Deleted or UserGlobalStatus.Banned)
        {
            return Result.Failure(DomainError.Conflict(IdentityErrors.AdminUsersInvalidStateTransition));
        }

        await dbContext.Database.ExecuteSqlInterpolatedAsync(
            $"""
            UPDATE identity.users
            SET otp_rate_limit_reset_at = {nowUtc}
            WHERE id = {userId}
            """,
            cancellationToken);

        return Result.Success();
    }

    public async Task<AdminPagedResult<AdminUserTermsAcceptanceItemDto>> ListTermsAcceptancesAsync(
        Guid userId,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var query =
            from uta in dbContext.Set<UserTermsAcceptance>().AsNoTracking()
            join tv in dbContext.Set<TermsVersion>().AsNoTracking() on uta.TermsVersionId equals tv.Id
            where uta.UserId == userId
            orderby uta.AcceptedAt descending
            select new AdminUserTermsAcceptanceItemDto(
                tv.VersionCode,
                tv.TitleAr,
                tv.TitleEn,
                IdentityEnumCodec.ToDatabaseValue(tv.TargetRole),
                tv.IsActive,
                uta.AcceptedAt);

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new AdminPagedResult<AdminUserTermsAcceptanceItemDto>(items, page, pageSize, totalCount);
    }
}
