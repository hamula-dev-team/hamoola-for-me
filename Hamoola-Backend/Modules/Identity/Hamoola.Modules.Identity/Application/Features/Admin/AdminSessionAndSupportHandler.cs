using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;

namespace Hamoola.Modules.Identity.Application.Features.Admin;

/// <summary>Application handler for AdminWeb user session revocation, OTP diagnostics, and terms acceptance views.</summary>
public sealed class AdminSessionAndSupportHandler
{
    private readonly IIdentitySessionAdminRepository _sessionAdminRepo;
    private readonly IStaffAuditWriter _auditWriter;
    private readonly TimeProvider _timeProvider;

    public AdminSessionAndSupportHandler(
        IIdentitySessionAdminRepository sessionAdminRepo,
        IStaffAuditWriter auditWriter,
        TimeProvider timeProvider)
    {
        _sessionAdminRepo = sessionAdminRepo;
        _auditWriter = auditWriter;
        _timeProvider = timeProvider;
    }

    public async Task<Result<AdminPagedResult<AdminUserSessionItemDto>>> ListUserSessionsAsync(
        Guid userId,
        string? filter,
        int page,
        int pageSize,
        CancellationToken ct)
    {
        var (safePage, safeSize) = NormalizePaging(page, pageSize);
        var result = await _sessionAdminRepo.ListUserSessionsAsync(
            userId,
            filter,
            safePage,
            safeSize,
            _timeProvider.GetUtcNow(),
            ct);
        return Result<AdminPagedResult<AdminUserSessionItemDto>>.Success(result);
    }

    public async Task<Result> RevokeSessionAsync(
        Guid staffId,
        Guid userId,
        Guid tokenFamilyId,
        string? reason,
        CancellationToken ct)
    {
        var result = await _sessionAdminRepo.RevokeSessionAsync(userId, tokenFamilyId, _timeProvider.GetUtcNow(), ct);
        if (result.IsFailure)
            return result;

        var auditReason = string.IsNullOrWhiteSpace(reason) ? "Admin revoked session" : reason.Trim();
        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_SESSION_REVOKED", "identity", "refresh_tokens", tokenFamilyId, "identity.sessions.manage", auditReason),
            ct);
        return Result.Success();
    }

    public async Task<Result> RevokeAllSessionsAsync(
        Guid staffId,
        Guid userId,
        string? reason,
        CancellationToken ct)
    {
        var result = await _sessionAdminRepo.RevokeAllSessionsAsync(userId, _timeProvider.GetUtcNow(), ct);
        if (result.IsFailure)
            return result;

        var auditReason = string.IsNullOrWhiteSpace(reason) ? "Admin revoked all sessions" : reason.Trim();
        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_SESSIONS_REVOKED_ALL", "identity", "refresh_tokens", userId, "identity.sessions.manage", auditReason),
            ct);
        return Result.Success();
    }

    public async Task<Result<AdminPagedResult<AdminOtpLogItemDto>>> ListOtpLogsAsync(
        Guid userId,
        string? purpose,
        int page,
        int pageSize,
        CancellationToken ct)
    {
        var (safePage, safeSize) = NormalizePaging(page, pageSize);
        var result = await _sessionAdminRepo.ListOtpLogsAsync(userId, purpose, safePage, safeSize, ct);
        return Result<AdminPagedResult<AdminOtpLogItemDto>>.Success(result);
    }

    public async Task<Result> ResetOtpRateLimitAsync(
        Guid staffId,
        Guid userId,
        string? reason,
        CancellationToken ct)
    {
        var result = await _sessionAdminRepo.ResetOtpRateLimitAsync(userId, _timeProvider.GetUtcNow(), ct);
        if (result.IsFailure)
            return result;

        var auditReason = string.IsNullOrWhiteSpace(reason) ? "Admin reset OTP rate limit" : reason.Trim();
        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_OTP_RATE_LIMIT_RESET", "identity", "users", userId, "identity.otp.support", auditReason),
            ct);
        return Result.Success();
    }

    public async Task<Result<AdminPagedResult<AdminUserTermsAcceptanceItemDto>>> ListTermsAcceptancesAsync(
        Guid userId,
        int page,
        int pageSize,
        CancellationToken ct)
    {
        var (safePage, safeSize) = NormalizePaging(page, pageSize);
        var result = await _sessionAdminRepo.ListTermsAcceptancesAsync(userId, safePage, safeSize, ct);
        return Result<AdminPagedResult<AdminUserTermsAcceptanceItemDto>>.Success(result);
    }

    private static (int Page, int PageSize) NormalizePaging(int page, int pageSize)
        => (page < 1 ? 1 : page, pageSize < 1 ? 20 : Math.Min(pageSize, 100));
}
