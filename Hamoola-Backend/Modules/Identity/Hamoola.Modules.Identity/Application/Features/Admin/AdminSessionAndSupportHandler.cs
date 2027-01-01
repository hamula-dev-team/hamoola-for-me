using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;

namespace Hamoola.Modules.Identity.Application.Features.Admin;

/// <summary>Application handler for AdminWeb user session revocation, OTP diagnostics, and terms acceptance views.</summary>
public sealed class AdminSessionAndSupportHandler
{
    private readonly IIdentitySessionAdminRepository _sessionAdminRepo;
    private readonly ITrustedDeviceRepository? _trustedDeviceRepo;
    private readonly IStaffAuditWriter _auditWriter;
    private readonly TimeProvider _timeProvider;
    private readonly IRealtimeTokenSecurityCache? _securityCache;
    private readonly IRealtimeEventPublisher? _realtimePublisher;
    private readonly IRealtimeHubConnectionRegistry? _hubConnectionRegistry;

    public AdminSessionAndSupportHandler(
        IIdentitySessionAdminRepository sessionAdminRepo,
        IStaffAuditWriter auditWriter,
        TimeProvider timeProvider,
        ITrustedDeviceRepository? trustedDeviceRepo = null,
        IRealtimeTokenSecurityCache? securityCache = null,
        IRealtimeEventPublisher? realtimePublisher = null,
        IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
    {
        _sessionAdminRepo = sessionAdminRepo;
        _auditWriter = auditWriter;
        _timeProvider = timeProvider;
        _trustedDeviceRepo = trustedDeviceRepo;
        _securityCache = securityCache;
        _realtimePublisher = realtimePublisher;
        _hubConnectionRegistry = hubConnectionRegistry;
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
        if (!TryValidateReason(reason, out var auditReason, out var error))
            return Result.Failure(error);

        var result = await _sessionAdminRepo.RevokeSessionAsync(userId, tokenFamilyId, _timeProvider.GetUtcNow(), ct);
        if (result.IsFailure)
            return result;

        _securityCache?.EvictFamily(tokenFamilyId);
        if (_hubConnectionRegistry is not null)
        {
            await _hubConnectionRegistry.AbortFamilyConnectionsAsync(
                tokenFamilyId,
                HamoolaAuthConstants.ErrorCodeSessionRevoked,
                ct);
        }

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
        if (!TryValidateReason(reason, out var auditReason, out var error))
            return Result.Failure(error);

        var result = await _sessionAdminRepo.RevokeAllSessionsAsync(userId, _timeProvider.GetUtcNow(), ct);
        if (result.IsFailure)
            return result;

        _securityCache?.EvictUser(userId);
        if (_hubConnectionRegistry is not null)
        {
            await _hubConnectionRegistry.AbortUserConnectionsAsync(
                userId,
                HamoolaAuthConstants.ErrorCodeSessionRevoked,
                ct);
        }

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
        if (!TryValidateReason(reason, out var auditReason, out var error))
            return Result.Failure(error);

        var result = await _sessionAdminRepo.ResetOtpRateLimitAsync(userId, _timeProvider.GetUtcNow(), ct);
        if (result.IsFailure)
            return result;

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

    public async Task<Result> RevokeDeviceAsync(
        Guid staffId,
        Guid userId,
        Guid deviceRecordId,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReason(reason, out var auditReason, out var error))
            return Result.Failure(error);

        if (_trustedDeviceRepo is null)
            return Result.Failure(DomainError.Unexpected(IdentityErrors.AdminDevicesNotFound));

        var result = await _trustedDeviceRepo.RevokeDeviceAsync(
            userId,
            deviceRecordId,
            allowRevokePrimary: false,
            "ADMIN_REVOKED",
            _timeProvider.GetUtcNow(),
            ct);
        if (result.IsFailure)
            return result;

        _securityCache?.EvictDevice(deviceRecordId);
        if (_realtimePublisher is not null)
        {
            await _realtimePublisher.SignalOutboxWakeupAsync("identity", ct);
        }
        if (_hubConnectionRegistry is not null)
        {
            await _hubConnectionRegistry.AbortDeviceConnectionsAsync(
                deviceRecordId,
                HamoolaAuthConstants.ErrorCodeDeviceUntrusted,
                ct);
        }

        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_DEVICE_REVOKED", "identity", "trusted_devices", deviceRecordId, "identity.sessions.manage", auditReason),
            ct);
        return Result.Success();
    }

    public async Task<Result> RevokeAllDevicesAsync(
        Guid staffId,
        Guid userId,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReason(reason, out var auditReason, out var error))
            return Result.Failure(error);

        if (_trustedDeviceRepo is null)
            return Result.Failure(DomainError.Unexpected(IdentityErrors.AdminUsersNotFound));

        var result = await _trustedDeviceRepo.RevokeAllDevicesAsync(
            userId,
            "ADMIN_REVOKED_ALL",
            _timeProvider.GetUtcNow(),
            ct);
        if (result.IsFailure)
            return Result.Failure(result.Error);

        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_DEVICES_REVOKED_ALL", "identity", "trusted_devices", userId, "identity.sessions.manage", auditReason),
            ct);
        return Result.Success();
    }

    public async Task<Result> ResetPrimaryDeviceAsync(
        Guid staffId,
        Guid userId,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReason(reason, out var auditReason, out var error))
            return Result.Failure(error);

        if (_trustedDeviceRepo is null)
            return Result.Failure(DomainError.Unexpected(IdentityErrors.AdminUsersNotFound));

        var primary = await _trustedDeviceRepo.GetActivePrimaryByUserAsync(userId, ct);
        if (primary is null)
            return Result.Failure(DomainError.NotFound(IdentityErrors.AdminDevicesNotFound));

        var result = await _trustedDeviceRepo.RevokeDeviceAsync(
            userId,
            primary.Id,
            allowRevokePrimary: true,
            "ADMIN_RESET",
            _timeProvider.GetUtcNow(),
            ct);
        if (result.IsFailure)
            return result;

        _securityCache?.EvictDevice(primary.Id);
        if (_realtimePublisher is not null)
            await _realtimePublisher.SignalOutboxWakeupAsync("identity", ct);
        if (_hubConnectionRegistry is not null)
        {
            await _hubConnectionRegistry.AbortDeviceConnectionsAsync(
                primary.Id,
                HamoolaAuthConstants.ErrorCodeDeviceUntrusted,
                ct);
        }

        await _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, "IDENTITY_DEVICE_PRIMARY_RESET", "identity", "trusted_devices", userId, "identity.sessions.manage", auditReason),
            ct);
        return Result.Success();
    }

    private static bool TryValidateReason(string? reason, out string trimmedReason, out DomainError error)
    {
        trimmedReason = reason?.Trim() ?? string.Empty;
        if (trimmedReason.Length < 5)
        {
            error = DomainError.Validation(IdentityErrors.AdminUsersReasonRequired);
            return false;
        }

        error = DomainError.None;
        return true;
    }

    private static (int Page, int PageSize) NormalizePaging(int page, int pageSize)
        => (page < 1 ? 1 : page, pageSize < 1 ? 20 : Math.Min(pageSize, 100));
}
