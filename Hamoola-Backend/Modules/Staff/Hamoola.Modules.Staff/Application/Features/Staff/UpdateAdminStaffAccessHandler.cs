using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;

namespace Hamoola.Modules.Staff.Application.Features.Staff;

public sealed record UpdateAdminStaffAccessCommand(
    Guid StaffId,
    string DepartmentCode,
    IReadOnlyList<string>? RoleCodes,
    IReadOnlyList<string>? DirectPermissionCodes,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string? AuditReason = null,
    string? RowVersion = null,
    IReadOnlyList<string>? DeniedPermissionCodes = null);

public sealed class UpdateAdminStaffAccessHandler(
    IAdminStaffWriteRepository writeRepository,
    IEnumerable<IVerificationAssignmentCoordinator>? verificationCoordinators = null,
    IRealtimeTokenSecurityCache? securityCache = null,
    IRealtimeEventPublisher? realtimePublisher = null,
    IRealtimeHubConnectionRegistry? hubConnectionRegistry = null)
{
    public async Task<Result<AdminStaffDetailDto>> HandleAsync(
        UpdateAdminStaffAccessCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessForbidden));
        }

        var departmentCode = command.DepartmentCode?.Trim().ToUpperInvariant() ?? string.Empty;
        if (command.StaffId == Guid.Empty ||
            departmentCode.Length is < 3 or > 30 ||
            command.ExpectedUpdatedAt == default)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Validation(StaffErrors.StaffUpdateAccessInvalidInput));
        }

        var auditReason = string.IsNullOrWhiteSpace(command.AuditReason)
            ? null
            : command.AuditReason.Trim();

        var requestedRoles = command.RoleCodes?
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => r.Trim().ToUpperInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        var directPermissions = (command.DirectPermissionCodes ?? [])
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .Select(p => p.Trim().ToLowerInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        var deniedPermissions = (command.DeniedPermissionCodes ?? [])
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .Select(p => p.Trim().ToLowerInvariant())
            .Where(p => !directPermissions.Contains(p, StringComparer.Ordinal))
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        var request = new UpdateAdminStaffAccessPersistenceRequest(
            command.StaffId,
            departmentCode,
            requestedRoles,
            directPermissions,
            command.ExpectedUpdatedAt,
            command.ActorStaffId,
            auditReason,
            command.RowVersion,
            deniedPermissions);

        var result = await writeRepository.UpdateStaffAccessAsync(request, cancellationToken);

        if (result.IsSuccess)
        {
            if (verificationCoordinators is not null &&
                !result.Value.EffectivePermissions.Any(p =>
                    string.Equals(p.PermissionCode, "verification.manage", StringComparison.OrdinalIgnoreCase)))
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
            if (hubConnectionRegistry is not null && result.Value.EffectivePermissions.Count == 0)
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
