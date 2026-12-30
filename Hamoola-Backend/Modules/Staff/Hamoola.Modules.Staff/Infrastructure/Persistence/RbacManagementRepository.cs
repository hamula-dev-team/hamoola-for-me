using System.Data;
using System.Data.Common;
using System.Text.Json;
using Dapper;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Application.Features.Staff;
using Hamoola.Modules.Staff.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Npgsql;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

internal sealed class RbacManagementRepository(
    StaffDbContext dbContext,
    IAdminStaffReadRepository readRepository,
    TimeProvider timeProvider) : IRbacManagementRepository
{
    private const string ExecutiveDepartmentCode = "EXECUTIVE";

    private static readonly string[] CoreGovernancePermissions =
        ["staff.view", "staff.manage", "rbac.view", "rbac.manage", "settings.view", "settings.manage", "audit.view"];

    public Task<Result<AdminDepartmentSummaryDto>> CreateDepartmentAsync(
        CreateDepartmentPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            if (string.Equals(request.DepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal))
            {
                return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Forbidden(StaffErrors.RbacDepartmentProtectedLocked));
            }

            var exists = await connection.ExecuteScalarAsync<bool>(new CommandDefinition(
                """
                SELECT EXISTS(
                    SELECT 1 FROM rbac.departments WHERE code = @Code OR name_ar = @NameAr OR name_en = @NameEn
                    UNION ALL
                    SELECT 1 FROM rbac.roles WHERE code = @RoleCode OR name_ar = @RoleNameAr OR name_en = @RoleNameEn
                );
                """,
                new
                {
                    Code = request.DepartmentCode,
                    request.NameAr,
                    request.NameEn,
                    request.RoleCode,
                    RoleNameAr = request.DefaultRoleNameAr,
                    RoleNameEn = request.DefaultRoleNameEn
                },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (exists)
            {
                return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Conflict(StaffErrors.RbacDepartmentDuplicate));
            }

            var permValidation = await ValidateRolePermissionsForDepartmentAsync(
                connection,
                dbTx,
                request.DepartmentCode,
                request.PermissionCodes,
                cancellationToken);
            if (permValidation.IsFailure)
            {
                return Result.Failure<AdminDepartmentSummaryDto>(permValidation.Error);
            }

            // Defer FK until department row exists (roles.department_code -> departments.code) and department -> default role.
            await connection.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO rbac.departments (code, name_ar, name_en, is_active, default_role_code)
                VALUES (@DeptCode, @NameAr, @NameEn, TRUE, 'VERIFICATION_OFFICER');

                INSERT INTO rbac.roles (code, department_code, hierarchy_level, name_ar, name_en, is_system, is_active)
                VALUES (@RoleCode, @DeptCode, 10, @RoleNameAr, @RoleNameEn, FALSE, TRUE);

                UPDATE rbac.departments
                SET default_role_code = @RoleCode
                WHERE code = @DeptCode;
                """,
                new
                {
                    request.RoleCode,
                    RoleNameAr = request.DefaultRoleNameAr,
                    RoleNameEn = request.DefaultRoleNameEn,
                    DeptCode = request.DepartmentCode,
                    request.NameAr,
                    request.NameEn
                },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            foreach (var permCode in request.PermissionCodes)
            {
                await connection.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO rbac.role_permissions (role_code, permission_code, granted_by_staff_id)
                    VALUES (@RoleCode, @PermissionCode, @ActorStaffId);
                    """,
                    new { request.RoleCode, PermissionCode = permCode, request.ActorStaffId },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));
            }

            await InsertRbacAuditAsync(
                connection,
                dbTx,
                request.ActorStaffId,
                "DEPARTMENT_CREATED",
                "departments",
                JsonSerializer.Serialize(new { department_code = request.DepartmentCode, role_code = request.RoleCode, permission_codes = request.PermissionCodes }),
                cancellationToken);

            var allDepts = await readRepository.GetDepartmentsAsync(cancellationToken, request.ActorStaffId);
            var created = allDepts.FirstOrDefault(d => string.Equals(d.Code, request.DepartmentCode, StringComparison.Ordinal));
            return created is null
                ? Result.Failure<AdminDepartmentSummaryDto>(DomainError.NotFound(StaffErrors.RbacDepartmentNotFound))
                : Result.Success(created);
        }, cancellationToken);
    }

    public Task<Result<AdminDepartmentSummaryDto>> UpdateDepartmentAsync(
        UpdateDepartmentPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var current = await connection.QuerySingleOrDefaultAsync<DepartmentTargetRow>(new CommandDefinition(
                """
                SELECT code AS Code,
                       default_role_code AS DefaultRoleCode,
                       is_active AS IsActive,
                       xmin::text AS RowVersion
                FROM rbac.departments
                WHERE code = @Code
                FOR UPDATE;
                """,
                new { Code = request.DepartmentCode },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (current is null)
            {
                return Result.Failure<AdminDepartmentSummaryDto>(DomainError.NotFound(StaffErrors.RbacDepartmentNotFound));
            }

            if (request.RowVersion is not null)
            {
                if (!RowVersionToken.TryParse(request.RowVersion, out var expectedXmin))
                {
                    return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Conflict("Common.Concurrency.InvalidToken"));
                }
                if (!string.Equals(current.RowVersion, RowVersionToken.Format(expectedXmin), StringComparison.Ordinal))
                {
                    return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Conflict(StaffErrors.StaffUpdateAccessConcurrencyConflict));
                }
            }

            if (string.Equals(current.Code, ExecutiveDepartmentCode, StringComparison.Ordinal))
            {
                if (!request.IsActive)
                {
                    return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Forbidden(StaffErrors.RbacDepartmentProtectedLocked));
                }

                try
                {
                    await connection.ExecuteAsync(new CommandDefinition(
                        """
                        UPDATE rbac.departments
                        SET name_ar = @NameAr,
                            name_en = @NameEn,
                            is_active = TRUE
                        WHERE code = @Code;
                        """,
                        new { Code = request.DepartmentCode, request.NameAr, request.NameEn },
                        transaction: dbTx,
                        cancellationToken: cancellationToken));
                }
                catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
                {
                    return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Conflict(StaffErrors.RbacDepartmentDuplicate));
                }

                await InsertRbacAuditAsync(
                    connection,
                    dbTx,
                    request.ActorStaffId,
                    "DEPARTMENT_UPDATED",
                    "departments",
                    JsonSerializer.Serialize(new { department_code = request.DepartmentCode, is_active = true }),
                    cancellationToken);

                var execDepts = await readRepository.GetDepartmentsAsync(cancellationToken, request.ActorStaffId);
                var execUpdated = execDepts.FirstOrDefault(d => string.Equals(d.Code, request.DepartmentCode, StringComparison.Ordinal));
                return execUpdated is null
                    ? Result.Failure<AdminDepartmentSummaryDto>(DomainError.NotFound(StaffErrors.RbacDepartmentNotFound))
                    : Result.Success(execUpdated);
            }

            var permValidation = await ValidateRolePermissionsForDepartmentAsync(
                connection,
                dbTx,
                current.Code,
                request.PermissionCodes,
                cancellationToken);
            if (permValidation.IsFailure)
            {
                return Result.Failure<AdminDepartmentSummaryDto>(permValidation.Error);
            }

            try
            {
                await connection.ExecuteAsync(new CommandDefinition(
                    """
                    UPDATE rbac.departments
                    SET name_ar = @NameAr,
                        name_en = @NameEn,
                        is_active = @IsActive
                    WHERE code = @Code;

                    UPDATE rbac.roles
                    SET name_ar = @RoleNameAr,
                        name_en = @RoleNameEn
                    WHERE code = @DefaultRoleCode;
                    """,
                    new
                    {
                        Code = request.DepartmentCode,
                        request.NameAr,
                        request.NameEn,
                        request.IsActive,
                        RoleNameAr = request.DefaultRoleNameAr,
                        RoleNameEn = request.DefaultRoleNameEn,
                        current.DefaultRoleCode
                    },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
            {
                return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Conflict(StaffErrors.RbacDepartmentDuplicate));
            }

            var permissionsChanged = await SyncRolePermissionsAsync(
                connection,
                dbTx,
                current.DefaultRoleCode,
                request.PermissionCodes,
                request.ActorStaffId,
                cancellationToken);

            var nowUtc = DateTimeOffset.UtcNow;
            if (current.IsActive && !request.IsActive)
            {
                await RevokeDepartmentAffectedStaffRefreshTokensAsync(connection, dbTx, current.Code, nowUtc, cancellationToken);
            }
            else if (permissionsChanged)
            {
                await RevokeRoleAffectedStaffRefreshTokensAsync(connection, dbTx, current.DefaultRoleCode, nowUtc, cancellationToken);
            }

            await InsertRbacAuditAsync(
                connection,
                dbTx,
                request.ActorStaffId,
                "DEPARTMENT_UPDATED",
                "departments",
                JsonSerializer.Serialize(new { department_code = request.DepartmentCode, permission_codes = request.PermissionCodes, is_active = request.IsActive }),
                cancellationToken);

            var allDepts = await readRepository.GetDepartmentsAsync(cancellationToken, request.ActorStaffId);
            var updated = allDepts.FirstOrDefault(d => string.Equals(d.Code, request.DepartmentCode, StringComparison.Ordinal));
            return updated is null
                ? Result.Failure<AdminDepartmentSummaryDto>(DomainError.NotFound(StaffErrors.RbacDepartmentNotFound))
                : Result.Success(updated);
        }, cancellationToken);
    }

    public Task<Result<AdminRoleCatalogDto>> CreateRoleAsync(
        CreateRolePersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            if (string.Equals(request.DepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal) ||
                request.RoleCode is "SUPER_ADMIN" or "ADMIN")
            {
                return Result.Failure<AdminRoleCatalogDto>(DomainError.Forbidden(StaffErrors.RbacRoleProtectedLocked));
            }

            var deptExists = await connection.ExecuteScalarAsync<bool>(new CommandDefinition(
                "SELECT EXISTS(SELECT 1 FROM rbac.departments WHERE code = @Code AND is_active = TRUE);",
                new { Code = request.DepartmentCode },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (!deptExists)
            {
                return Result.Failure<AdminRoleCatalogDto>(DomainError.NotFound(StaffErrors.RbacDepartmentNotFound));
            }

            var duplicate = await connection.ExecuteScalarAsync<bool>(new CommandDefinition(
                "SELECT EXISTS(SELECT 1 FROM rbac.roles WHERE code = @Code OR name_ar = @NameAr OR name_en = @NameEn);",
                new { Code = request.RoleCode, request.NameAr, request.NameEn },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (duplicate)
            {
                return Result.Failure<AdminRoleCatalogDto>(DomainError.Conflict(StaffErrors.RbacRoleDuplicate));
            }

            var permValidation = await ValidateRolePermissionsForDepartmentAsync(
                connection,
                dbTx,
                request.DepartmentCode,
                request.PermissionCodes,
                cancellationToken);
            if (permValidation.IsFailure)
            {
                return Result.Failure<AdminRoleCatalogDto>(permValidation.Error);
            }

            await connection.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO rbac.roles (code, department_code, hierarchy_level, name_ar, name_en, is_system, is_active)
                VALUES (@RoleCode, @DepartmentCode, 10, @NameAr, @NameEn, FALSE, TRUE);
                """,
                new { request.RoleCode, request.DepartmentCode, request.NameAr, request.NameEn },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            foreach (var permCode in request.PermissionCodes)
            {
                await connection.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO rbac.role_permissions (role_code, permission_code, granted_by_staff_id)
                    VALUES (@RoleCode, @PermissionCode, @ActorStaffId);
                    """,
                    new { request.RoleCode, PermissionCode = permCode, request.ActorStaffId },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));
            }

            await InsertRbacAuditAsync(
                connection,
                dbTx,
                request.ActorStaffId,
                "ROLE_CREATED",
                "roles",
                JsonSerializer.Serialize(new { role_code = request.RoleCode, department_code = request.DepartmentCode, permission_codes = request.PermissionCodes }),
                cancellationToken);

            var allRoles = await readRepository.GetRolesAsync(cancellationToken, request.ActorStaffId);
            var created = allRoles.FirstOrDefault(r => string.Equals(r.Code, request.RoleCode, StringComparison.Ordinal));
            return created is null
                ? Result.Failure<AdminRoleCatalogDto>(DomainError.NotFound(StaffErrors.RbacRoleNotFound))
                : Result.Success(created);
        }, cancellationToken);
    }

    public Task<Result<AdminRoleCatalogDto>> UpdateRoleAsync(
        UpdateRolePersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var current = await connection.QuerySingleOrDefaultAsync<RoleTargetRow>(new CommandDefinition(
                """
                SELECT code AS Code,
                       department_code AS DepartmentCode,
                       is_system AS IsSystem,
                       is_active AS IsActive,
                       xmin::text AS RowVersion
                FROM rbac.roles
                WHERE code = @Code
                FOR UPDATE;
                """,
                new { Code = request.RoleCode },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (current is null)
            {
                return Result.Failure<AdminRoleCatalogDto>(DomainError.NotFound(StaffErrors.RbacRoleNotFound));
            }

            if (request.RowVersion is not null)
            {
                if (!RowVersionToken.TryParse(request.RowVersion, out var expectedXmin))
                {
                    return Result.Failure<AdminRoleCatalogDto>(DomainError.Conflict("Common.Concurrency.InvalidToken"));
                }
                if (!string.Equals(current.RowVersion, RowVersionToken.Format(expectedXmin), StringComparison.Ordinal))
                {
                    return Result.Failure<AdminRoleCatalogDto>(DomainError.Conflict(StaffErrors.StaffUpdateAccessConcurrencyConflict));
                }
            }

            if (string.Equals(current.Code, "SUPER_ADMIN", StringComparison.Ordinal))
            {
                return Result.Failure<AdminRoleCatalogDto>(DomainError.Forbidden(StaffErrors.RbacRoleProtectedLocked));
            }

            if (current.IsSystem && !request.IsActive)
            {
                return Result.Failure<AdminRoleCatalogDto>(DomainError.Forbidden(StaffErrors.RbacRoleProtectedLocked));
            }

            var permValidation = await ValidateRolePermissionsForDepartmentAsync(
                connection,
                dbTx,
                current.DepartmentCode,
                request.PermissionCodes,
                cancellationToken);
            if (permValidation.IsFailure)
            {
                return Result.Failure<AdminRoleCatalogDto>(permValidation.Error);
            }

            try
            {
                await connection.ExecuteAsync(new CommandDefinition(
                    """
                    UPDATE rbac.roles
                    SET name_ar = @NameAr,
                        name_en = @NameEn,
                        is_active = CASE WHEN is_system THEN TRUE ELSE @IsActive END
                    WHERE code = @Code;
                    """,
                    new
                    {
                        Code = current.Code,
                        request.NameAr,
                        request.NameEn,
                        request.IsActive
                    },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));
            }
            catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
            {
                return Result.Failure<AdminRoleCatalogDto>(DomainError.Conflict(StaffErrors.RbacRoleDuplicate));
            }

            var permissionsChanged = await SyncRolePermissionsAsync(
                connection,
                dbTx,
                current.Code,
                request.PermissionCodes,
                request.ActorStaffId,
                cancellationToken);

            var effectiveActive = current.IsSystem || request.IsActive;
            if ((current.IsActive && !effectiveActive) || permissionsChanged)
            {
                await RevokeRoleAffectedStaffRefreshTokensAsync(connection, dbTx, current.Code, DateTimeOffset.UtcNow, cancellationToken);
            }

            await InsertRbacAuditAsync(
                connection,
                dbTx,
                request.ActorStaffId,
                "ROLE_UPDATED",
                "roles",
                JsonSerializer.Serialize(new { role_code = current.Code, department_code = current.DepartmentCode, permission_codes = request.PermissionCodes, is_active = current.IsSystem || request.IsActive }),
                cancellationToken);

            var allRoles = await readRepository.GetRolesAsync(cancellationToken, request.ActorStaffId);
            var updated = allRoles.FirstOrDefault(r => string.Equals(r.Code, current.Code, StringComparison.Ordinal));
            return updated is null
                ? Result.Failure<AdminRoleCatalogDto>(DomainError.NotFound(StaffErrors.RbacRoleNotFound))
                : Result.Success(updated);
        }, cancellationToken);
    }

    public Task<Result<AdminPermissionCatalogDto>> UpdatePermissionAsync(
        UpdatePermissionPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        return ExecuteInTransactionAsync(async (connection, dbTx) =>
        {
            var current = await connection.QuerySingleOrDefaultAsync<PermissionTargetRow>(new CommandDefinition(
                """
                SELECT department_code AS DepartmentCode,
                       is_active AS IsActive,
                       xmin::text AS RowVersion
                FROM rbac.permissions
                WHERE code = @Code
                FOR UPDATE;
                """,
                new { Code = request.PermissionCode },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (current is null)
            {
                return Result.Failure<AdminPermissionCatalogDto>(DomainError.NotFound(StaffErrors.RbacPermissionNotFound));
            }

            if (!RowVersionToken.TryParse(request.RowVersion, out var expectedXmin))
            {
                return Result.Failure<AdminPermissionCatalogDto>(DomainError.Conflict("Common.Concurrency.InvalidToken"));
            }

            if (!RowVersionToken.TryParse(current.RowVersion, out var currentXmin) ||
                currentXmin != expectedXmin)
            {
                return Result.Failure<AdminPermissionCatalogDto>(DomainError.Conflict("Common.Concurrency.Conflict"));
            }

            var isCurrentlyExecutive = string.Equals(current.DepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal);
            var isTargetExecutive = string.Equals(request.DepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal);
            if (isCurrentlyExecutive != isTargetExecutive)
            {
                return Result.Failure<AdminPermissionCatalogDto>(DomainError.Forbidden(StaffErrors.RbacExecutivePermissionIsolated));
            }

            if (CoreGovernancePermissions.Contains(request.PermissionCode, StringComparer.Ordinal) &&
                request.PermissionCode is "staff.view" or "staff.manage" or "rbac.view" or "rbac.manage" &&
                !request.IsActive)
            {
                return Result.Failure<AdminPermissionCatalogDto>(DomainError.Forbidden(StaffErrors.RbacPermissionCoreProtected));
            }

            var deptExists = await connection.ExecuteScalarAsync<bool>(new CommandDefinition(
                "SELECT EXISTS(SELECT 1 FROM rbac.departments WHERE code = @DeptCode);",
                new { DeptCode = request.DepartmentCode },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (!deptExists)
            {
                return Result.Failure<AdminPermissionCatalogDto>(DomainError.Validation(StaffErrors.RbacPermissionInvalidInput));
            }

            var updated = await connection.QuerySingleAsync<AdminPermissionCatalogDto>(new CommandDefinition(
                """
                UPDATE rbac.permissions
                SET name_ar = @NameAr,
                    name_en = @NameEn,
                    department_code = @DepartmentCode,
                    is_active = @IsActive
                WHERE code = @Code
                RETURNING code AS Code,
                          department_code AS DepartmentCode,
                          name_ar AS NameAr,
                          name_en AS NameEn,
                          description_ar AS DescriptionAr,
                          description_en AS DescriptionEn,
                          is_active AS IsActive,
                          xmin::text AS RowVersion;
                """,
                new
                {
                    Code = request.PermissionCode,
                    request.NameAr,
                    request.NameEn,
                    request.DepartmentCode,
                    request.IsActive
                },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (current.IsActive != request.IsActive)
            {
                await RevokeAffectedStaffRefreshTokensAsync(
                    connection,
                    dbTx,
                    request.PermissionCode,
                    timeProvider.GetUtcNow(),
                    cancellationToken);
            }

            await InsertRbacAuditAsync(
                connection,
                dbTx,
                request.ActorStaffId,
                "PERMISSION_UPDATED",
                "permissions",
                JsonSerializer.Serialize(new { permission_code = request.PermissionCode, department_code = request.DepartmentCode, is_active = request.IsActive }),
                cancellationToken);

            return Result.Success(updated);
        }, cancellationToken);
    }

    private static async Task<Result> ValidateRolePermissionsForDepartmentAsync(
        DbConnection connection,
        DbTransaction dbTx,
        string targetDepartmentCode,
        IReadOnlyList<string> permissionCodes,
        CancellationToken cancellationToken)
    {
        if (permissionCodes.Count == 0)
        {
            return Result.Success();
        }

        var foundPermissions = (await connection.QueryAsync<PermissionDepartmentRow>(new CommandDefinition(
            """
            SELECT code AS Code, department_code AS DepartmentCode
            FROM rbac.permissions
            WHERE code = ANY(@Codes) AND is_active = TRUE;
            """,
            new { Codes = permissionCodes.ToArray() },
            transaction: dbTx,
            cancellationToken: cancellationToken))).ToDictionary(p => p.Code, p => p.DepartmentCode, StringComparer.Ordinal);

        if (foundPermissions.Count != permissionCodes.Count)
        {
            return Result.Failure(DomainError.Validation(StaffErrors.StaffUpdateAccessInvalidOrInactivePermission));
        }

        if (!string.Equals(targetDepartmentCode, ExecutiveDepartmentCode, StringComparison.Ordinal))
        {
            foreach (var perm in foundPermissions)
            {
                if (string.Equals(perm.Value, ExecutiveDepartmentCode, StringComparison.Ordinal))
                {
                    return Result.Failure(DomainError.Forbidden(StaffErrors.RbacExecutivePermissionIsolated));
                }
            }
        }
        else
        {
            foreach (var perm in foundPermissions)
            {
                if (!string.Equals(perm.Value, ExecutiveDepartmentCode, StringComparison.Ordinal) ||
                    perm.Key is "rbac.view" or "rbac.manage")
                {
                    return Result.Failure(DomainError.Forbidden(StaffErrors.RbacExecutivePermissionIsolated));
                }
            }
        }

        return Result.Success();
    }

    private static async Task<bool> SyncRolePermissionsAsync(
        DbConnection connection,
        DbTransaction dbTx,
        string roleCode,
        IReadOnlyList<string> desiredPermissions,
        Guid actorStaffId,
        CancellationToken cancellationToken)
    {
        var currentPerms = (await connection.QueryAsync<string>(new CommandDefinition(
            "SELECT permission_code FROM rbac.role_permissions WHERE role_code = @RoleCode FOR UPDATE;",
            new { RoleCode = roleCode },
            transaction: dbTx,
            cancellationToken: cancellationToken))).ToHashSet(StringComparer.Ordinal);

        var toRemove = currentPerms.Where(p => !desiredPermissions.Contains(p, StringComparer.Ordinal)).ToArray();
        var toAdd = desiredPermissions.Where(p => !currentPerms.Contains(p)).ToArray();

        if (toRemove.Length > 0)
        {
            await connection.ExecuteAsync(new CommandDefinition(
                "DELETE FROM rbac.role_permissions WHERE role_code = @RoleCode AND permission_code = ANY(@Codes);",
                new { RoleCode = roleCode, Codes = toRemove },
                transaction: dbTx,
                cancellationToken: cancellationToken));
        }

        foreach (var permCode in toAdd)
        {
            await connection.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO rbac.role_permissions (role_code, permission_code, granted_by_staff_id)
                VALUES (@RoleCode, @PermissionCode, @ActorStaffId);
                """,
                new { RoleCode = roleCode, PermissionCode = permCode, ActorStaffId = actorStaffId },
                transaction: dbTx,
                cancellationToken: cancellationToken));
        }

        return toRemove.Length > 0 || toAdd.Length > 0;
    }

    private static Task InsertRbacAuditAsync(
        DbConnection connection,
        DbTransaction dbTx,
        Guid actorStaffId,
        string actionCode,
        string targetTable,
        string metadataJson,
        CancellationToken cancellationToken) =>
        StaffAuditLogSql.InsertAsync(
            connection,
            dbTx,
            new StaffSqlAuditEntry(
                actorStaffId,
                "rbac.manage",
                actionCode,
                "rbac",
                targetTable,
                null,
                null,
                metadataJson),
            cancellationToken);

    private Task<Result<T>> ExecuteInTransactionAsync<T>(
        Func<DbConnection, DbTransaction, Task<Result<T>>> action,
        CancellationToken cancellationToken) =>
        StaffDbTransactionHelper.ExecuteResultAsync(dbContext, action, cancellationToken);

    private static async Task RevokeAffectedStaffRefreshTokensAsync(
        DbConnection connection,
        DbTransaction dbTx,
        string permissionCode,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await connection.ExecuteAsync(new CommandDefinition(
            """
            WITH affected_staff AS (
                SELECT DISTINCT affected.staff_id
                FROM (
                    SELECT er.staff_id
                    FROM staff.employee_roles er
                    JOIN rbac.role_permissions rp ON rp.role_code = er.role_code
                    WHERE rp.permission_code = @PermissionCode
                      AND er.assignment_status = 'ACTIVE'
                    UNION
                    SELECT ep.staff_id
                    FROM staff.employee_permissions ep
                    WHERE ep.permission_code = @PermissionCode
                      AND ep.assignment_status = 'ACTIVE'
                      AND ep.effect = 'ALLOW'
                ) affected
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM staff.employee_roles sr
                    WHERE sr.staff_id = affected.staff_id
                      AND sr.role_code = 'SUPER_ADMIN'
                      AND sr.assignment_status = 'ACTIVE'
                )
            ),
            bumped AS (
                UPDATE staff.employees e
                SET token_version = e.token_version + 1
                FROM affected_staff a
                WHERE e.id = a.staff_id
            )
            UPDATE staff.refresh_tokens rt
            SET revoked_at = @NowUtc,
                revoke_reason = COALESCE(rt.revoke_reason, 'PERMISSION_UPDATED')
            FROM affected_staff a
            WHERE rt.staff_id = a.staff_id
              AND rt.revoked_at IS NULL;
            """,
            new { PermissionCode = permissionCode, NowUtc = nowUtc },
            transaction: dbTx,
            cancellationToken: cancellationToken));

        await InsertRbacOutboxAsync(
            connection,
            dbTx,
            "staff.rbac.changed",
            "PERMISSION_UPDATED",
            JsonSerializer.Serialize(new { permissionCode }),
            nowUtc,
            cancellationToken);
    }

    private static async Task RevokeRoleAffectedStaffRefreshTokensAsync(
        DbConnection connection,
        DbTransaction dbTx,
        string roleCode,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await connection.ExecuteAsync(new CommandDefinition(
            """
            WITH affected_staff AS (
                SELECT DISTINCT er.staff_id
                FROM staff.employee_roles er
                WHERE er.role_code = @RoleCode
                  AND er.assignment_status = 'ACTIVE'
                  AND NOT EXISTS (
                      SELECT 1
                      FROM staff.employee_roles sr
                      WHERE sr.staff_id = er.staff_id
                        AND sr.role_code = 'SUPER_ADMIN'
                        AND sr.assignment_status = 'ACTIVE'
                  )
            ),
            bumped AS (
                UPDATE staff.employees e
                SET token_version = e.token_version + 1
                FROM affected_staff a
                WHERE e.id = a.staff_id
            )
            UPDATE staff.refresh_tokens rt
            SET revoked_at = @NowUtc,
                revoke_reason = COALESCE(rt.revoke_reason, 'ROLE_UPDATED')
            FROM affected_staff a
            WHERE rt.staff_id = a.staff_id
              AND rt.revoked_at IS NULL;
            """,
            new { RoleCode = roleCode, NowUtc = nowUtc },
            transaction: dbTx,
            cancellationToken: cancellationToken));

        await InsertRbacOutboxAsync(
            connection,
            dbTx,
            "staff.rbac.changed",
            "ROLE_UPDATED",
            JsonSerializer.Serialize(new { roleCode }),
            nowUtc,
            cancellationToken);
    }

    private static async Task RevokeDepartmentAffectedStaffRefreshTokensAsync(
        DbConnection connection,
        DbTransaction dbTx,
        string departmentCode,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await connection.ExecuteAsync(new CommandDefinition(
            """
            WITH affected_staff AS (
                SELECT e.id AS staff_id
                FROM staff.employees e
                WHERE e.department_code = @DepartmentCode
                  AND e.is_system_protected = FALSE
            ),
            bumped AS (
                UPDATE staff.employees e
                SET token_version = e.token_version + 1
                FROM affected_staff a
                WHERE e.id = a.staff_id
            )
            UPDATE staff.refresh_tokens rt
            SET revoked_at = @NowUtc,
                revoke_reason = COALESCE(rt.revoke_reason, 'DEPARTMENT_DEACTIVATED')
            FROM affected_staff a
            WHERE rt.staff_id = a.staff_id
              AND rt.revoked_at IS NULL;
            """,
            new { DepartmentCode = departmentCode, NowUtc = nowUtc },
            transaction: dbTx,
            cancellationToken: cancellationToken));

        await InsertRbacOutboxAsync(
            connection,
            dbTx,
            "staff.rbac.changed",
            "DEPARTMENT_DEACTIVATED",
            JsonSerializer.Serialize(new { departmentCode }),
            nowUtc,
            cancellationToken);
    }

    private static Task InsertRbacOutboxAsync(
        DbConnection connection,
        DbTransaction dbTx,
        string eventType,
        string sourceOperationType,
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
                SourceOperationId = Guid.Empty,
                PayloadJson = payloadJson,
                NowUtc = nowUtc
            },
            transaction: dbTx,
            cancellationToken: cancellationToken));

    private sealed record DepartmentTargetRow(string Code, string DefaultRoleCode, bool IsActive, string RowVersion);

    private sealed record RoleTargetRow(string Code, string DepartmentCode, bool IsSystem, bool IsActive, string RowVersion);

    private sealed record PermissionDepartmentRow(string Code, string DepartmentCode);

    private sealed record PermissionTargetRow(string DepartmentCode, bool IsActive, string RowVersion);
}
