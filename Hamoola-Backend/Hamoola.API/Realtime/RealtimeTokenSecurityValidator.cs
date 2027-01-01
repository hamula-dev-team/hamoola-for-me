using System.Security.Claims;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Security;

namespace Hamoola.API.Realtime;

internal sealed record RealtimeTokenValidationResult(
    bool IsValid,
    string? ErrorCode = null,
    string? FailureReason = null)
{
    public static readonly RealtimeTokenValidationResult Valid = new(true);

    public static RealtimeTokenValidationResult Fail(string errorCode, string failureReason)
        => new(false, errorCode, failureReason);
}

internal sealed class RealtimeTokenSecurityValidator(
    IRealtimeTokenSecurityCache cache,
    TimeProvider timeProvider,
    IServiceProvider serviceProvider)
{
    public async Task<RealtimeTokenValidationResult> ValidateAsync(
        ClaimsPrincipal principal,
        CancellationToken cancellationToken)
    {
        var purpose = principal.FindFirst(HamoolaAuthConstants.TokenPurposeClaim)?.Value;
        var subjectRaw = principal.FindFirst(HamoolaAuthConstants.SubjectClaim)?.Value;
        if (!Guid.TryParse(subjectRaw, out var subjectId) || subjectId == Guid.Empty)
        {
            return RealtimeTokenValidationResult.Fail(
                HamoolaAuthConstants.ErrorCodeSessionRevoked,
                "Valid subject claim is required.");
        }

        var tokenVersion = ParseLong(principal.FindFirst(HamoolaAuthConstants.TokenVersionClaim)?.Value);
        var tokenFamilyId = ParseGuid(principal.FindFirst(HamoolaAuthConstants.TokenFamilyIdClaim)?.Value);
        var trustedDeviceId = ParseGuid(principal.FindFirst(HamoolaAuthConstants.TrustedDeviceIdClaim)?.Value);
        var nowUtc = timeProvider.GetUtcNow();

        if (string.Equals(purpose, HamoolaAuthConstants.AccessTokenPurpose, StringComparison.Ordinal))
        {
            return await ValidatePortalUserAsync(
                subjectId,
                tokenVersion,
                tokenFamilyId,
                trustedDeviceId,
                nowUtc,
                cancellationToken);
        }

        if (string.Equals(purpose, HamoolaAuthConstants.AdminAccessTokenPurpose, StringComparison.Ordinal))
        {
            return await ValidateAdminStaffAsync(
                subjectId,
                tokenVersion,
                tokenFamilyId,
                nowUtc,
                cancellationToken);
        }

        return RealtimeTokenValidationResult.Fail(
            HamoolaAuthConstants.ErrorCodeSessionRevoked,
            "Operational access token purpose is required.");
    }

    private async Task<RealtimeTokenValidationResult> ValidatePortalUserAsync(
        Guid userId,
        long? tokenVersion,
        Guid? tokenFamilyId,
        Guid? trustedDeviceId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var reader = serviceProvider.GetService<IIdentityTokenSecurityReader>();
        if (reader is null)
        {
            return RealtimeTokenValidationResult.Valid;
        }

        var user = await cache.GetOrCreateUserAsync(
            userId,
            ct => reader.GetUserSnapshotAsync(userId, ct),
            cancellationToken);

        if (user is null)
        {
            return RealtimeTokenValidationResult.Fail(
                HamoolaAuthConstants.ErrorCodeSessionRevoked,
                "User security record not found.");
        }

        if (!IsActiveStatus(user.GlobalStatus) || (user.LockedUntil.HasValue && user.LockedUntil.Value > nowUtc))
        {
            return RealtimeTokenValidationResult.Fail(
                HamoolaAuthConstants.ErrorCodeAccountLocked,
                $"User account status '{user.GlobalStatus}' is not active.");
        }

        if (tokenVersion.HasValue ? tokenVersion.Value < user.TokenVersion : user.TokenVersion > 1)
        {
            return RealtimeTokenValidationResult.Fail(
                HamoolaAuthConstants.ErrorCodeSessionRevoked,
                "Token version has been superseded.");
        }

        if (trustedDeviceId.HasValue)
        {
            var device = await cache.GetOrCreateDeviceAsync(
                trustedDeviceId.Value,
                ct => reader.GetDeviceSnapshotAsync(trustedDeviceId.Value, ct),
                cancellationToken);

            if (device is null ||
                device.RevokedAtUtc.HasValue ||
                (device.TrustExpiresAtUtc.HasValue && device.TrustExpiresAtUtc.Value <= nowUtc))
            {
                return RealtimeTokenValidationResult.Fail(
                    HamoolaAuthConstants.ErrorCodeDeviceUntrusted,
                    "Trusted device has been revoked or expired.");
            }
        }

        if (tokenFamilyId.HasValue)
        {
            var family = await cache.GetOrCreateFamilyAsync(
                tokenFamilyId.Value,
                ct => reader.GetFamilySnapshotAsync(tokenFamilyId.Value, ct),
                cancellationToken);

            if (family is null || family.RevokedAtUtc.HasValue || family.ExpiresAtUtc <= nowUtc)
            {
                return RealtimeTokenValidationResult.Fail(
                    HamoolaAuthConstants.ErrorCodeSessionRevoked,
                    "Token family has been revoked or expired.");
            }
        }

        return RealtimeTokenValidationResult.Valid;
    }

    private async Task<RealtimeTokenValidationResult> ValidateAdminStaffAsync(
        Guid staffId,
        long? tokenVersion,
        Guid? tokenFamilyId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var reader = serviceProvider.GetService<IStaffTokenSecurityReader>();
        if (reader is null)
        {
            return RealtimeTokenValidationResult.Valid;
        }

        var staff = await cache.GetOrCreateStaffAsync(
            staffId,
            ct => reader.GetStaffSnapshotAsync(staffId, ct),
            cancellationToken);

        if (staff is null)
        {
            return RealtimeTokenValidationResult.Fail(
                HamoolaAuthConstants.ErrorCodeSessionRevoked,
                "Staff security record not found.");
        }

        if (!IsActiveStatus(staff.EmploymentStatus) || (staff.LockedUntil.HasValue && staff.LockedUntil.Value > nowUtc))
        {
            return RealtimeTokenValidationResult.Fail(
                HamoolaAuthConstants.ErrorCodeAccountLocked,
                $"Staff employment status '{staff.EmploymentStatus}' is not active.");
        }

        if (tokenVersion.HasValue ? tokenVersion.Value < staff.TokenVersion : staff.TokenVersion > 1)
        {
            return RealtimeTokenValidationResult.Fail(
                HamoolaAuthConstants.ErrorCodeSessionRevoked,
                "Staff token version has been superseded.");
        }

        if (tokenFamilyId.HasValue)
        {
            var family = await cache.GetOrCreateFamilyAsync(
                tokenFamilyId.Value,
                ct => reader.GetFamilySnapshotAsync(tokenFamilyId.Value, ct),
                cancellationToken);

            if (family is null || family.RevokedAtUtc.HasValue || family.ExpiresAtUtc <= nowUtc)
            {
                return RealtimeTokenValidationResult.Fail(
                    HamoolaAuthConstants.ErrorCodeSessionRevoked,
                    "Staff token family has been revoked or expired.");
            }
        }

        return RealtimeTokenValidationResult.Valid;
    }

    private static bool IsActiveStatus(string? status)
        => string.Equals(status, "ACTIVE", StringComparison.OrdinalIgnoreCase);

    private static long? ParseLong(string? raw)
        => long.TryParse(raw, out var value) ? value : null;

    private static Guid? ParseGuid(string? raw)
        => Guid.TryParse(raw, out var value) && value != Guid.Empty ? value : null;
}
