using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain;
using Hamoola.Modules.Administration.Domain.Enums;

namespace Hamoola.Modules.Administration.Application.Features.Staff;

public sealed record ChangeAdminStaffStatusCommand(
    Guid StaffId,
    string EmploymentStatus,
    string? StatusReason,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason);

public sealed record ResetAdminStaffPasswordCommand(
    Guid StaffId,
    string NewPassword,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason);

public sealed record UnlockAdminStaffCommand(
    Guid StaffId,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason);

public sealed class ChangeAdminStaffStatusHandler(IAdminStaffWriteRepository writeRepository)
{
    public async Task<Result<AdminStaffDetailDto>> HandleAsync(
        ChangeAdminStaffStatusCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Forbidden(AdministrationErrors.StaffChangeStatusForbidden));
        }

        if (command.StaffId == Guid.Empty ||
            command.ExpectedUpdatedAt == default ||
            !AdminEnumCodec.TryParseEmploymentStatus(command.EmploymentStatus, out var targetStatus))
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffChangeStatusInvalidInput));
        }

        var auditReason = command.AuditReason?.Trim() ?? string.Empty;
        if (auditReason.Length < 3)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffChangeStatusAuditReasonRequired));
        }

        var normalizedReason = string.IsNullOrWhiteSpace(command.StatusReason)
            ? null
            : command.StatusReason.Trim();

        if (targetStatus is AdminEmploymentStatus.Suspended or AdminEmploymentStatus.Terminated &&
            string.IsNullOrWhiteSpace(normalizedReason))
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffChangeStatusStatusReasonRequired));
        }

        if (targetStatus == AdminEmploymentStatus.Active)
        {
            normalizedReason = null;
        }

        return await writeRepository.ChangeStaffStatusAsync(
            new ChangeAdminStaffStatusPersistenceRequest(
                command.StaffId,
                AdminEnumCodec.ToDatabaseValue(targetStatus),
                normalizedReason,
                command.ExpectedUpdatedAt,
                command.ActorStaffId,
                auditReason),
            cancellationToken);
    }
}

public sealed class ResetAdminStaffPasswordHandler(
    IAdminStaffWriteRepository writeRepository,
    IAdminAuthPolicyProvider authPolicyProvider,
    IAdminPasswordHasher passwordHasher)
{
    public async Task<Result<AdminStaffDetailDto>> HandleAsync(
        ResetAdminStaffPasswordCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Forbidden(AdministrationErrors.StaffResetPasswordForbidden));
        }

        if (command.StaffId == Guid.Empty || command.ExpectedUpdatedAt == default)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffResetPasswordInvalidInput));
        }

        var auditReason = command.AuditReason?.Trim() ?? string.Empty;
        if (auditReason.Length < 3)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffResetPasswordAuditReasonRequired));
        }

        var policy = await authPolicyProvider.GetPolicyAsync(cancellationToken);
        var password = command.NewPassword ?? string.Empty;
        if (password.Length < policy.PasswordMinLength)
        {
            return Result.Failure<AdminStaffDetailDto>(
                Error.Validation(
                    AdministrationErrors.StaffResetPasswordWeakPassword,
                    new Dictionary<string, object?> { ["minLength"] = policy.PasswordMinLength }));
        }

        var hash = passwordHasher.Hash(password);

        return await writeRepository.ResetStaffPasswordAsync(
            new ResetAdminStaffPasswordPersistenceRequest(
                command.StaffId,
                hash,
                command.ExpectedUpdatedAt,
                command.ActorStaffId,
                auditReason),
            cancellationToken);
    }
}

public sealed class UnlockAdminStaffHandler(IAdminStaffWriteRepository writeRepository)
{
    public async Task<Result<AdminStaffDetailDto>> HandleAsync(
        UnlockAdminStaffCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Forbidden(AdministrationErrors.StaffUnlockForbidden));
        }

        if (command.StaffId == Guid.Empty || command.ExpectedUpdatedAt == default)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffUnlockInvalidInput));
        }

        var auditReason = command.AuditReason?.Trim() ?? string.Empty;
        if (auditReason.Length < 3)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffUnlockAuditReasonRequired));
        }

        return await writeRepository.UnlockStaffAsync(
            new UnlockAdminStaffPersistenceRequest(
                command.StaffId,
                command.ExpectedUpdatedAt,
                command.ActorStaffId,
                auditReason),
            cancellationToken);
    }
}
