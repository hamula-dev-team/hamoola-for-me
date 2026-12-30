using System.Data;
using System.Data.Common;
using System.Text.Json;
using Dapper;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Application.Features.Staff;
using Hamoola.Modules.Staff.Domain;
using Hamoola.Modules.Staff.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using static Hamoola.Modules.Staff.Infrastructure.Persistence.StaffAccessSqlHelper;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

internal sealed class AdminStaffWriteRepository(
    StaffDbContext dbContext,
    IAdminStaffReadRepository readRepository) : IAdminStaffWriteRepository
{
    private const string ExecutiveDepartmentCode = "EXECUTIVE";

    private static readonly StaffAccessTargetErrorCodes CreateTargetErrors = new(
        StaffErrors.StaffCreateDepartmentNotFoundOrInactive,
        StaffErrors.StaffCreateInvalidOrInactiveRole,
        StaffErrors.StaffCreateInvalidOrInactivePermission,
        StaffErrors.StaffCreateDirectPermissionDepartmentMismatch,
        StaffErrors.StaffCreateRoleDepartmentMismatch,
        StaffErrors.StaffCreateSuperAdminSingletonLocked,
        StaffErrors.StaffCreateHierarchyForbidden);

    private static readonly StaffAccessTargetErrorCodes UpdateAccessTargetErrors = new(
        StaffErrors.StaffUpdateAccessDepartmentNotFoundOrInactive,
        StaffErrors.StaffUpdateAccessInvalidOrInactiveRole,
        StaffErrors.StaffUpdateAccessInvalidOrInactivePermission,
        StaffErrors.StaffUpdateAccessDirectPermissionDepartmentMismatch,
        StaffErrors.StaffUpdateAccessRoleDepartmentMismatch,
        StaffErrors.StaffCreateSuperAdminSingletonLocked,
        StaffErrors.StaffUpdateAccessHierarchyForbidden);

    public Task<Result<AdminStaffDetailDto>> CreateStaffAsync(
        CreateAdminStaffPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var actorScope = await GetActorScopeAsync(connection, dbTx, request.ActorStaffId, cancellationToken);
            if (actorScope is null || !string.Equals(actorScope.EmploymentStatus, "ACTIVE", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffCreateForbidden));
            }

            if (!actorScope.IsSuperAdmin &&
                string.Equals(request.DepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffCreateHierarchyForbidden));
            }

            var emailExists = await connection.ExecuteScalarAsync<bool>(new CommandDefinition(
                "SELECT EXISTS(SELECT 1 FROM staff.employees WHERE email = @Email);",
                new { Email = request.NormalizedEmail },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (emailExists)
            {
                return Result.Failure<Guid>(DomainError.Conflict(StaffErrors.StaffCreateEmailAlreadyExists));
            }

            var requestedRoles = string.IsNullOrWhiteSpace(request.RoleCode)
                ? null
                : new[] { request.RoleCode };

            var resolvedRolesOutcome = await ResolveDepartmentAndValidatePermissionsAsync(
                connection,
                dbTx,
                actorScope,
                request.DepartmentCode,
                isSystemProtected: false,
                requestedRoles,
                request.DirectPermissionCodes,
                [],
                CreateTargetErrors,
                cancellationToken);

            if (resolvedRolesOutcome.IsFailure)
            {
                return Result.Failure<Guid>(resolvedRolesOutcome.Error);
            }

            var resolvedRoles = resolvedRolesOutcome.Value;

            if (!actorScope.IsSuperAdmin)
            {
                var ownershipOutcome = await EnsureActorHoldsGrantedPermissionsAsync(
                    connection,
                    dbTx,
                    request.ActorStaffId,
                    resolvedRoles,
                    request.DirectPermissionCodes,
                    StaffErrors.StaffCreateGrantRequiresOwnership,
                    cancellationToken);
                if (ownershipOutcome.IsFailure)
                {
                    return Result.Failure<Guid>(ownershipOutcome.Error);
                }
            }

            var dbNow = await GetDatabaseNowAsync(connection, dbTx, cancellationToken);
            var nextSeq = await connection.ExecuteScalarAsync<long>(new CommandDefinition(
                $"SELECT nextval('{StaffDbContext.Schema}.{StaffDbContext.EmployeeCodeSequenceName}');",
                transaction: dbTx,
                cancellationToken: cancellationToken));

            var staffId = Guid.CreateVersion7();
            var employeeCode = AdminStaff.FormatEmployeeCode(nextSeq);

            var staff = AdminStaff.Create(
                staffId,
                employeeCode,
                request.FullNameAr,
                request.FullNameEn,
                request.NormalizedEmail,
                request.DepartmentCode,
                request.PasswordHash,
                request.ActorStaffId,
                dbNow);

            dbContext.Set<AdminStaff>().Add(staff);
            try
            {
                await dbContext.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException ex) when (ex.InnerException is Npgsql.PostgresException { SqlState: "23505" })
            {
                dbContext.Entry(staff).State = EntityState.Detached;
                return Result.Failure<Guid>(DomainError.Conflict(StaffErrors.StaffCreateEmailAlreadyExists));
            }
            dbContext.Entry(staff).State = EntityState.Detached;

            await InsertRolesAsync(connection, dbTx, staffId, resolvedRoles, request.ActorStaffId, dbNow, cancellationToken);
            await InsertDirectPermissionsAsync(connection, dbTx, staffId, request.DirectPermissionCodes, "ALLOW", request.ActorStaffId, dbNow, cancellationToken);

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
                "staff.manage",
                request.AuditReason,
                metadataJson,
                cancellationToken);

            return Result.Success(staffId);
        }, request.ActorStaffId, cancellationToken);
    }

    public Task<Result<AdminStaffDetailDto>> UpdateStaffAccessAsync(
        UpdateAdminStaffAccessPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var actorScope = await GetActorScopeAsync(connection, dbTx, request.ActorStaffId, cancellationToken);
            if (actorScope is null || !string.Equals(actorScope.EmploymentStatus, "ACTIVE", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessForbidden));
            }

            var lockOutcome = await LockStaffForUpdateAsync(
                connection,
                dbTx,
                request.StaffId,
                request.ExpectedUpdatedAt,
                StaffErrors.StaffUpdateAccessNotFound,
                StaffErrors.StaffUpdateAccessConcurrencyConflict,
                request.ExpectedRowVersion,
                cancellationToken);

            if (lockOutcome.IsFailure)
            {
                return Result.Failure<Guid>(lockOutcome.Error);
            }

            var staffRow = lockOutcome.Value;

            if (!actorScope.IsSuperAdmin &&
                (staffRow.IsSystemProtected ||
                 string.Equals(staffRow.DepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal) ||
                 string.Equals(request.DepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal) ||
                 staffRow.TargetHierarchyLevel >= actorScope.HierarchyLevel))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessHierarchyForbidden));
            }

            if (staffRow.EmploymentStatus is not ("ACTIVE" or "ON_LEAVE"))
            {
                return Result.Failure<Guid>(DomainError.Conflict(StaffErrors.StaffUpdateAccessInactiveStaff));
            }

            if (staffRow.IsSystemProtected)
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessProtectedSuperAdminRequired));
            }

            var desiredAllows = request.DirectPermissionCodes;
            var desiredDenies = (request.DeniedPermissionCodes ?? [])
                .Where(p => !desiredAllows.Contains(p, StringComparer.Ordinal))
                .Distinct(StringComparer.Ordinal)
                .ToArray();

            if (staffRow.IsSystemProtected && desiredDenies.Length > 0)
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessProtectedSuperAdminRequired));
            }

            var currentPermRows = (await connection.QueryAsync<StaffActiveEmployeePermissionRow>(new CommandDefinition(
                """
                SELECT ep.permission_code AS PermissionCode,
                       ep.effect AS Effect,
                       p.department_code AS PermissionDepartmentCode,
                       staff.is_super_admin(ep.granted_by_staff_id) AS LockedBySuperAdmin
                FROM staff.employee_permissions ep
                JOIN rbac.permissions p ON p.code = ep.permission_code
                WHERE ep.staff_id = @StaffId
                  AND ep.assignment_status = 'ACTIVE'
                FOR UPDATE OF ep;
                """,
                new { request.StaffId },
                transaction: dbTx,
                cancellationToken: cancellationToken))).AsList();

            if (!actorScope.IsSuperAdmin)
            {
                // Preserve SUPER_ADMIN-locked rows in other departments automatically,
                // while rejecting any attempt by ADMIN to alter SUPER_ADMIN locks inside the employee's department.
                foreach (var lockedRow in currentPermRows.Where(r => r.LockedBySuperAdmin))
                {
                    if (!string.Equals(lockedRow.PermissionDepartmentCode, request.DepartmentCode, StringComparison.Ordinal))
                    {
                        continue;
                    }

                    var isAllowLocked = string.Equals(lockedRow.Effect, "ALLOW", StringComparison.Ordinal);
                    var isInDesiredAllow = desiredAllows.Contains(lockedRow.PermissionCode, StringComparer.Ordinal);
                    var isInDesiredDeny = desiredDenies.Contains(lockedRow.PermissionCode, StringComparer.Ordinal);

                    if ((isAllowLocked && (!isInDesiredAllow || isInDesiredDeny)) ||
                        (!isAllowLocked && (!isInDesiredDeny || isInDesiredAllow)))
                    {
                        return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessSuperAdminGrantLocked));
                    }
                }
            }

            var resolvedRolesOutcome = await ResolveDepartmentAndValidatePermissionsAsync(
                connection,
                dbTx,
                actorScope,
                request.DepartmentCode,
                staffRow.IsSystemProtected,
                request.RequestedRoleCodes,
                desiredAllows,
                desiredDenies,
                UpdateAccessTargetErrors,
                cancellationToken);

            if (resolvedRolesOutcome.IsFailure)
            {
                return Result.Failure<Guid>(resolvedRolesOutcome.Error);
            }

            var resolvedRoles = resolvedRolesOutcome.Value;

            // Filter cross-department SUPER_ADMIN-locked rows when acting as ADMIN so we never touch them.
            var effectiveDesiredAllows = actorScope.IsSuperAdmin
                ? desiredAllows.ToHashSet(StringComparer.Ordinal)
                : desiredAllows
                    .Concat(currentPermRows
                        .Where(r => r.LockedBySuperAdmin &&
                                    string.Equals(r.Effect, "ALLOW", StringComparison.Ordinal) &&
                                    !string.Equals(r.PermissionDepartmentCode, request.DepartmentCode, StringComparison.Ordinal))
                        .Select(r => r.PermissionCode))
                    .ToHashSet(StringComparer.Ordinal);

            var effectiveDesiredDenies = actorScope.IsSuperAdmin
                ? desiredDenies.ToHashSet(StringComparer.Ordinal)
                : desiredDenies
                    .Concat(currentPermRows
                        .Where(r => r.LockedBySuperAdmin &&
                                    string.Equals(r.Effect, "DENY", StringComparison.Ordinal) &&
                                    !string.Equals(r.PermissionDepartmentCode, request.DepartmentCode, StringComparison.Ordinal))
                        .Select(r => r.PermissionCode))
                    .ToHashSet(StringComparer.Ordinal);

            var currentActiveRoles = (await connection.QueryAsync<string>(new CommandDefinition(
                """
                SELECT role_code
                FROM staff.employee_roles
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
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessProtectedSuperAdminRequired));
            }

            var currentAllowSet = currentPermRows
                .Where(r => string.Equals(r.Effect, "ALLOW", StringComparison.Ordinal))
                .Select(r => r.PermissionCode)
                .ToHashSet(StringComparer.Ordinal);
            var currentDenySet = currentPermRows
                .Where(r => string.Equals(r.Effect, "DENY", StringComparison.Ordinal))
                .Select(r => r.PermissionCode)
                .ToHashSet(StringComparer.Ordinal);

            if (request.ActorStaffId == request.StaffId &&
                (rolesToAdd.Length > 0 || effectiveDesiredAllows.Any(p => !currentAllowSet.Contains(p))))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessCannotSelfGrantAccess));
            }

            var dbNow = await GetDatabaseNowAsync(connection, dbTx, cancellationToken);
            var departmentTransferred = !string.Equals(staffRow.DepartmentCode, request.DepartmentCode, StringComparison.Ordinal);

            // Always update employees so BEFORE UPDATE trigger advances updated_at for the access aggregate.
            await connection.ExecuteAsync(new CommandDefinition(
                """
                UPDATE staff.employees
                SET department_code = @DepartmentCode
                WHERE id = @StaffId;
                """,
                new { request.StaffId, request.DepartmentCode },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            var allowsToRevoke = currentAllowSet.Where(p => !effectiveDesiredAllows.Contains(p)).ToArray();
            var deniesToRevoke = currentDenySet.Where(p => !effectiveDesiredDenies.Contains(p)).ToArray();
            var allowsToAdd = effectiveDesiredAllows.Where(p => !currentAllowSet.Contains(p)).ToArray();
            var deniesToAdd = effectiveDesiredDenies.Where(p => !currentDenySet.Contains(p)).ToArray();

            if (!actorScope.IsSuperAdmin)
            {
                var ownershipOutcome = await EnsureActorHoldsGrantedPermissionsAsync(
                    connection,
                    dbTx,
                    request.ActorStaffId,
                    rolesToAdd,
                    allowsToAdd,
                    StaffErrors.StaffUpdateAccessGrantRequiresOwnership,
                    cancellationToken);
                if (ownershipOutcome.IsFailure)
                {
                    return Result.Failure<Guid>(ownershipOutcome.Error);
                }
            }

            if (rolesToRevoke.Length > 0)
            {
                await connection.ExecuteAsync(new CommandDefinition(
                    """
                    UPDATE staff.employee_roles
                    SET assignment_status = 'REVOKED',
                        revoked_by_staff_id = @ActorStaffId,
                        revoked_at = GREATEST(@Now, assigned_at)
                    WHERE staff_id = @StaffId
                      AND assignment_status = 'ACTIVE'
                      AND role_code = ANY(@RoleCodes);
                    """,
                    new
                    {
                        request.StaffId,
                        request.ActorStaffId,
                        Now = dbNow,
                        RoleCodes = rolesToRevoke
                    },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));
            }

            await InsertRolesAsync(connection, dbTx, request.StaffId, rolesToAdd, request.ActorStaffId, dbNow, cancellationToken);

            if (allowsToRevoke.Length > 0)
            {
                await connection.ExecuteAsync(new CommandDefinition(
                    """
                    UPDATE staff.employee_permissions
                    SET assignment_status = 'REVOKED',
                        revoked_by_staff_id = @ActorStaffId,
                        revoked_at = GREATEST(@Now, granted_at)
                    WHERE staff_id = @StaffId
                      AND assignment_status = 'ACTIVE'
                      AND effect = 'ALLOW'
                      AND permission_code = ANY(@PermissionCodes);
                    """,
                    new
                    {
                        request.StaffId,
                        request.ActorStaffId,
                        Now = dbNow,
                        PermissionCodes = allowsToRevoke
                    },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));
            }

            if (deniesToRevoke.Length > 0)
            {
                await connection.ExecuteAsync(new CommandDefinition(
                    """
                    UPDATE staff.employee_permissions
                    SET assignment_status = 'REVOKED',
                        revoked_by_staff_id = @ActorStaffId,
                        revoked_at = GREATEST(@Now, granted_at)
                    WHERE staff_id = @StaffId
                      AND assignment_status = 'ACTIVE'
                      AND effect = 'DENY'
                      AND permission_code = ANY(@PermissionCodes);
                    """,
                    new
                    {
                        request.StaffId,
                        request.ActorStaffId,
                        Now = dbNow,
                        PermissionCodes = deniesToRevoke
                    },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));
            }

            await InsertDirectPermissionsAsync(connection, dbTx, request.StaffId, allowsToAdd, "ALLOW", request.ActorStaffId, dbNow, cancellationToken);
            await InsertDirectPermissionsAsync(connection, dbTx, request.StaffId, deniesToAdd, "DENY", request.ActorStaffId, dbNow, cancellationToken);

            var accessChanged = rolesToAdd.Length > 0 ||
                rolesToRevoke.Length > 0 ||
                allowsToAdd.Length > 0 ||
                allowsToRevoke.Length > 0 ||
                deniesToAdd.Length > 0 ||
                deniesToRevoke.Length > 0 ||
                departmentTransferred;

            if (accessChanged)
            {
                await connection.ExecuteAsync(new CommandDefinition(
                    """
                    UPDATE staff.employees
                    SET token_version = token_version + 1
                    WHERE id = @StaffId;
                    """,
                    new { request.StaffId },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));

                await InsertOutboxMessageAsync(
                    connection,
                    dbTx,
                    "staff.access.updated",
                    "STAFF_ACCESS_UPDATED",
                    request.StaffId,
                    JsonSerializer.Serialize(new { staffId = request.StaffId }),
                    dbNow,
                    cancellationToken);

                if (request.StaffId != request.ActorStaffId)
                {
                    await RevokeActiveRefreshTokensAsync(
                        connection,
                        dbTx,
                        request.StaffId,
                        dbNow,
                        "STAFF_ACCESS_UPDATED",
                        cancellationToken);
                }
            }

            var metadataJson = JsonSerializer.Serialize(new
            {
                employee_code = staffRow.EmployeeCode,
                previous_department_code = staffRow.DepartmentCode,
                new_department_code = request.DepartmentCode,
                department_transferred = departmentTransferred,
                added_roles = rolesToAdd,
                revoked_roles = rolesToRevoke,
                added_direct_permissions = allowsToAdd,
                revoked_direct_permissions = allowsToRevoke,
                added_denied_permissions = deniesToAdd,
                cleared_denied_permissions = deniesToRevoke
            });

            await InsertAuditLogAsync(
                connection,
                dbTx,
                request.ActorStaffId,
                "STAFF_ACCESS_UPDATED",
                request.StaffId,
                "staff.manage",
                request.AuditReason,
                metadataJson,
                cancellationToken);

            return Result.Success(request.StaffId);
        }, request.ActorStaffId, cancellationToken);
    }

    public Task<Result<AdminStaffDetailDto>> ChangeStaffStatusAsync(
        ChangeAdminStaffStatusPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var actorScope = await GetActorScopeAsync(connection, dbTx, request.ActorStaffId, cancellationToken);
            if (actorScope is null || !string.Equals(actorScope.EmploymentStatus, "ACTIVE", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffChangeStatusForbidden));
            }

            var lockOutcome = await LockStaffForUpdateAsync(
                connection,
                dbTx,
                request.StaffId,
                request.ExpectedUpdatedAt,
                StaffErrors.StaffChangeStatusNotFound,
                StaffErrors.StaffChangeStatusConcurrencyConflict,
                request.ExpectedRowVersion,
                cancellationToken);

            if (lockOutcome.IsFailure)
            {
                return Result.Failure<Guid>(lockOutcome.Error);
            }

            var staffRow = lockOutcome.Value;

            if (!actorScope.IsSuperAdmin &&
                (staffRow.IsSystemProtected ||
                 string.Equals(staffRow.DepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal) ||
                 staffRow.TargetHierarchyLevel >= actorScope.HierarchyLevel))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffChangeStatusHierarchyForbidden));
            }

            if (string.Equals(staffRow.EmploymentStatus, request.TargetStatus, StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(DomainError.Conflict(StaffErrors.StaffChangeStatusStatusUnchanged));
            }

            if (string.Equals(staffRow.EmploymentStatus, "TERMINATED", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(DomainError.Conflict(StaffErrors.StaffChangeStatusAlreadyTerminated));
            }

            if (staffRow.IsSystemProtected && !string.Equals(request.TargetStatus, "ACTIVE", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffChangeStatusProtectedAccountLocked));
            }

            if (!string.Equals(request.TargetStatus, "ACTIVE", StringComparison.Ordinal))
            {
                if (request.ActorStaffId == request.StaffId)
                {
                    return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffChangeStatusCannotSelfDeactivate));
                }

                if (string.Equals(staffRow.EmploymentStatus, "ACTIVE", StringComparison.Ordinal) &&
                    await HasActiveSuperAdminRoleAsync(connection, dbTx, request.StaffId, cancellationToken) &&
                    await CountOtherActiveSuperAdminsAsync(connection, dbTx, request.StaffId, cancellationToken) == 0)
                {
                    return Result.Failure<Guid>(DomainError.Conflict(StaffErrors.StaffChangeStatusCannotDeactivateLastSuperAdmin));
                }
            }

            var dbNow = await GetDatabaseNowAsync(connection, dbTx, cancellationToken);
            var isTerminating = string.Equals(request.TargetStatus, "TERMINATED", StringComparison.Ordinal);
            var createdAt = new DateTimeOffset(DateTime.SpecifyKind(staffRow.CreatedAt, DateTimeKind.Utc));
            var terminatedAt = isTerminating ? (dbNow < createdAt ? createdAt : dbNow) : (DateTimeOffset?)null;

            var isDeactivating = !string.Equals(request.TargetStatus, "ACTIVE", StringComparison.Ordinal);
            await connection.ExecuteAsync(new CommandDefinition(
                """
                UPDATE staff.employees
                SET employment_status = @TargetStatus,
                    status_reason = @StatusReason,
                    terminated_by_staff_id = @TerminatedByStaffId,
                    terminated_at = @TerminatedAt,
                    token_version = CASE WHEN @IsDeactivating THEN token_version + 1 ELSE token_version END
                WHERE id = @StaffId;
                """,
                new
                {
                    request.StaffId,
                    request.TargetStatus,
                    StatusReason = request.NormalizedStatusReason,
                    TerminatedByStaffId = isTerminating ? request.ActorStaffId : (Guid?)null,
                    TerminatedAt = terminatedAt,
                    IsDeactivating = isDeactivating
                },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (isDeactivating)
            {
                await RevokeActiveRefreshTokensAsync(
                    connection,
                    dbTx,
                    request.StaffId,
                    dbNow,
                    "STAFF_STATUS_CHANGED",
                    cancellationToken);
            }

            await InsertOutboxMessageAsync(
                connection,
                dbTx,
                "staff.status.changed",
                "STAFF_STATUS_UPDATED",
                request.StaffId,
                JsonSerializer.Serialize(new { staffId = request.StaffId, status = request.TargetStatus }),
                dbNow,
                cancellationToken);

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
                "staff.manage",
                request.AuditReason,
                metadataJson,
                cancellationToken);

            return Result.Success(request.StaffId);
        }, request.ActorStaffId, cancellationToken);
    }

    public Task<Result<AdminStaffDetailDto>> ResetStaffPasswordAsync(
        ResetAdminStaffPasswordPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var actorScope = await GetActorScopeAsync(connection, dbTx, request.ActorStaffId, cancellationToken);
            if (actorScope is null || !string.Equals(actorScope.EmploymentStatus, "ACTIVE", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffResetPasswordForbidden));
            }

            var lockOutcome = await LockStaffForUpdateAsync(
                connection,
                dbTx,
                request.StaffId,
                request.ExpectedUpdatedAt,
                StaffErrors.StaffResetPasswordNotFound,
                StaffErrors.StaffResetPasswordConcurrencyConflict,
                request.ExpectedRowVersion,
                cancellationToken);

            if (lockOutcome.IsFailure)
            {
                return Result.Failure<Guid>(lockOutcome.Error);
            }

            var staffRow = lockOutcome.Value;

            if (!actorScope.IsSuperAdmin &&
                request.ActorStaffId != request.StaffId &&
                (staffRow.IsSystemProtected ||
                 string.Equals(staffRow.DepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal) ||
                 staffRow.TargetHierarchyLevel >= actorScope.HierarchyLevel))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffResetPasswordHierarchyForbidden));
            }

            if (staffRow.IsSystemProtected && request.ActorStaffId != request.StaffId)
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffResetPasswordProtectedAccountSelfOnly));
            }

            if (string.Equals(staffRow.EmploymentStatus, "TERMINATED", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(DomainError.Conflict(StaffErrors.StaffResetPasswordTerminatedStaff));
            }

            var dbNow = await GetDatabaseNowAsync(connection, dbTx, cancellationToken);
            var createdAt = new DateTimeOffset(DateTime.SpecifyKind(staffRow.CreatedAt, DateTimeKind.Utc));
            var passwordUpdatedAt = dbNow < createdAt ? createdAt : dbNow;

            await connection.ExecuteAsync(new CommandDefinition(
                """
                UPDATE staff.employees
                SET password_hash = @PasswordHash,
                    password_updated_at = @PasswordUpdatedAt,
                    password_updated_by_staff_id = @ActorStaffId,
                    failed_login_attempts = 0,
                    locked_until = NULL,
                    token_version = token_version + 1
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

            await RevokeActiveRefreshTokensAsync(
                connection,
                dbTx,
                request.StaffId,
                dbNow,
                "STAFF_PASSWORD_RESET",
                cancellationToken);

            await InsertOutboxMessageAsync(
                connection,
                dbTx,
                "staff.password.reset",
                "STAFF_PASSWORD_RESET",
                request.StaffId,
                JsonSerializer.Serialize(new { staffId = request.StaffId }),
                dbNow,
                cancellationToken);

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
                "staff.manage",
                request.AuditReason,
                metadataJson,
                cancellationToken);

            return Result.Success(request.StaffId);
        }, request.ActorStaffId, cancellationToken);
    }

    public Task<Result<AdminStaffDetailDto>> UnlockStaffAsync(
        UnlockAdminStaffPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var actorScope = await GetActorScopeAsync(connection, dbTx, request.ActorStaffId, cancellationToken);
            if (actorScope is null || !string.Equals(actorScope.EmploymentStatus, "ACTIVE", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffUnlockForbidden));
            }

            var lockOutcome = await LockStaffForUpdateAsync(
                connection,
                dbTx,
                request.StaffId,
                request.ExpectedUpdatedAt,
                StaffErrors.StaffUnlockNotFound,
                StaffErrors.StaffUnlockConcurrencyConflict,
                request.ExpectedRowVersion,
                cancellationToken);

            if (lockOutcome.IsFailure)
            {
                return Result.Failure<Guid>(lockOutcome.Error);
            }

            var staffRow = lockOutcome.Value;

            if (!actorScope.IsSuperAdmin &&
                (staffRow.IsSystemProtected ||
                 string.Equals(staffRow.DepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal) ||
                 staffRow.TargetHierarchyLevel >= actorScope.HierarchyLevel))
            {
                return Result.Failure<Guid>(DomainError.Forbidden(StaffErrors.StaffUnlockHierarchyForbidden));
            }

            if (string.Equals(staffRow.EmploymentStatus, "TERMINATED", StringComparison.Ordinal))
            {
                return Result.Failure<Guid>(DomainError.Conflict(StaffErrors.StaffUnlockTerminatedStaff));
            }

            var dbNow = await GetDatabaseNowAsync(connection, dbTx, cancellationToken);
            var hasActiveLock = staffRow.LockedUntil.HasValue &&
                new DateTimeOffset(DateTime.SpecifyKind(staffRow.LockedUntil.Value, DateTimeKind.Utc)) > dbNow;

            if (staffRow.FailedLoginAttempts == 0 && !hasActiveLock)
            {
                return Result.Failure<Guid>(DomainError.Conflict(StaffErrors.StaffUnlockAccountNotLocked));
            }

            await connection.ExecuteAsync(new CommandDefinition(
                """
                UPDATE staff.employees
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
                "staff.manage",
                request.AuditReason,
                metadataJson,
                cancellationToken);

            return Result.Success(request.StaffId);
        }, request.ActorStaffId, cancellationToken);
    }

    private async Task<Result<AdminStaffDetailDto>> ExecuteInTransactionAsync(
        Func<DbConnection, DbTransaction, Task<Result<Guid>>> action,
        Guid actorStaffId,
        CancellationToken cancellationToken)
    {
        var outcome = await StaffDbTransactionHelper.ExecuteResultAsync(dbContext, action, cancellationToken);
        if (outcome.IsFailure)
        {
            return Result.Failure<AdminStaffDetailDto>(outcome.Error);
        }

        var detail = await readRepository.GetStaffDetailByIdAsync(outcome.Value, cancellationToken, actorStaffId);
        return detail is null
            ? Result.Failure<AdminStaffDetailDto>(DomainError.NotFound(StaffErrors.StaffGetByIdNotFound))
            : Result.Success(detail);
    }

    private static Task InsertOutboxMessageAsync(
        DbConnection connection,
        DbTransaction dbTx,
        string eventType,
        string sourceOperationType,
        Guid sourceOperationId,
        string payloadJson,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
        => connection.ExecuteAsync(new CommandDefinition(
            """
            INSERT INTO staff.outbox_messages (
                outbox_message_id,
                message_id,
                event_type,
                destination,
                source_operation_type,
                source_operation_id,
                payload_json,
                message_status,
                attempt_count,
                max_attempts,
                concurrency_version,
                created_at_utc,
                updated_at_utc
            )
            VALUES (
                @OutboxMessageId,
                @MessageId,
                @EventType,
                'Administration',
                @SourceOperationType,
                @SourceOperationId,
                CAST(@PayloadJson AS jsonb),
                'Pending',
                0,
                5,
                1,
                @NowUtc,
                @NowUtc
            );
            """,
            new
            {
                OutboxMessageId = Guid.CreateVersion7(),
                MessageId = Guid.CreateVersion7(),
                EventType = eventType,
                SourceOperationType = sourceOperationType,
                SourceOperationId = sourceOperationId,
                PayloadJson = payloadJson,
                NowUtc = nowUtc
            },
            transaction: dbTx,
            cancellationToken: cancellationToken));

    private static Task InsertAuditLogAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid actorStaffId,
        string actionCode,
        Guid targetId,
        string permissionUsed,
        string? auditReason,
        string metadataJson,
        CancellationToken cancellationToken) =>
        StaffAuditLogSql.InsertAsync(
            connection,
            dbTx,
            new StaffSqlAuditEntry(
                actorStaffId,
                permissionUsed,
                actionCode,
                "staff",
                "employees",
                targetId,
                auditReason,
                metadataJson),
            cancellationToken);
}
