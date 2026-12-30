using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;

namespace Hamoola.Modules.Identity.Application.Features.Admin;

/// <summary>Application handler for AdminWeb user directory, security gates, phone changes, and portal account lifecycle actions.</summary>
public sealed class AdminUserManagementHandler
{
    private readonly IIdentityUserAdminRepository _userAdminRepo;
    private readonly IIdentityRefreshTokenRepository _refreshTokenRepo;
    private readonly IPhoneNumberValidator _phoneValidator;
    private readonly IStaffAuditWriter _auditWriter;
    private readonly TimeProvider _timeProvider;
    private readonly IRealtimeTokenSecurityCache? _securityCache;
    private readonly IRealtimeEventPublisher? _realtimePublisher;
    private readonly IRealtimeHubConnectionRegistry? _hubConnectionRegistry;

    public AdminUserManagementHandler(
        IIdentityUserAdminRepository userAdminRepo,
        IIdentityRefreshTokenRepository refreshTokenRepo,
        IPhoneNumberValidator phoneValidator,
        IStaffAuditWriter auditWriter,
        TimeProvider timeProvider,
        IRealtimeTokenSecurityCache? securityCache = null,
        IRealtimeEventPublisher? realtimePublisher = null,
        IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
    {
        _userAdminRepo = userAdminRepo;
        _refreshTokenRepo = refreshTokenRepo;
        _phoneValidator = phoneValidator;
        _auditWriter = auditWriter;
        _timeProvider = timeProvider;
        _securityCache = securityCache;
        _realtimePublisher = realtimePublisher;
        _hubConnectionRegistry = hubConnectionRegistry;
    }

    public async Task<Result<AdminIdentityUsersPageDto>> ListUsersAsync(
        string? search,
        string? role,
        string? globalStatus,
        int page,
        int pageSize,
        CancellationToken ct,
        string? segment = null,
        string? verificationStatus = null)
    {
        var (safePage, safeSize) = NormalizePaging(page, pageSize);
        var result = await _userAdminRepo.ListUsersAsync(search, role, globalStatus, safePage, safeSize, ct, segment, verificationStatus);
        return Result<AdminIdentityUsersPageDto>.Success(result);
    }

    public async Task<Result<AdminIdentityUserDetailDto>> GetUserDetailAsync(Guid userId, CancellationToken ct)
    {
        var detail = await _userAdminRepo.GetUserDetailAsync(userId, ct);
        return detail is null
            ? Result.Failure<AdminIdentityUserDetailDto>(DomainError.NotFound(IdentityErrors.AdminUsersNotFound))
            : Result.Success(detail);
    }

    public async Task<Result> LockUserAsync(
        Guid staffId,
        Guid userId,
        string? rowVersion,
        DateTimeOffset? lockedUntil,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReasonAndToken(reason, rowVersion, out var trimmedReason, out var expectedRowVersion, out var error))
            return Result.Failure(error);

        var now = _timeProvider.GetUtcNow();
        if (lockedUntil.HasValue && lockedUntil.Value <= now)
            return Result.Failure(DomainError.Validation(IdentityErrors.AdminUsersLockInvalidUntil));

        var result = await _userAdminRepo.LockUserAsync(userId, expectedRowVersion, lockedUntil, now, ct);
        if (result.IsFailure)
            return result;

        await NotifyUserSecurityRevokedAsync(userId, HamoolaAuthConstants.ErrorCodeAccountLocked, ct);
        await WriteAuditAsync(staffId, "IDENTITY_USER_LOCKED", "users", userId, "identity.users.lock", trimmedReason, ct);
        return Result.Success();
    }

    public async Task<Result> UnlockUserAsync(
        Guid staffId,
        Guid userId,
        string? rowVersion,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReasonAndToken(reason, rowVersion, out var trimmedReason, out var expectedRowVersion, out var error))
            return Result.Failure(error);

        var result = await _userAdminRepo.UnlockUserAsync(userId, expectedRowVersion, ct);
        if (result.IsFailure)
            return result;

        _securityCache?.EvictUser(userId);
        await WriteAuditAsync(staffId, "IDENTITY_USER_UNLOCKED", "users", userId, "identity.users.lock", trimmedReason, ct);
        return Result.Success();
    }

    public async Task<Result> ResetLoginLockoutAsync(
        Guid staffId,
        Guid userId,
        string? rowVersion,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReasonAndToken(reason, rowVersion, out var trimmedReason, out var expectedRowVersion, out var error))
            return Result.Failure(error);

        var result = await _userAdminRepo.ResetLoginLockoutAsync(userId, expectedRowVersion, ct);
        if (result.IsFailure)
            return result;

        await WriteAuditAsync(staffId, "IDENTITY_USER_LOCKOUT_RESET", "users", userId, "identity.users.lock", trimmedReason, ct);
        return Result.Success();
    }

    public async Task<Result> BanUserAsync(
        Guid staffId,
        Guid userId,
        string? rowVersion,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReasonAndToken(reason, rowVersion, out var trimmedReason, out var expectedRowVersion, out var error))
            return Result.Failure(error);

        var now = _timeProvider.GetUtcNow();
        var result = await _userAdminRepo.BanUserAsync(userId, expectedRowVersion, now, ct);
        if (result.IsFailure)
            return result;

        await NotifyUserSecurityRevokedAsync(userId, HamoolaAuthConstants.ErrorCodeAccountLocked, ct);
        await WriteAuditAsync(staffId, "IDENTITY_USER_BANNED", "users", userId, "identity.users.ban", trimmedReason, ct);
        return Result.Success();
    }

    public async Task<Result> UnbanUserAsync(
        Guid staffId,
        Guid userId,
        string? rowVersion,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReasonAndToken(reason, rowVersion, out var trimmedReason, out var expectedRowVersion, out var error))
            return Result.Failure(error);

        var result = await _userAdminRepo.UnbanUserAsync(userId, expectedRowVersion, ct);
        if (result.IsFailure)
            return result;

        _securityCache?.EvictUser(userId);
        await WriteAuditAsync(staffId, "IDENTITY_USER_UNBANNED", "users", userId, "SUPER_ADMIN", trimmedReason, ct);
        return Result.Success();
    }

    public async Task<Result> ChangePhoneAsync(
        Guid staffId,
        Guid userId,
        string? rowVersion,
        string? countryCode,
        string? phoneNumber,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReasonAndToken(reason, rowVersion, out var trimmedReason, out var expectedRowVersion, out var error))
            return Result.Failure(error);

        if (!_phoneValidator.TryNormalize(countryCode, phoneNumber, out var normalized))
            return Result.Failure(DomainError.Validation(IdentityErrors.RegistrationStartInvalidPhone));

        var now = _timeProvider.GetUtcNow();
        var result = await _userAdminRepo.ChangePhoneAsync(
            userId,
            expectedRowVersion,
            normalized.CountryCode,
            normalized.PhoneNumber,
            now,
            ct);

        if (result.IsFailure)
            return result;

        var revokedFamilies = await _refreshTokenRepo.RevokeAllForUserAsync(userId, "ADMIN_PHONE_CHANGED", now, ct);
        foreach (var familyId in revokedFamilies)
        {
            _securityCache?.EvictFamily(familyId);
        }
        await NotifyUserSecurityRevokedAsync(userId, HamoolaAuthConstants.ErrorCodeSessionRevoked, ct);
        var newPhone = $"{normalized.CountryCode}{normalized.PhoneNumber}";
        var auditReason = $"{trimmedReason} [phone: {result.Value} -> {newPhone}]";
        await WriteAuditAsync(staffId, "IDENTITY_USER_PHONE_CHANGED", "users", userId, "identity.users.change_phone", auditReason, ct);
        return Result.Success();
    }

    public async Task<Result> SuspendPortalAccountAsync(
        Guid staffId,
        Guid userId,
        Guid accountId,
        string? rowVersion,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReasonAndToken(reason, rowVersion, out var trimmedReason, out var expectedRowVersion, out var error))
            return Result.Failure(error);

        var result = await _userAdminRepo.SuspendPortalAccountAsync(userId, accountId, expectedRowVersion, _timeProvider.GetUtcNow(), ct);
        if (result.IsFailure)
            return result;

        await NotifyUserSecurityRevokedAsync(userId, HamoolaAuthConstants.ErrorCodePortalSuspended, ct);
        await WriteAuditAsync(staffId, "IDENTITY_ACCOUNT_SUSPENDED", "user_portal_accounts", accountId, "identity.accounts.suspend", trimmedReason, ct);
        return Result.Success();
    }

    public async Task<Result> UnsuspendPortalAccountAsync(
        Guid staffId,
        Guid userId,
        Guid accountId,
        string? rowVersion,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReasonAndToken(reason, rowVersion, out var trimmedReason, out var expectedRowVersion, out var error))
            return Result.Failure(error);

        var result = await _userAdminRepo.UnsuspendPortalAccountAsync(userId, accountId, expectedRowVersion, ct);
        if (result.IsFailure)
            return result;

        await WriteAuditAsync(staffId, "IDENTITY_ACCOUNT_UNSUSPENDED", "user_portal_accounts", accountId, "identity.accounts.suspend", trimmedReason, ct);
        return Result.Success();
    }

    public async Task<Result> RevokePortalAccountAsync(
        Guid staffId,
        Guid userId,
        Guid accountId,
        string? rowVersion,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReasonAndToken(reason, rowVersion, out var trimmedReason, out var expectedRowVersion, out var error))
            return Result.Failure(error);

        var result = await _userAdminRepo.RevokePortalAccountAsync(userId, accountId, expectedRowVersion, _timeProvider.GetUtcNow(), ct);
        if (result.IsFailure)
            return result;

        await NotifyUserSecurityRevokedAsync(userId, HamoolaAuthConstants.ErrorCodePortalSuspended, ct);
        await WriteAuditAsync(staffId, "IDENTITY_ACCOUNT_REVOKED", "user_portal_accounts", accountId, "identity.accounts.revoke", trimmedReason, ct);
        return Result.Success();
    }

    public async Task<Result> RestorePortalAccountAsync(
        Guid staffId,
        Guid userId,
        Guid accountId,
        string? rowVersion,
        string? reason,
        CancellationToken ct)
    {
        if (!TryValidateReasonAndToken(reason, rowVersion, out var trimmedReason, out var expectedRowVersion, out var error))
            return Result.Failure(error);

        var result = await _userAdminRepo.RestorePortalAccountAsync(userId, accountId, expectedRowVersion, ct);
        if (result.IsFailure)
            return result;

        await WriteAuditAsync(staffId, "IDENTITY_ACCOUNT_RESTORED", "user_portal_accounts", accountId, "SUPER_ADMIN", trimmedReason, ct);
        return Result.Success();
    }

    private static bool TryValidateReasonAndToken(
        string? reason,
        string? rowVersion,
        out string trimmedReason,
        out uint expectedRowVersion,
        out DomainError error)
    {
        trimmedReason = reason?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(trimmedReason))
        {
            expectedRowVersion = 0;
            error = DomainError.Validation(IdentityErrors.AdminUsersReasonRequired);
            return false;
        }

        if (!RowVersionToken.TryParse(rowVersion, out expectedRowVersion))
        {
            error = DomainError.Conflict("Common.Concurrency.InvalidToken");
            return false;
        }

        error = DomainError.None;
        return true;
    }

    private async Task NotifyUserSecurityRevokedAsync(
        Guid userId,
        string reasonCode,
        CancellationToken ct)
    {
        _securityCache?.EvictUser(userId);
        if (_realtimePublisher is not null)
        {
            await _realtimePublisher.SignalOutboxWakeupAsync("identity", ct);
        }
        if (_hubConnectionRegistry is not null)
        {
            await _hubConnectionRegistry.AbortUserConnectionsAsync(userId, reasonCode, ct);
        }
    }

    private Task WriteAuditAsync(
        Guid staffId,
        string actionCode,
        string table,
        Guid targetRecordId,
        string permissionUsed,
        string reason,
        CancellationToken ct)
        => _auditWriter.WriteAsync(
            new StaffAuditEntry(staffId, actionCode, "identity", table, targetRecordId, permissionUsed, reason),
            ct);

    private static (int Page, int PageSize) NormalizePaging(int page, int pageSize)
        => (page < 1 ? 1 : page, pageSize < 1 ? 20 : Math.Min(pageSize, 100));
}
