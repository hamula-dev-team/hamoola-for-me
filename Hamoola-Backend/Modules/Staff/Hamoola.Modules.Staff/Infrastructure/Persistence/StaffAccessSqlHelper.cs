using System.Data.Common;
using Dapper;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Domain;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

internal sealed record StaffAccessTargetErrorCodes(
    string DepartmentNotFoundOrInactive,
    string InvalidOrInactiveRole,
    string InvalidOrInactivePermission,
    string DirectPermissionDepartmentMismatch,
    string RoleDepartmentMismatch,
    string SuperAdminSingletonLocked,
    string HierarchyForbidden);

internal sealed record StaffActorScopeRow(string EmploymentStatus, bool IsSuperAdmin, int HierarchyLevel);

internal sealed record StaffDepartmentRoleRow(bool IsActive, string DefaultRoleCode);

internal sealed record StaffRoleLookupRow(string Code, string DepartmentCode, int HierarchyLevel, bool IsActive);

internal sealed record StaffPermissionDepartmentRow(string Code, string DepartmentCode);

internal sealed record StaffActiveEmployeePermissionRow(
    string PermissionCode,
    string Effect,
    string PermissionDepartmentCode,
    bool LockedBySuperAdmin);

internal sealed record StaffLockedAccessRow(
    Guid Id,
    string EmployeeCode,
    string DepartmentCode,
    string EmploymentStatus,
    bool IsSystemProtected,
    short FailedLoginAttempts,
    DateTime? LockedUntil,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    string RowVersion,
    int TargetHierarchyLevel);

/// <summary>
/// Encapsulates PostgreSQL locking, role/permission validation, and child assignment queries for Staff write operations.
/// </summary>
internal static class StaffAccessSqlHelper
{
    private const string ExecutiveDepartmentCode = "EXECUTIVE";

    public static async Task<Result<string[]>> ResolveDepartmentAndValidatePermissionsAsync(
        DbConnection connection,
        DbTransaction dbTx,
        StaffActorScopeRow actorScope,
        string departmentCode,
        bool isSystemProtected,
        IReadOnlyList<string>? requestedRoleCodes,
        IReadOnlyList<string> directPermissionCodes,
        IReadOnlyList<string> deniedPermissionCodes,
        StaffAccessTargetErrorCodes errorCodes,
        CancellationToken cancellationToken)
    {
        var deptRow = await connection.QuerySingleOrDefaultAsync<StaffDepartmentRoleRow>(new CommandDefinition(
            """
            SELECT d.is_active AS IsActive,
                   d.default_role_code AS DefaultRoleCode
            FROM rbac.departments d
            WHERE d.code = @Code;
            """,
            new { Code = departmentCode },
            transaction: dbTx,
            cancellationToken: cancellationToken));

        if (deptRow is null || !deptRow.IsActive)
        {
            return Result.Failure<string[]>(DomainError.Validation(errorCodes.DepartmentNotFoundOrInactive));
        }

        var rolesResult = await ResolveTargetRolesAsync(
            connection,
            dbTx,
            actorScope,
            departmentCode,
            deptRow.DefaultRoleCode,
            isSystemProtected,
            requestedRoleCodes,
            errorCodes,
            cancellationToken);
        if (rolesResult.IsFailure)
        {
            return rolesResult;
        }

        var allowValidation = await ValidateScopedPermissionsAsync(
            connection,
            dbTx,
            actorScope,
            departmentCode,
            directPermissionCodes,
            requireActive: true,
            errorCodes,
            cancellationToken);
        if (allowValidation.IsFailure)
        {
            return Result.Failure<string[]>(allowValidation.Error);
        }

        var denyValidation = await ValidateScopedPermissionsAsync(
            connection,
            dbTx,
            actorScope,
            departmentCode,
            deniedPermissionCodes,
            requireActive: false,
            errorCodes,
            cancellationToken);
        if (denyValidation.IsFailure)
        {
            return Result.Failure<string[]>(denyValidation.Error);
        }

        return rolesResult;
    }

    private static async Task<Result<string[]>> ResolveTargetRolesAsync(
        DbConnection connection,
        DbTransaction dbTx,
        StaffActorScopeRow actorScope,
        string departmentCode,
        string defaultRoleCode,
        bool isSystemProtected,
        IReadOnlyList<string>? requestedRoleCodes,
        StaffAccessTargetErrorCodes errorCodes,
        CancellationToken cancellationToken)
    {
        if (isSystemProtected)
        {
            return Result.Success<string[]>(["SUPER_ADMIN"]);
        }

        var chosenRoleCode = requestedRoleCodes?
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => r.Trim().ToUpperInvariant())
            .FirstOrDefault() ?? defaultRoleCode;

        if (string.Equals(chosenRoleCode, "SUPER_ADMIN", StringComparison.Ordinal))
        {
            return Result.Failure<string[]>(DomainError.Forbidden(errorCodes.SuperAdminSingletonLocked));
        }

        var roleRow = await connection.QuerySingleOrDefaultAsync<StaffRoleLookupRow>(new CommandDefinition(
            """
            SELECT code AS Code,
                   department_code AS DepartmentCode,
                   hierarchy_level::int AS HierarchyLevel,
                   is_active AS IsActive
            FROM rbac.roles
            WHERE code = @Code;
            """,
            new { Code = chosenRoleCode },
            transaction: dbTx,
            cancellationToken: cancellationToken));

        if (roleRow is null || !roleRow.IsActive)
        {
            return Result.Failure<string[]>(DomainError.Validation(errorCodes.InvalidOrInactiveRole));
        }

        if (!string.Equals(roleRow.DepartmentCode, departmentCode, StringComparison.Ordinal))
        {
            return Result.Failure<string[]>(DomainError.Validation(errorCodes.RoleDepartmentMismatch));
        }

        if (!actorScope.IsSuperAdmin &&
            (string.Equals(roleRow.DepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal) ||
             roleRow.HierarchyLevel >= actorScope.HierarchyLevel))
        {
            return Result.Failure<string[]>(DomainError.Forbidden(errorCodes.HierarchyForbidden));
        }

        return Result.Success<string[]>([roleRow.Code]);
    }

    private static async Task<Result> ValidateScopedPermissionsAsync(
        DbConnection connection,
        DbTransaction dbTx,
        StaffActorScopeRow actorScope,
        string departmentCode,
        IReadOnlyList<string> permissionCodes,
        bool requireActive,
        StaffAccessTargetErrorCodes errorCodes,
        CancellationToken cancellationToken)
    {
        if (permissionCodes.Count == 0)
        {
            return Result.Success();
        }

        var sql = requireActive
            ? "SELECT code AS Code, department_code AS DepartmentCode FROM rbac.permissions WHERE code = ANY(@Codes) AND is_active = TRUE;"
            : "SELECT code AS Code, department_code AS DepartmentCode FROM rbac.permissions WHERE code = ANY(@Codes);";

        var foundPermissions = (await connection.QueryAsync<StaffPermissionDepartmentRow>(new CommandDefinition(
                sql,
                new { Codes = permissionCodes.ToArray() },
                transaction: dbTx,
                cancellationToken: cancellationToken)))
            .ToDictionary(p => p.Code, p => p.DepartmentCode, StringComparer.Ordinal);

        var isExecutiveTarget = string.Equals(departmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal);

        foreach (var permCode in permissionCodes)
        {
            if (!foundPermissions.TryGetValue(permCode, out var permDeptCode))
            {
                return Result.Failure(DomainError.Validation(errorCodes.InvalidOrInactivePermission));
            }

            if (!isExecutiveTarget &&
                string.Equals(permDeptCode, ExecutiveDepartmentCode, StringComparison.Ordinal))
            {
                return Result.Failure(DomainError.Forbidden(StaffErrors.RbacExecutivePermissionIsolated));
            }

            if (isExecutiveTarget &&
                (!string.Equals(permDeptCode, ExecutiveDepartmentCode, StringComparison.Ordinal) ||
                 permCode is "rbac.view" or "rbac.manage"))
            {
                return Result.Failure(DomainError.Forbidden(StaffErrors.RbacExecutivePermissionIsolated));
            }

            if (!actorScope.IsSuperAdmin &&
                !string.Equals(permDeptCode, departmentCode, StringComparison.Ordinal))
            {
                return Result.Failure(DomainError.Forbidden(errorCodes.DirectPermissionDepartmentMismatch));
            }
        }

        return Result.Success();
    }

    public static Task<StaffActorScopeRow?> GetActorScopeAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid actorStaffId,
        CancellationToken cancellationToken) =>
        connection.QuerySingleOrDefaultAsync<StaffActorScopeRow>(new CommandDefinition(
            """
            SELECT s.employment_status AS EmploymentStatus,
                   staff.is_super_admin(s.id) AS IsSuperAdmin,
                   staff.get_staff_hierarchy_level(s.id)::int AS HierarchyLevel
            FROM staff.employees s
            WHERE s.id = @ActorId;
            """,
            new { ActorId = actorStaffId },
            transaction: dbTx,
            cancellationToken: cancellationToken));

    public static async Task<DateTimeOffset> GetDatabaseNowAsync(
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

    public static async Task InsertRolesAsync(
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
            INSERT INTO staff.employee_roles (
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

    public static async Task InsertDirectPermissionsAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid staffId,
        IReadOnlyList<string> permissionCodes,
        string effect,
        Guid actorStaffId,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        if (permissionCodes.Count == 0)
        {
            return;
        }

        const string insertPermSql = """
            INSERT INTO staff.employee_permissions (
                staff_id, permission_code, effect,
                assignment_status, granted_by_staff_id, granted_at
            ) VALUES (
                @StaffId, @PermissionCode, @Effect,
                'ACTIVE', @ActorStaffId, @Now
            );
            """;

        foreach (var permCode in permissionCodes)
        {
            await connection.ExecuteAsync(new CommandDefinition(
                insertPermSql,
                new { StaffId = staffId, PermissionCode = permCode, Effect = effect, ActorStaffId = actorStaffId, Now = now },
                transaction: dbTx,
                cancellationToken: cancellationToken));
        }
    }

    public static async Task<Result<StaffLockedAccessRow>> LockStaffForUpdateAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid staffId,
        DateTimeOffset expectedUpdatedAt,
        string notFoundErrorCode,
        string conflictErrorCode,
        string? expectedRowVersion,
        CancellationToken cancellationToken)
    {
        var staffRow = await connection.QuerySingleOrDefaultAsync<StaffLockedAccessRow>(new CommandDefinition(
            """
            SELECT id AS Id,
                   employee_code AS EmployeeCode,
                   department_code AS DepartmentCode,
                   employment_status AS EmploymentStatus,
                   is_system_protected AS IsSystemProtected,
                   failed_login_attempts AS FailedLoginAttempts,
                   locked_until AS LockedUntil,
                   created_at AS CreatedAt,
                   updated_at AS UpdatedAt,
                   xmin::text AS RowVersion,
                   staff.get_staff_hierarchy_level(id)::int AS TargetHierarchyLevel
            FROM staff.employees
            WHERE id = @StaffId
            FOR UPDATE;
            """,
            new { StaffId = staffId },
            transaction: dbTx,
            cancellationToken: cancellationToken));

        if (staffRow is null)
        {
            return Result.Failure<StaffLockedAccessRow>(DomainError.NotFound(notFoundErrorCode));
        }

        if (expectedRowVersion is not null)
        {
            if (!RowVersionToken.TryParse(expectedRowVersion, out var expectedXmin) ||
                !RowVersionToken.TryParse(staffRow.RowVersion, out var currentXmin) ||
                currentXmin != expectedXmin)
            {
                return Result.Failure<StaffLockedAccessRow>(DomainError.Conflict(conflictErrorCode));
            }
        }

        var currentUpdatedAt = new DateTimeOffset(DateTime.SpecifyKind(staffRow.UpdatedAt, DateTimeKind.Utc));
        if (Math.Abs((currentUpdatedAt - expectedUpdatedAt).TotalMilliseconds) >= 1)
        {
            return Result.Failure<StaffLockedAccessRow>(DomainError.Conflict(conflictErrorCode));
        }

        return Result.Success(staffRow);
    }

    public static Task<bool> HasActiveSuperAdminRoleAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid staffId,
        CancellationToken cancellationToken) =>
        connection.ExecuteScalarAsync<bool>(new CommandDefinition(
            """
            SELECT EXISTS(
                SELECT 1
                FROM staff.employee_roles
                WHERE staff_id = @StaffId
                  AND role_code = 'SUPER_ADMIN'
                  AND assignment_status = 'ACTIVE'
            );
            """,
            new { StaffId = staffId },
            transaction: dbTx,
            cancellationToken: cancellationToken));

    public static Task<int> CountOtherActiveSuperAdminsAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid excludeStaffId,
        CancellationToken cancellationToken) =>
        connection.ExecuteScalarAsync<int>(new CommandDefinition(
            """
            SELECT COUNT(*)::int
            FROM staff.employee_roles r
            JOIN staff.employees s ON s.id = r.staff_id
            WHERE r.role_code = 'SUPER_ADMIN'
              AND r.assignment_status = 'ACTIVE'
              AND s.employment_status = 'ACTIVE'
              AND s.id <> @ExcludeStaffId;
            """,
            new { ExcludeStaffId = excludeStaffId },
            transaction: dbTx,
            cancellationToken: cancellationToken));

    public static async Task<Result> EnsureActorHoldsGrantedPermissionsAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid actorStaffId,
        IReadOnlyCollection<string> roleCodesToCheck,
        IReadOnlyCollection<string> directAllowsToCheck,
        string errorCode,
        CancellationToken cancellationToken)
    {
        if (roleCodesToCheck.Count == 0 && directAllowsToCheck.Count == 0)
        {
            return Result.Success();
        }

        var requiredPermissions = new HashSet<string>(directAllowsToCheck, StringComparer.Ordinal);
        if (roleCodesToCheck.Count > 0)
        {
            var rolePerms = await connection.QueryAsync<string>(new CommandDefinition(
                """
                SELECT DISTINCT permission_code
                FROM rbac.role_permissions
                WHERE role_code = ANY(@RoleCodes);
                """,
                new { RoleCodes = roleCodesToCheck.ToArray() },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            foreach (var perm in rolePerms)
            {
                requiredPermissions.Add(perm);
            }
        }

        if (requiredPermissions.Count == 0)
        {
            return Result.Success();
        }

        var actorEffectivePermissions = (await connection.QueryAsync<string>(new CommandDefinition(
                """
                SELECT permission_code
                FROM staff.get_staff_effective_permissions(@ActorStaffId);
                """,
                new { ActorStaffId = actorStaffId },
                transaction: dbTx,
                cancellationToken: cancellationToken)))
            .ToHashSet(StringComparer.Ordinal);

        return requiredPermissions.All(actorEffectivePermissions.Contains)
            ? Result.Success()
            : Result.Failure(DomainError.Forbidden(errorCode));
    }

    public static Task RevokeActiveRefreshTokensAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid staffId,
        DateTimeOffset revokedAt,
        string revokeReason,
        CancellationToken cancellationToken) =>
        connection.ExecuteAsync(new CommandDefinition(
            """
            UPDATE staff.refresh_tokens
            SET revoked_at = @RevokedAt,
                revoke_reason = COALESCE(revoke_reason, @RevokeReason)
            WHERE staff_id = @StaffId
              AND revoked_at IS NULL;
            """,
            new { StaffId = staffId, RevokedAt = revokedAt, RevokeReason = revokeReason },
            transaction: dbTx,
            cancellationToken: cancellationToken));
}
