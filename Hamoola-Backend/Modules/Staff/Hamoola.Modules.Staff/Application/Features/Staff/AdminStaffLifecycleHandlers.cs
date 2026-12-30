using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;
using Hamoola.Modules.Staff.Domain.Enums;

namespace Hamoola.Modules.Staff.Application.Features.Staff;

public sealed record ChangeAdminStaffStatusCommand(
    Guid StaffId,
    string EmploymentStatus,
    string? StatusReason,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason,
    string? RowVersion = null);

public sealed record ResetAdminStaffPasswordCommand(
    Guid StaffId,
    string NewPassword,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason,
    string? RowVersion = null);

public sealed record UnlockAdminStaffCommand(
    Guid StaffId,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason,
    string? RowVersion = null);

public sealed class ChangeAdminStaffStatusHandler(
    IAdminStaffWriteRepository writeRepository,
    IEnumerable<IVerificationAssignmentCoordinator>? verificationCoordinators = null,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeEventPublisher? realtimePublisher = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
{
    public async Task<Result<AdminStaffDetailDto>> HandleAsync(
        ChangeAdminStaffStatusCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Forbidden(StaffErrors.StaffChangeStatusForbidden));
        }

        if (command.StaffId == Guid.Empty ||
            command.ExpectedUpdatedAt == default ||
            !AdminEnumCodec.TryParseEmploymentStatus(command.EmploymentStatus, out var targetStatus))
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Validation(StaffErrors.StaffChangeStatusInvalidInput));
        }

        var auditReason = command.AuditReason?.Trim() ?? string.Empty;
        if (auditReason.Length < 3)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Validation(StaffErrors.StaffChangeStatusAuditReasonRequired));
        }

        var normalizedReason = string.IsNullOrWhiteSpace(command.StatusReason)
            ? null
            : command.StatusReason.Trim();

        if (targetStatus is AdminEmploymentStatus.Suspended or AdminEmploymentStatus.Terminated &&
            string.IsNullOrWhiteSpace(normalizedReason))
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Validation(StaffErrors.StaffChangeStatusStatusReasonRequired));
        }

        if (targetStatus == AdminEmploymentStatus.Active)
        {
            normalizedReason = null;
        }

        var result = await writeRepository.ChangeStaffStatusAsync(
            new ChangeAdminStaffStatusPersistenceRequest(
                command.StaffId,
                AdminEnumCodec.ToDatabaseValue(targetStatus),
                normalizedReason,
                command.ExpectedUpdatedAt,
                command.ActorStaffId,
                auditReason,
                command.RowVersion),
            cancellationToken);

        if (result.IsSuccess)
        {
            if (targetStatus != AdminEmploymentStatus.Active && verificationCoordinators is not null)
            {
                foreach (var coordinator in verificationCoordinators)
                {
                    await coordinator.ReleaseAssignmentsForStaffAsync(command.StaffId, cancellationToken);
                }
            }

            securityCache?.EvictStaff(command.StaffId);
            if (realtimePublisher is not null)
            {
                await realtimePublisher.SignalOutboxWakeupAsync("staff", cancellationToken);
            }
            if (targetStatus != AdminEmploymentStatus.Active && hubConnectionRegistry is not null)
            {
                await hubConnectionRegistry.AbortStaffConnectionsAsync(
                    command.StaffId,
                    HamoolaAuthConstants.ErrorCodeAccountLocked,
                    cancellationToken);
            }
        }

        return result;
    }
}

public sealed class ResetAdminStaffPasswordHandler(
    IAdminStaffWriteRepository writeRepository,
    IAdminAuthPolicyProvider authPolicyProvider,
    IAdminPasswordHasher passwordHasher,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeEventPublisher? realtimePublisher = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
{
    public async Task<Result<AdminStaffDetailDto>> HandleAsync(
        ResetAdminStaffPasswordCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Forbidden(StaffErrors.StaffResetPasswordForbidden));
        }

        if (command.StaffId == Guid.Empty || command.ExpectedUpdatedAt == default)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Validation(StaffErrors.StaffResetPasswordInvalidInput));
        }

        var auditReason = command.AuditReason?.Trim() ?? string.Empty;
        if (auditReason.Length < 3)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Validation(StaffErrors.StaffResetPasswordAuditReasonRequired));
        }

        var policy = await authPolicyProvider.GetPolicyAsync(cancellationToken);
        var password = command.NewPassword ?? string.Empty;
        if (password.Length < policy.PasswordMinLength)
        {
            return Result.Failure<AdminStaffDetailDto>(
                DomainError.Validation(StaffErrors.StaffResetPasswordWeakPassword, policy.PasswordMinLength));
        }

        var hash = passwordHasher.Hash(password);

        var result = await writeRepository.ResetStaffPasswordAsync(
            new ResetAdminStaffPasswordPersistenceRequest(
                command.StaffId,
                hash,
                command.ExpectedUpdatedAt,
                command.ActorStaffId,
                auditReason,
                command.RowVersion),
            cancellationToken);

        if (result.IsSuccess)
        {
            securityCache?.EvictStaff(command.StaffId);
            if (realtimePublisher is not null)
            {
                await realtimePublisher.SignalOutboxWakeupAsync("staff", cancellationToken);
            }
            if (hubConnectionRegistry is not null)
            {
                await hubConnectionRegistry.AbortStaffConnectionsAsync(
                    command.StaffId,
                    HamoolaAuthConstants.ErrorCodeSessionRevoked,
                    cancellationToken);
            }
        }

        return result;
    }
}

public sealed class UnlockAdminStaffHandler(
    IAdminStaffWriteRepository writeRepository,
    IRealtimeTokenSecurityCache? securityCache = null)
{
    public async Task<Result<AdminStaffDetailDto>> HandleAsync(
        UnlockAdminStaffCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Forbidden(StaffErrors.StaffUnlockForbidden));
        }

        if (command.StaffId == Guid.Empty || command.ExpectedUpdatedAt == default)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Validation(StaffErrors.StaffUnlockInvalidInput));
        }

        var auditReason = command.AuditReason?.Trim() ?? string.Empty;
        if (auditReason.Length < 3)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Validation(StaffErrors.StaffUnlockAuditReasonRequired));
        }

        var result = await writeRepository.UnlockStaffAsync(
            new UnlockAdminStaffPersistenceRequest(
                command.StaffId,
                command.ExpectedUpdatedAt,
                command.ActorStaffId,
                auditReason,
                command.RowVersion),
            cancellationToken);

        if (result.IsSuccess)
        {
            securityCache?.EvictStaff(command.StaffId);
        }

        return result;
    }
}
