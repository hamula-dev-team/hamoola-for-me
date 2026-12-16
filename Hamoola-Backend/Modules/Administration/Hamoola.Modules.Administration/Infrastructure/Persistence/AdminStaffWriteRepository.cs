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

            var resolvedRolesOutcome = await ResolveDepartmentAndValidatePermissionsAsync(
                connection,
                dbTx,
                request.DepartmentCode,
                isSystemProtected: false,
                requestedRoleCodes: null,
                request.DirectPermissionCodes,
                CreateTargetErrors,
                cancellationToken);

            if (resolvedRolesOutcome.IsFailure)
            {
                return Result.Failure<Guid>(resolvedRolesOutcome.Error);
            }

            var resolvedRoles = resolvedRolesOutcome.Value;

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
            dbContext.Entry(staff).State = EntityState.Detached;

            await InsertRolesAsync(connection, dbTx, staffId, resolvedRoles, request.ActorStaffId, dbNow, cancellationToken);
            await InsertDirectPermissionsAsync(connection, dbTx, staffId, request.DirectPermissionCodes, request.ActorStaffId, dbNow, cancellationToken);

            var metadataJson = JsonSerializer.Serialize(new
            {
                employee_code = employeeCode,
                email = request.NormalizedEmail,
                department_code = request.DepartmentCode,
                role_codes = resolvedRoles,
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
            var lockOutcome = await LockStaffForUpdateAsync(
                connection,
                dbTx,
                request.StaffId,
                request.ExpectedUpdatedAt,
                AdministrationErrors.StaffUpdateAccessNotFound,
                AdministrationErrors.StaffUpdateAccessConcurrencyConflict,
                cancellationToken);

            if (lockOutcome.IsFailure)
            {
                return Result.Failure<Guid>(lockOutcome.Error);
            }

            var staffRow = lockOutcome.Value;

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

                if (request.RequestedRoleCodes is { Count: > 0 } &&
                    !request.RequestedRoleCodes.Contains("SUPER_ADMIN", StringComparer.Ordinal))
                {
                    return Result.Failure<Guid>(Error.Forbidden(AdministrationErrors.StaffUpdateAccessProtectedSuperAdminRequired));
                }
            }

            var resolvedRolesOutcome = await ResolveDepartmentAndValidatePermissionsAsync(
                connection,
                dbTx,
                request.DepartmentCode,
                staffRow.IsSystemProtected,
                request.RequestedRoleCodes,
                request.DirectPermissionCodes,
                UpdateAccessTargetErrors,
                cancellationToken);

            if (resolvedRolesOutcome.IsFailure)
            {
                return Result.Failure<Guid>(resolvedRolesOutcome.Error);
            }

            var resolvedRoles = resolvedRolesOutcome.Value;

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

            var rolesToAdd = resolvedRoles.Where(r => !currentActiveRoles.Contains(r)).ToArray();
            var rolesToRevoke = currentActiveRoles.Where(r => !resolvedRoles.Contains(r, StringComparer.Ordinal)).ToArray();

            if (rolesToRevoke.Contains("SUPER_ADMIN", StringComparer.Ordinal))
            {
                if (request.ActorStaffId == request.StaffId)
                {
                    return Result.Failure<Guid>(Error.Forbidden(AdministrationErrors.StaffUpdateAccessCannotSelfRevokeSuperAdmin));
                }

                var remainingActiveSuperAdmins = await CountOtherActiveSuperAdminsAsync(
                    connection,
                    dbTx,
                    request.StaffId,
                    cancellationToken);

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

    public Task<Result<AdminStaffDetailDto>> ChangeStaffStatusAsync(
        ChangeAdminStaffStatusPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var lockOutcome = await LockStaffForUpdateAsync(
                connection,
                dbTx,
                request.StaffId,
                request.ExpectedUpdatedAt,
                AdministrationErrors.StaffChangeStatusNotFound,
                AdministrationErrors.StaffChangeStatusConcurrencyConflict,
                cancellationToken);

            if (lockOutcome.IsFailure)
            {
                return Result.Failure<Guid>(lockOutcome.Error);
            }

            var staffRow = lockOutcome.Value;

            if (string.Equals(staffRow.EmploymentStatus, request.TargetStatus, StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(Error.Conflict(AdministrationErrors.StaffChangeStatusStatusUnchanged));
            }

            if (string.Equals(staffRow.EmploymentStatus, "TERMINATED", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(Error.Conflict(AdministrationErrors.StaffChangeStatusAlreadyTerminated));
            }

            if (staffRow.IsSystemProtected && !string.Equals(request.TargetStatus, "ACTIVE", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(Error.Forbidden(AdministrationErrors.StaffChangeStatusProtectedAccountLocked));
            }

            if (!string.Equals(request.TargetStatus, "ACTIVE", StringComparison.Ordinal))
            {
                if (request.ActorStaffId == request.StaffId)
                {
                    return Result.Failure<Guid>(Error.Forbidden(AdministrationErrors.StaffChangeStatusCannotSelfDeactivate));
                }

                if (string.Equals(staffRow.EmploymentStatus, "ACTIVE", StringComparison.Ordinal) &&
                    await HasActiveSuperAdminRoleAsync(connection, dbTx, request.StaffId, cancellationToken) &&
                    await CountOtherActiveSuperAdminsAsync(connection, dbTx, request.StaffId, cancellationToken) == 0)
                {
                    return Result.Failure<Guid>(Error.Conflict(AdministrationErrors.StaffChangeStatusCannotDeactivateLastSuperAdmin));
                }
            }

            var dbNow = await GetDatabaseNowAsync(connection, dbTx, cancellationToken);
            var isTerminating = string.Equals(request.TargetStatus, "TERMINATED", StringComparison.Ordinal);
            var createdAt = new DateTimeOffset(DateTime.SpecifyKind(staffRow.CreatedAt, DateTimeKind.Utc));
            var terminatedAt = isTerminating ? (dbNow < createdAt ? createdAt : dbNow) : (DateTimeOffset?)null;

            await connection.ExecuteAsync(new CommandDefinition(
                """
                UPDATE administration.admin_staff
                SET employment_status = @TargetStatus,
                    status_reason = @StatusReason,
                    terminated_by_staff_id = @TerminatedByStaffId,
                    terminated_at = @TerminatedAt
                WHERE id = @StaffId;
                """,
                new
                {
                    request.StaffId,
                    request.TargetStatus,
                    StatusReason = request.NormalizedStatusReason,
                    TerminatedByStaffId = isTerminating ? request.ActorStaffId : (Guid?)null,
                    TerminatedAt = terminatedAt
                },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            var metadataJson = JsonSerializer.Serialize(new
            {
                employee_code = staffRow.EmployeeCode,
                previous_status = staffRow.EmploymentStatus,
                new_status = request.TargetStatus,
                status_reason = request.NormalizedStatusReason
            });

            await InsertAuditLogAsync(
                connection,
                dbTx,
                request.ActorStaffId,
                "STAFF_STATUS_UPDATED",
                request.StaffId,
                request.AuditReason,
                metadataJson,
                cancellationToken);

            return Result.Success(request.StaffId);
        }, cancellationToken);
    }

    public Task<Result<AdminStaffDetailDto>> ResetStaffPasswordAsync(
        ResetAdminStaffPasswordPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var lockOutcome = await LockStaffForUpdateAsync(
                connection,
                dbTx,
                request.StaffId,
                request.ExpectedUpdatedAt,
                AdministrationErrors.StaffResetPasswordNotFound,
                AdministrationErrors.StaffResetPasswordConcurrencyConflict,
                cancellationToken);

            if (lockOutcome.IsFailure)
            {
                return Result.Failure<Guid>(lockOutcome.Error);
            }

            var staffRow = lockOutcome.Value;

            if (staffRow.IsSystemProtected && request.ActorStaffId != request.StaffId)
            {
                return Result.Failure<Guid>(Error.Forbidden(AdministrationErrors.StaffResetPasswordProtectedAccountSelfOnly));
            }

            if (string.Equals(staffRow.EmploymentStatus, "TERMINATED", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(Error.Conflict(AdministrationErrors.StaffResetPasswordTerminatedStaff));
            }

            var dbNow = await GetDatabaseNowAsync(connection, dbTx, cancellationToken);
            var createdAt = new DateTimeOffset(DateTime.SpecifyKind(staffRow.CreatedAt, DateTimeKind.Utc));
            var passwordUpdatedAt = dbNow < createdAt ? createdAt : dbNow;

            // Automatically clear failed login lock state so staff can authenticate immediately with the new password.
            await connection.ExecuteAsync(new CommandDefinition(
                """
                UPDATE administration.admin_staff
                SET password_hash = @PasswordHash,
                    password_updated_at = @PasswordUpdatedAt,
                    password_updated_by_staff_id = @ActorStaffId,
                    failed_login_attempts = 0,
                    locked_until = NULL
                WHERE id = @StaffId;
                """,
                new
                {
                    request.StaffId,
                    PasswordHash = request.NewPasswordHash,
                    PasswordUpdatedAt = passwordUpdatedAt,
                    request.ActorStaffId
                },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            var metadataJson = JsonSerializer.Serialize(new
            {
                employee_code = staffRow.EmployeeCode,
                cleared_lock = staffRow.FailedLoginAttempts > 0 || staffRow.LockedUntil.HasValue,
                self_reset = request.ActorStaffId == request.StaffId
            });

            await InsertAuditLogAsync(
                connection,
                dbTx,
                request.ActorStaffId,
                "STAFF_PASSWORD_RESET",
                request.StaffId,
                request.AuditReason,
                metadataJson,
                cancellationToken);

            return Result.Success(request.StaffId);
        }, cancellationToken);
    }

    public Task<Result<AdminStaffDetailDto>> UnlockStaffAsync(
        UnlockAdminStaffPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var lockOutcome = await LockStaffForUpdateAsync(
                connection,
                dbTx,
                request.StaffId,
                request.ExpectedUpdatedAt,
                AdministrationErrors.StaffUnlockNotFound,
                AdministrationErrors.StaffUnlockConcurrencyConflict,
                cancellationToken);

            if (lockOutcome.IsFailure)
            {
                return Result.Failure<Guid>(lockOutcome.Error);
            }

            var staffRow = lockOutcome.Value;

            if (string.Equals(staffRow.EmploymentStatus, "TERMINATED", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(Error.Conflict(AdministrationErrors.StaffUnlockTerminatedStaff));
            }

            var dbNow = await GetDatabaseNowAsync(connection, dbTx, cancellationToken);
            var hasActiveLock = staffRow.LockedUntil.HasValue &&
                new DateTimeOffset(DateTime.SpecifyKind(staffRow.LockedUntil.Value, DateTimeKind.Utc)) > dbNow;

            if (staffRow.FailedLoginAttempts == 0 && !hasActiveLock)
            {
                return Result.Failure<Guid>(Error.Conflict(AdministrationErrors.StaffUnlockAccountNotLocked));
            }

            await connection.ExecuteAsync(new CommandDefinition(
                """
                UPDATE administration.admin_staff
                SET failed_login_attempts = 0,
                    locked_until = NULL
                WHERE id = @StaffId;
                """,
                new { request.StaffId },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            var metadataJson = JsonSerializer.Serialize(new
            {
                employee_code = staffRow.EmployeeCode,
                previous_failed_login_attempts = staffRow.FailedLoginAttempts,
                previous_locked_until = staffRow.LockedUntil
            });

            await InsertAuditLogAsync(
                connection,
                dbTx,
                request.ActorStaffId,
                "STAFF_ACCOUNT_UNLOCKED",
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

    private static async Task<Result<string[]>> ResolveDepartmentAndValidatePermissionsAsync(
        DbConnection connection,
        DbTransaction dbTx,
        string departmentCode,
        bool isSystemProtected,
        IReadOnlyList<string>? requestedRoleCodes,
        IReadOnlyList<string> directPermissionCodes,
        AccessTargetErrorCodes errorCodes,
        CancellationToken cancellationToken)
    {
        var deptRow = await connection.QuerySingleOrDefaultAsync<DepartmentRoleRow>(new CommandDefinition(
            """
            SELECT d.is_active AS IsActive,
                   d.default_role_code AS DefaultRoleCode,
                   COALESCE(dr.is_active, FALSE) AS DefaultRoleIsActive
            FROM administration.admin_departments d
            LEFT JOIN administration.admin_roles dr ON dr.code = d.default_role_code
            WHERE d.code = @Code;
            """,
            new { Code = departmentCode },
            transaction: dbTx,
            cancellationToken: cancellationToken));

        if (deptRow is null || !deptRow.IsActive)
        {
            return Result.Failure<string[]>(Error.Validation(errorCodes.DepartmentNotFoundOrInactive));
        }

        // Protected root retains SUPER_ADMIN; all regular staff receive exactly one automatic role derived from their department.
        string[] resolvedRoles;
        if (isSystemProtected)
        {
            resolvedRoles = ["SUPER_ADMIN"];
        }
        else
        {
            if (string.IsNullOrWhiteSpace(deptRow.DefaultRoleCode) ||
                !deptRow.DefaultRoleIsActive ||
                string.Equals(deptRow.DefaultRoleCode, "SUPER_ADMIN", StringComparison.Ordinal))
            {
                return Result.Failure<string[]>(Error.Validation(errorCodes.InvalidOrInactiveRole));
            }

            resolvedRoles = [deptRow.DefaultRoleCode];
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
                    return Result.Failure<string[]>(Error.Validation(errorCodes.InvalidOrInactivePermission));
                }

                if (!string.Equals(permDept, departmentCode, StringComparison.Ordinal))
                {
                    return Result.Failure<string[]>(Error.Validation(errorCodes.DirectPermissionDepartmentMismatch));
                }
            }
        }

        return Result.Success(resolvedRoles);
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

    private static async Task<Result<LockedStaffAccessRow>> LockStaffForUpdateAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid staffId,
        DateTimeOffset expectedUpdatedAt,
        string notFoundErrorCode,
        string conflictErrorCode,
        CancellationToken cancellationToken)
    {
        var staffRow = await connection.QuerySingleOrDefaultAsync<LockedStaffAccessRow>(new CommandDefinition(
            """
            SELECT id AS Id,
                   employee_code AS EmployeeCode,
                   department_code AS DepartmentCode,
                   employment_status AS EmploymentStatus,
                   is_system_protected AS IsSystemProtected,
                   failed_login_attempts AS FailedLoginAttempts,
                   locked_until AS LockedUntil,
                   created_at AS CreatedAt,
                   updated_at AS UpdatedAt
            FROM administration.admin_staff
            WHERE id = @StaffId
            FOR UPDATE;
            """,
            new { StaffId = staffId },
            transaction: dbTx,
            cancellationToken: cancellationToken));

        if (staffRow is null)
        {
            return Result.Failure<LockedStaffAccessRow>(Error.NotFound(notFoundErrorCode));
        }

        var currentUpdatedAt = new DateTimeOffset(DateTime.SpecifyKind(staffRow.UpdatedAt, DateTimeKind.Utc));
        if (Math.Abs((currentUpdatedAt - expectedUpdatedAt).TotalMilliseconds) >= 1)
        {
            return Result.Failure<LockedStaffAccessRow>(Error.Conflict(conflictErrorCode));
        }

        return Result.Success(staffRow);
    }

    private static async Task<bool> HasActiveSuperAdminRoleAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid staffId,
        CancellationToken cancellationToken)
    {
        return await connection.ExecuteScalarAsync<bool>(new CommandDefinition(
            """
            SELECT EXISTS(
                SELECT 1
                FROM administration.admin_staff_roles
                WHERE staff_id = @StaffId
                  AND role_code = 'SUPER_ADMIN'
                  AND assignment_status = 'ACTIVE'
            );
            """,
            new { StaffId = staffId },
            transaction: dbTx,
            cancellationToken: cancellationToken));
    }

    private static async Task<int> CountOtherActiveSuperAdminsAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid excludeStaffId,
        CancellationToken cancellationToken)
    {
        return await connection.ExecuteScalarAsync<int>(new CommandDefinition(
            """
            SELECT COUNT(*)::int
            FROM administration.admin_staff_roles r
            JOIN administration.admin_staff s ON s.id = r.staff_id
            WHERE r.role_code = 'SUPER_ADMIN'
              AND r.assignment_status = 'ACTIVE'
              AND s.employment_status = 'ACTIVE'
              AND s.id <> @ExcludeStaffId;
            """,
            new { ExcludeStaffId = excludeStaffId },
            transaction: dbTx,
            cancellationToken: cancellationToken));
    }

    private sealed record AccessTargetErrorCodes(
        string DepartmentNotFoundOrInactive,
        string InvalidOrInactiveRole,
        string InvalidOrInactivePermission,
        string DirectPermissionDepartmentMismatch);

    private sealed record DepartmentRoleRow(bool IsActive, string DefaultRoleCode, bool DefaultRoleIsActive);

    private sealed record PermissionDepartmentRow(string Code, string DepartmentCode);

    private sealed record LockedStaffAccessRow(
        Guid Id,
        string EmployeeCode,
        string DepartmentCode,
        string EmploymentStatus,
        bool IsSystemProtected,
        short FailedLoginAttempts,
        DateTime? LockedUntil,
        DateTime CreatedAt,
        DateTime UpdatedAt);
}
