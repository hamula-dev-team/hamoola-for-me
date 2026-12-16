using System.Data;
using System.Data.Common;
using System.Text.Json;
using Dapper;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Staff;
using Hamoola.Modules.Administration.Domain;
using Hamoola.Modules.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence;

internal sealed class AdminStaffWriteRepository(
    AdministrationDbContext dbContext,
    IAdminStaffReadRepository readRepository) : IAdminStaffWriteRepository
{
    private static readonly AccessTargetErrorCodes CreateTargetErrors = new(
        AdministrationErrors.StaffCreateDepartmentNotFoundOrInactive,
        AdministrationErrors.StaffCreateInvalidOrInactiveRole,
        AdministrationErrors.StaffCreateInvalidOrInactivePermission,
        AdministrationErrors.StaffCreateDirectPermissionDepartmentMismatch);

    private static readonly AccessTargetErrorCodes UpdateAccessTargetErrors = new(
        AdministrationErrors.StaffUpdateAccessDepartmentNotFoundOrInactive,
        AdministrationErrors.StaffUpdateAccessInvalidOrInactiveRole,
        AdministrationErrors.StaffUpdateAccessInvalidOrInactivePermission,
        AdministrationErrors.StaffUpdateAccessDirectPermissionDepartmentMismatch);

    public Task<Result<AdminStaffDetailDto>> CreateStaffAsync(
        CreateAdminStaffPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var emailExists = await connection.ExecuteScalarAsync<bool>(new CommandDefinition(
                "SELECT EXISTS(SELECT 1 FROM administration.admin_staff WHERE email = @Email);",
                new { Email = request.NormalizedEmail },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (emailExists)
            {
                return Result.Failure<Guid>(Error.Conflict(AdministrationErrors.StaffCreateEmailAlreadyExists));
            }

            var targetError = await ValidateDepartmentRolesAndPermissionsAsync(
                connection,
                dbTx,
                request.DepartmentCode,
                request.RoleCodes,
                request.DirectPermissionCodes,
                CreateTargetErrors,
                cancellationToken);

            if (targetError is not null)
            {
                return Result.Failure<Guid>(targetError);
            }

            var dbNow = await GetDatabaseNowAsync(connection, dbTx, cancellationToken);
            var nextSeq = await connection.ExecuteScalarAsync<long>(new CommandDefinition(
                $"SELECT nextval('{AdministrationDbContext.Schema}.{AdministrationDbContext.EmployeeCodeSequenceName}');",
                transaction: dbTx,
                cancellationToken: cancellationToken));

            var staffId = Guid.CreateVersion7();
            var employeeCode = AdminStaff.FormatEmployeeCode(nextSeq);

            var staff = AdminStaff.Create(
                staffId,
                employeeCode,
                request.FullNameAr,
                request.FullNameEn,
                request.JobTitleAr,
                request.JobTitleEn,
                request.NormalizedEmail,
                request.DepartmentCode,
                request.PasswordHash,
                request.ActorStaffId,
                dbNow);

            dbContext.Set<AdminStaff>().Add(staff);
            await dbContext.SaveChangesAsync(cancellationToken);

            await InsertRolesAsync(connection, dbTx, staffId, request.RoleCodes, request.ActorStaffId, dbNow, cancellationToken);
            await InsertDirectPermissionsAsync(connection, dbTx, staffId, request.DirectPermissionCodes, request.ActorStaffId, dbNow, cancellationToken);

            var metadataJson = JsonSerializer.Serialize(new
            {
                employee_code = employeeCode,
                email = request.NormalizedEmail,
                department_code = request.DepartmentCode,
                role_codes = request.RoleCodes,
                direct_permission_codes = request.DirectPermissionCodes
            });

            await InsertAuditLogAsync(
                connection,
                dbTx,
                request.ActorStaffId,
                "STAFF_CREATED",
                staffId,
                request.AuditReason,
                metadataJson,
                cancellationToken);

            return Result.Success(staffId);
        }, cancellationToken);
    }

    public Task<Result<AdminStaffDetailDto>> UpdateStaffAccessAsync(
        UpdateAdminStaffAccessPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var staffRow = await connection.QuerySingleOrDefaultAsync<LockedStaffAccessRow>(new CommandDefinition(
                """
                SELECT id AS Id,
                       employee_code AS EmployeeCode,
                       department_code AS DepartmentCode,
                       employment_status AS EmploymentStatus,
                       is_system_protected AS IsSystemProtected,
                       updated_at AS UpdatedAt
                FROM administration.admin_staff
                WHERE id = @StaffId
                FOR UPDATE;
                """,
                new { request.StaffId },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (staffRow is null)
            {
                return Result.Failure<Guid>(Error.NotFound(AdministrationErrors.StaffUpdateAccessNotFound));
            }

            var currentUpdatedAt = new DateTimeOffset(DateTime.SpecifyKind(staffRow.UpdatedAt, DateTimeKind.Utc));
            if (Math.Abs((currentUpdatedAt - request.ExpectedUpdatedAt).TotalMilliseconds) >= 1)
            {
                return Result.Failure<Guid>(Error.Conflict(AdministrationErrors.StaffUpdateAccessConcurrencyConflict));
            }

            if (staffRow.EmploymentStatus is not ("ACTIVE" or "ON_LEAVE"))
            {
                return Result.Failure<Guid>(Error.Conflict(AdministrationErrors.StaffUpdateAccessInactiveStaff));
            }

            if (staffRow.IsSystemProtected)
            {
                if (!string.Equals(request.DepartmentCode, "EXECUTIVE", StringComparison.Ordinal))
                {
                    return Result.Failure<Guid>(Error.Forbidden(AdministrationErrors.StaffUpdateAccessProtectedDepartmentLocked));
                }

                if (!request.RoleCodes.Contains("SUPER_ADMIN", StringComparer.Ordinal))
                {
                    return Result.Failure<Guid>(Error.Forbidden(AdministrationErrors.StaffUpdateAccessProtectedSuperAdminRequired));
                }
            }

            var targetError = await ValidateDepartmentRolesAndPermissionsAsync(
                connection,
                dbTx,
                request.DepartmentCode,
                request.RoleCodes,
                request.DirectPermissionCodes,
                UpdateAccessTargetErrors,
                cancellationToken);

            if (targetError is not null)
            {
                return Result.Failure<Guid>(targetError);
            }

            var currentActiveRoles = (await connection.QueryAsync<string>(new CommandDefinition(
                """
                SELECT role_code
                FROM administration.admin_staff_roles
                WHERE staff_id = @StaffId
                  AND assignment_status = 'ACTIVE'
                FOR UPDATE;
                """,
                new { request.StaffId },
                transaction: dbTx,
                cancellationToken: cancellationToken))).ToHashSet(StringComparer.Ordinal);

            var rolesToAdd = request.RoleCodes.Where(r => !currentActiveRoles.Contains(r)).ToArray();
            var rolesToRevoke = currentActiveRoles.Where(r => !request.RoleCodes.Contains(r, StringComparer.Ordinal)).ToArray();

            if (rolesToRevoke.Contains("SUPER_ADMIN", StringComparer.Ordinal))
            {
                if (request.ActorStaffId == request.StaffId)
                {
                    return Result.Failure<Guid>(Error.Forbidden(AdministrationErrors.StaffUpdateAccessCannotSelfRevokeSuperAdmin));
                }

                var remainingActiveSuperAdmins = await connection.ExecuteScalarAsync<int>(new CommandDefinition(
                    """
                    SELECT COUNT(*)::int
                    FROM administration.admin_staff_roles r
                    JOIN administration.admin_staff s ON s.id = r.staff_id
                    WHERE r.role_code = 'SUPER_ADMIN'
                      AND r.assignment_status = 'ACTIVE'
                      AND s.employment_status = 'ACTIVE'
                      AND s.id <> @StaffId;
                    """,
                    new { request.StaffId },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));

                if (remainingActiveSuperAdmins == 0)
                {
                    return Result.Failure<Guid>(Error.Conflict(AdministrationErrors.StaffUpdateAccessCannotRevokeLastSuperAdmin));
                }
            }

            var currentDirectPermissionsBeforeTransfer = (await connection.QueryAsync<string>(new CommandDefinition(
                """
                SELECT permission_code
                FROM administration.admin_staff_permissions
                WHERE staff_id = @StaffId
                  AND assignment_status = 'ACTIVE'
                  AND grant_source = 'DIRECT'
                FOR UPDATE;
                """,
                new { request.StaffId },
                transaction: dbTx,
                cancellationToken: cancellationToken))).ToHashSet(StringComparer.Ordinal);

            if (request.ActorStaffId == request.StaffId &&
                (rolesToAdd.Length > 0 || request.DirectPermissionCodes.Any(p => !currentDirectPermissionsBeforeTransfer.Contains(p))))
            {
                return Result.Failure<Guid>(Error.Forbidden(AdministrationErrors.StaffUpdateAccessCannotSelfGrantAccess));
            }

            var dbNow = await GetDatabaseNowAsync(connection, dbTx, cancellationToken);
            var departmentTransferred = !string.Equals(staffRow.DepartmentCode, request.DepartmentCode, StringComparison.Ordinal);

            // Always update admin_staff so BEFORE UPDATE trigger advances updated_at for the access aggregate,
            // and AFTER UPDATE trigger automatically revokes old-department DIRECT/DEPENDENCY grants when department changes.
            await connection.ExecuteAsync(new CommandDefinition(
                """
                UPDATE administration.admin_staff
                SET department_code = @DepartmentCode
                WHERE id = @StaffId;
                """,
                new { request.StaffId, request.DepartmentCode },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            var remainingDirectPermissions = departmentTransferred
                ? (await connection.QueryAsync<string>(new CommandDefinition(
                    """
                    SELECT permission_code
                    FROM administration.admin_staff_permissions
                    WHERE staff_id = @StaffId
                      AND assignment_status = 'ACTIVE'
                      AND grant_source = 'DIRECT';
                    """,
                    new { request.StaffId },
                    transaction: dbTx,
                    cancellationToken: cancellationToken))).ToHashSet(StringComparer.Ordinal)
                : currentDirectPermissionsBeforeTransfer;

            var directPermsToRevoke = remainingDirectPermissions
                .Where(p => !request.DirectPermissionCodes.Contains(p, StringComparer.Ordinal))
                .ToArray();
            var directPermsToAdd = request.DirectPermissionCodes
                .Where(p => !remainingDirectPermissions.Contains(p))
                .ToArray();

            if (rolesToRevoke.Length > 0)
            {
                await connection.ExecuteAsync(new CommandDefinition(
                    """
                    UPDATE administration.admin_staff_roles
                    SET assignment_status = 'REVOKED',
                        revoked_by_staff_id = @ActorStaffId,
                        revoked_at = GREATEST(@Now, assigned_at),
                        revoke_reason = @Reason
                    WHERE staff_id = @StaffId
                      AND assignment_status = 'ACTIVE'
                      AND role_code = ANY(@RoleCodes);
                    """,
                    new
                    {
                        request.StaffId,
                        request.ActorStaffId,
                        Now = dbNow,
                        Reason = request.AuditReason,
                        RoleCodes = rolesToRevoke
                    },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));
            }

            await InsertRolesAsync(connection, dbTx, request.StaffId, rolesToAdd, request.ActorStaffId, dbNow, cancellationToken);

            if (directPermsToRevoke.Length > 0)
            {
                await connection.ExecuteAsync(new CommandDefinition(
                    """
                    UPDATE administration.admin_staff_permissions
                    SET assignment_status = 'REVOKED',
                        revoked_by_staff_id = @ActorStaffId,
                        revoked_at = GREATEST(@Now, granted_at),
                        revoke_reason = @Reason
                    WHERE staff_id = @StaffId
                      AND assignment_status = 'ACTIVE'
                      AND grant_source = 'DIRECT'
                      AND permission_code = ANY(@PermissionCodes);
                    """,
                    new
                    {
                        request.StaffId,
                        request.ActorStaffId,
                        Now = dbNow,
                        Reason = request.AuditReason,
                        PermissionCodes = directPermsToRevoke
                    },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));
            }

            await InsertDirectPermissionsAsync(connection, dbTx, request.StaffId, directPermsToAdd, request.ActorStaffId, dbNow, cancellationToken);

            var metadataJson = JsonSerializer.Serialize(new
            {
                employee_code = staffRow.EmployeeCode,
                previous_department_code = staffRow.DepartmentCode,
                new_department_code = request.DepartmentCode,
                department_transferred = departmentTransferred,
                added_roles = rolesToAdd,
                revoked_roles = rolesToRevoke,
                added_direct_permissions = directPermsToAdd,
                revoked_direct_permissions = directPermsToRevoke
            });

            await InsertAuditLogAsync(
                connection,
                dbTx,
                request.ActorStaffId,
                "STAFF_ACCESS_UPDATED",
                request.StaffId,
                request.AuditReason,
                metadataJson,
                cancellationToken);

            return Result.Success(request.StaffId);
        }, cancellationToken);
    }

    private async Task<Result<AdminStaffDetailDto>> ExecuteInTransactionAsync(
        Func<DbConnection, DbTransaction, Task<Result<Guid>>> action,
        CancellationToken cancellationToken)
    {
        var ownsTx = dbContext.Database.CurrentTransaction is null;
        var tx = ownsTx
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : dbContext.Database.CurrentTransaction!;

        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var outcome = await action(connection, tx.GetDbTransaction());
            if (outcome.IsFailure)
            {
                if (ownsTx)
                {
                    await tx.RollbackAsync(cancellationToken);
                }

                return Result.Failure<AdminStaffDetailDto>(outcome.Error);
            }

            if (ownsTx)
            {
                await tx.CommitAsync(cancellationToken);
            }

            var detail = await readRepository.GetStaffDetailByIdAsync(outcome.Value, cancellationToken);
            return detail is null
                ? Result.Failure<AdminStaffDetailDto>(Error.NotFound(AdministrationErrors.StaffGetByIdNotFound))
                : Result.Success(detail);
        }
        catch
        {
            if (ownsTx)
            {
                await tx.RollbackAsync(cancellationToken);
            }

            throw;
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    private static async Task<Error?> ValidateDepartmentRolesAndPermissionsAsync(
        DbConnection connection,
        DbTransaction dbTx,
        string departmentCode,
        IReadOnlyList<string> roleCodes,
        IReadOnlyList<string> directPermissionCodes,
        AccessTargetErrorCodes errorCodes,
        CancellationToken cancellationToken)
    {
        var deptIsActive = await connection.ExecuteScalarAsync<bool?>(new CommandDefinition(
            "SELECT is_active FROM administration.admin_departments WHERE code = @Code;",
            new { Code = departmentCode },
            transaction: dbTx,
            cancellationToken: cancellationToken));

        if (deptIsActive is not true)
        {
            return Error.Validation(errorCodes.DepartmentNotFoundOrInactive);
        }

        var activeRoleCodes = (await connection.QueryAsync<string>(new CommandDefinition(
            "SELECT code FROM administration.admin_roles WHERE code = ANY(@Codes) AND is_active = TRUE;",
            new { Codes = roleCodes.ToArray() },
            transaction: dbTx,
            cancellationToken: cancellationToken))).ToHashSet(StringComparer.Ordinal);

        if (roleCodes.Any(code => !activeRoleCodes.Contains(code)))
        {
            return Error.Validation(errorCodes.InvalidOrInactiveRole);
        }

        if (directPermissionCodes.Count > 0)
        {
            var foundPermissions = (await connection.QueryAsync<PermissionDepartmentRow>(new CommandDefinition(
                "SELECT code AS Code, department_code AS DepartmentCode FROM administration.admin_permissions WHERE code = ANY(@Codes) AND is_active = TRUE;",
                new { Codes = directPermissionCodes.ToArray() },
                transaction: dbTx,
                cancellationToken: cancellationToken))).ToDictionary(p => p.Code, p => p.DepartmentCode, StringComparer.Ordinal);

            foreach (var permCode in directPermissionCodes)
            {
                if (!foundPermissions.TryGetValue(permCode, out var permDept))
                {
                    return Error.Validation(errorCodes.InvalidOrInactivePermission);
                }

                if (!string.Equals(permDept, departmentCode, StringComparison.Ordinal))
                {
                    return Error.Validation(errorCodes.DirectPermissionDepartmentMismatch);
                }
            }
        }

        return null;
    }

    private static async Task<DateTimeOffset> GetDatabaseNowAsync(
        DbConnection connection,
        DbTransaction dbTx,
        CancellationToken cancellationToken)
    {
        var dbNowRaw = await connection.ExecuteScalarAsync<DateTime>(new CommandDefinition(
            "SELECT now();",
            transaction: dbTx,
            cancellationToken: cancellationToken));
        return new DateTimeOffset(DateTime.SpecifyKind(dbNowRaw, DateTimeKind.Utc));
    }

    private static async Task InsertRolesAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid staffId,
        IReadOnlyList<string> roleCodes,
        Guid actorStaffId,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        if (roleCodes.Count == 0)
        {
            return;
        }

        const string insertRoleSql = """
            INSERT INTO administration.admin_staff_roles (
                staff_id, role_code, assignment_status, assigned_by_staff_id, assigned_at
            ) VALUES (
                @StaffId, @RoleCode, 'ACTIVE', @ActorStaffId, @Now
            );
            """;

        foreach (var roleCode in roleCodes)
        {
            await connection.ExecuteAsync(new CommandDefinition(
                insertRoleSql,
                new { StaffId = staffId, RoleCode = roleCode, ActorStaffId = actorStaffId, Now = now },
                transaction: dbTx,
                cancellationToken: cancellationToken));
        }
    }

    private static async Task InsertDirectPermissionsAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid staffId,
        IReadOnlyList<string> permissionCodes,
        Guid actorStaffId,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        if (permissionCodes.Count == 0)
        {
            return;
        }

        const string insertPermSql = """
            INSERT INTO administration.admin_staff_permissions (
                staff_id, permission_code, grant_source, source_permission_code,
                assignment_status, granted_by_staff_id, granted_at
            ) VALUES (
                @StaffId, @PermissionCode, 'DIRECT', NULL,
                'ACTIVE', @ActorStaffId, @Now
            );
            """;

        foreach (var permCode in permissionCodes)
        {
            await connection.ExecuteAsync(new CommandDefinition(
                insertPermSql,
                new { StaffId = staffId, PermissionCode = permCode, ActorStaffId = actorStaffId, Now = now },
                transaction: dbTx,
                cancellationToken: cancellationToken));
        }
    }

    private static async Task InsertAuditLogAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid actorStaffId,
        string actionCode,
        Guid targetId,
        string auditReason,
        string metadataJson,
        CancellationToken cancellationToken)
    {
        await connection.ExecuteAsync(new CommandDefinition(
            """
            INSERT INTO administration.admin_audit_logs (
                actor_staff_id, permission_used, action_code,
                target_schema, target_table, target_id,
                reason, metadata
            ) VALUES (
                @ActorStaffId, 'administration.staff.manage', @ActionCode,
                'administration', 'admin_staff', @TargetId,
                @Reason, CAST(@Metadata AS jsonb)
            );
            """,
            new
            {
                ActorStaffId = actorStaffId,
                ActionCode = actionCode,
                TargetId = targetId,
                Reason = auditReason,
                Metadata = metadataJson
            },
            transaction: dbTx,
            cancellationToken: cancellationToken));
    }

    private sealed record AccessTargetErrorCodes(
        string DepartmentNotFoundOrInactive,
        string InvalidOrInactiveRole,
        string InvalidOrInactivePermission,
        string DirectPermissionDepartmentMismatch);

    private sealed record PermissionDepartmentRow(string Code, string DepartmentCode);

    private sealed record LockedStaffAccessRow(
        Guid Id,
        string EmployeeCode,
        string DepartmentCode,
        string EmploymentStatus,
        bool IsSystemProtected,
        DateTime UpdatedAt);
}
