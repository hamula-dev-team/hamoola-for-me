using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain;

namespace Hamoola.Modules.Administration.Application.Features.Staff;

public sealed record UpdateAdminStaffAccessCommand(
    Guid StaffId,
    string DepartmentCode,
    IReadOnlyList<string> RoleCodes,
    IReadOnlyList<string>? DirectPermissionCodes,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason);

public sealed class UpdateAdminStaffAccessHandler(IAdminStaffWriteRepository writeRepository)
{
    public async Task<Result<AdminStaffDetailDto>> HandleAsync(
        UpdateAdminStaffAccessCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Forbidden(AdministrationErrors.StaffUpdateAccessForbidden));
        }

        var departmentCode = command.DepartmentCode?.Trim().ToUpperInvariant() ?? string.Empty;
        if (command.StaffId == Guid.Empty ||
            departmentCode.Length is < 3 or > 30 ||
            command.ExpectedUpdatedAt == default)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffUpdateAccessInvalidInput));
        }

        var auditReason = command.AuditReason?.Trim() ?? string.Empty;
        if (auditReason.Length < 3)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffUpdateAccessAuditReasonRequired));
        }

        var roles = (command.RoleCodes ?? [])
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => r.Trim().ToUpperInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        if (roles.Length == 0)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffUpdateAccessAtLeastOneRoleRequired));
        }

        var directPermissions = (command.DirectPermissionCodes ?? [])
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .Select(p => p.Trim().ToLowerInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        var request = new UpdateAdminStaffAccessPersistenceRequest(
            command.StaffId,
            departmentCode,
            roles,
            directPermissions,
            command.ExpectedUpdatedAt,
            command.ActorStaffId,
            auditReason);

        return await writeRepository.UpdateStaffAccessAsync(request, cancellationToken);
    }
}
