using System.Data;
using System.Globalization;
using Dapper;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Application.Features.Staff;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

internal sealed class AdminStaffReadRepository(StaffDbContext dbContext)
    : IAdminStaffReadRepository, IStaffSummaryReader
{
    public async Task<IReadOnlyList<AdminDepartmentSummaryDto>> GetDepartmentsAsync(
        CancellationToken cancellationToken,
        Guid? actorStaffId = null)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var dbTx = dbContext.Database.CurrentTransaction?.GetDbTransaction();
            var actorScope = await ResolveActorScopeAsync(connection, dbTx, actorStaffId, cancellationToken);

            var rows = await connection.QueryAsync<AdminDepartmentSummaryDto>(
                new CommandDefinition(
                    """
                    SELECT d.code AS Code,
                           d.name_ar AS NameAr,
                           d.name_en AS NameEn,
                           d.description_ar AS DescriptionAr,
                           d.description_en AS DescriptionEn,
                           d.is_active AS IsActive,
                           d.default_role_code AS DefaultRoleCode,
                           dr.name_ar AS DefaultRoleNameAr,
                           dr.name_en AS DefaultRoleNameEn,
                           COALESCE(COUNT(s.id) FILTER (
                               WHERE @IsSuperAdmin = TRUE
                                  OR (s.is_system_protected = FALSE
                                      AND s.department_code <> 'EXECUTIVE'
                                      AND staff.get_staff_hierarchy_level(s.id) < @ActorLevel)
                           ), 0)::int AS StaffCount,
                           COALESCE(COUNT(s.id) FILTER (
                               WHERE s.employment_status = 'ACTIVE'
                                 AND (@IsSuperAdmin = TRUE
                                      OR (s.is_system_protected = FALSE
                                          AND s.department_code <> 'EXECUTIVE'
                                          AND staff.get_staff_hierarchy_level(s.id) < @ActorLevel))
                           ), 0)::int AS ActiveStaffCount,
                           d.xmin::text AS RowVersion
                    FROM rbac.departments d
                    JOIN rbac.roles dr ON dr.code = d.default_role_code
                    LEFT JOIN staff.employees s ON s.department_code = d.code
                    WHERE (@IsSuperAdmin = TRUE OR d.code <> 'EXECUTIVE')
                    GROUP BY d.code, d.name_ar, d.name_en, d.description_ar, d.description_en, d.is_active, d.default_role_code, dr.name_ar, dr.name_en, d.xmin
                    ORDER BY d.code;
                    """,
                    new { actorScope.IsSuperAdmin, actorScope.ActorLevel },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));

            return rows.AsList();
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    public async Task<IReadOnlyList<AdminRoleCatalogDto>> GetRolesAsync(
        CancellationToken cancellationToken,
        Guid? actorStaffId = null)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var dbTx = dbContext.Database.CurrentTransaction?.GetDbTransaction();
            var actorScope = await ResolveActorScopeAsync(connection, dbTx, actorStaffId, cancellationToken);

            var roles = (await connection.QueryAsync<RoleRow>(
                new CommandDefinition(
                    """
                    SELECT code AS Code,
                           department_code AS DepartmentCode,
                           hierarchy_level::int AS HierarchyLevel,
                           name_ar AS NameAr,
                           name_en AS NameEn,
                           description_ar AS DescriptionAr,
                           description_en AS DescriptionEn,
                           is_system AS IsSystem,
                           is_active AS IsActive,
                           xmin::text AS RowVersion
                    FROM rbac.roles
                    WHERE (@IsSuperAdmin = TRUE OR (department_code <> 'EXECUTIVE' AND hierarchy_level < @ActorLevel))
                    ORDER BY hierarchy_level DESC, department_code, is_system DESC, code;
                    """,
                    new { actorScope.IsSuperAdmin, actorScope.ActorLevel },
                    transaction: dbTx,
                    cancellationToken: cancellationToken))).AsList();

            var rolePermPairs = await connection.QueryAsync<RolePermissionRow>(
                new CommandDefinition(
                    """
                    SELECT arp.role_code AS RoleCode,
                           arp.permission_code AS PermissionCode
                    FROM rbac.role_permissions arp
                    JOIN rbac.permissions ap ON ap.code = arp.permission_code
                    WHERE ap.is_active = TRUE
                      AND (@IsSuperAdmin = TRUE OR ap.department_code <> 'EXECUTIVE')
                    ORDER BY arp.role_code, arp.permission_code;
                    """,
                    new { actorScope.IsSuperAdmin },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));

            var map = new Dictionary<string, List<string>>(StringComparer.Ordinal);
            foreach (var pair in rolePermPairs)
            {
                if (!map.TryGetValue(pair.RoleCode, out var list))
                {
                    list = [];
                    map[pair.RoleCode] = list;
                }

                list.Add(pair.PermissionCode);
            }

            return roles
                .Select(r => new AdminRoleCatalogDto(
                    r.Code,
                    r.NameAr,
                    r.NameEn,
                    r.DescriptionAr,
                    r.DescriptionEn,
                    r.IsSystem,
                    r.IsActive,
                    map.TryGetValue(r.Code, out var perms) ? perms : [],
                    r.DepartmentCode,
                    r.HierarchyLevel,
                    r.RowVersion))
                .ToList();
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    public async Task<AdminPermissionsCatalogResponse> GetPermissionsCatalogAsync(
        CancellationToken cancellationToken,
        Guid? actorStaffId = null)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var dbTx = dbContext.Database.CurrentTransaction?.GetDbTransaction();
            var actorScope = await ResolveActorScopeAsync(connection, dbTx, actorStaffId, cancellationToken);

            var permissions = (await connection.QueryAsync<AdminPermissionCatalogDto>(
                new CommandDefinition(
                    """
                    SELECT code AS Code,
                           department_code AS DepartmentCode,
                           name_ar AS NameAr,
                           name_en AS NameEn,
                           description_ar AS DescriptionAr,
                           description_en AS DescriptionEn,
                           is_active AS IsActive,
                           xmin::text AS RowVersion
                    FROM rbac.permissions
                    WHERE (@IsSuperAdmin = TRUE OR department_code <> 'EXECUTIVE')
                    ORDER BY department_code, code;
                    """,
                    new { actorScope.IsSuperAdmin },
                    transaction: dbTx,
                    cancellationToken: cancellationToken))).AsList();

            IReadOnlyList<AdminPermissionDependencyDto> dependencies = [];

            return new AdminPermissionsCatalogResponse(permissions, dependencies);
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    public async Task<StaffDirectoryReadResult> GetStaffDirectoryAsync(
        string? departmentCode,
        string? employmentStatus,
        string? search,
        int page,
        int pageSize,
        CancellationToken cancellationToken,
        Guid? actorStaffId = null)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var dbTx = dbContext.Database.CurrentTransaction?.GetDbTransaction();
            var actorScope = await ResolveActorScopeAsync(connection, dbTx, actorStaffId, cancellationToken);
            var searchPattern = string.IsNullOrEmpty(search) ? null : $"%{EscapeLikePattern(search)}%";
            var offset = (page - 1) * pageSize;
            var queryParams = new
            {
                DepartmentCode = departmentCode,
                EmploymentStatus = employmentStatus,
                SearchPattern = searchPattern,
                actorScope.IsSuperAdmin,
                actorScope.ActorLevel,
                PageSize = pageSize,
                Offset = offset
            };

            var statusCounts = await connection.QuerySingleAsync<StaffDirectoryStatusCountsDto>(
                new CommandDefinition(
                    """
                    SELECT COUNT(*)::int AS All,
                           COUNT(*) FILTER (WHERE s.employment_status = 'ACTIVE')::int AS Active,
                           COUNT(*) FILTER (WHERE s.employment_status = 'ON_LEAVE')::int AS OnLeave,
                           COUNT(*) FILTER (WHERE s.employment_status = 'SUSPENDED')::int AS Suspended,
                           COUNT(*) FILTER (WHERE s.employment_status = 'TERMINATED')::int AS Terminated
                    FROM staff.employees s
                    JOIN rbac.departments d ON d.code = s.department_code
                    WHERE (@DepartmentCode IS NULL OR s.department_code = @DepartmentCode)
                      AND (@SearchPattern IS NULL
                           OR s.employee_code ILIKE @SearchPattern ESCAPE '\'
                           OR s.full_name_ar ILIKE @SearchPattern ESCAPE '\'
                           OR s.full_name_en ILIKE @SearchPattern ESCAPE '\'
                           OR s.email ILIKE @SearchPattern ESCAPE '\')
                      AND (
                           @IsSuperAdmin = TRUE
                           OR (
                               s.is_system_protected = FALSE
                               AND s.department_code <> 'EXECUTIVE'
                               AND staff.get_staff_hierarchy_level(s.id) < @ActorLevel
                           )
                      );
                    """,
                    queryParams,
                    transaction: dbTx,
                    cancellationToken: cancellationToken));

            var departmentCountRows = await connection.QueryAsync<StaffDepartmentCountRow>(
                new CommandDefinition(
                    """
                    SELECT s.department_code AS DepartmentCode,
                           COUNT(*)::int AS Count
                    FROM staff.employees s
                    JOIN rbac.departments d ON d.code = s.department_code
                    WHERE (@EmploymentStatus IS NULL OR s.employment_status = @EmploymentStatus)
                      AND (@SearchPattern IS NULL
                           OR s.employee_code ILIKE @SearchPattern ESCAPE '\'
                           OR s.full_name_ar ILIKE @SearchPattern ESCAPE '\'
                           OR s.full_name_en ILIKE @SearchPattern ESCAPE '\'
                           OR s.email ILIKE @SearchPattern ESCAPE '\')
                      AND (
                           @IsSuperAdmin = TRUE
                           OR (
                               s.is_system_protected = FALSE
                               AND s.department_code <> 'EXECUTIVE'
                               AND staff.get_staff_hierarchy_level(s.id) < @ActorLevel
                           )
                      )
                    GROUP BY s.department_code;
                    """,
                    queryParams,
                    transaction: dbTx,
                    cancellationToken: cancellationToken));

            var departmentCounts = departmentCountRows
                .ToDictionary(r => r.DepartmentCode, r => r.Count, StringComparer.Ordinal);

            var totalCount = string.IsNullOrEmpty(employmentStatus)
                ? statusCounts.All
                : await connection.ExecuteScalarAsync<int>(
                    new CommandDefinition(
                        """
                        SELECT COUNT(*)::int
                        FROM staff.employees s
                        JOIN rbac.departments d ON d.code = s.department_code
                        WHERE (@DepartmentCode IS NULL OR s.department_code = @DepartmentCode)
                          AND (@EmploymentStatus IS NULL OR s.employment_status = @EmploymentStatus)
                          AND (@SearchPattern IS NULL
                               OR s.employee_code ILIKE @SearchPattern ESCAPE '\'
                               OR s.full_name_ar ILIKE @SearchPattern ESCAPE '\'
                               OR s.full_name_en ILIKE @SearchPattern ESCAPE '\'
                               OR s.email ILIKE @SearchPattern ESCAPE '\')
                          AND (
                               @IsSuperAdmin = TRUE
                               OR (
                                   s.is_system_protected = FALSE
                                   AND s.department_code <> 'EXECUTIVE'
                                   AND staff.get_staff_hierarchy_level(s.id) < @ActorLevel
                               )
                          );
                        """,
                        queryParams,
                        transaction: dbTx,
                        cancellationToken: cancellationToken));

            if (totalCount == 0)
            {
                return new StaffDirectoryReadResult([], 0, statusCounts, departmentCounts);
            }

            var staffRows = (await connection.QueryAsync<StaffDirectoryRow>(
                new CommandDefinition(
                    """
                    SELECT s.id AS Id,
                           s.employee_code AS EmployeeCode,
                           s.full_name_ar AS FullNameAr,
                           s.full_name_en AS FullNameEn,
                           s.email AS Email,
                           s.department_code AS DepartmentCode,
                           d.name_ar AS DepartmentNameAr,
                           d.name_en AS DepartmentNameEn,
                           s.employment_status AS EmploymentStatus,
                           s.is_system_protected AS IsSystemProtected,
                           to_char(s.hired_at, 'YYYY-MM-DD') AS HiredAtText,
                           s.last_login_at AS LastLoginAt,
                           staff.get_staff_hierarchy_level(s.id)::int AS HierarchyLevel
                    FROM staff.employees s
                    JOIN rbac.departments d ON d.code = s.department_code
                    WHERE (@DepartmentCode IS NULL OR s.department_code = @DepartmentCode)
                      AND (@EmploymentStatus IS NULL OR s.employment_status = @EmploymentStatus)
                      AND (@SearchPattern IS NULL
                           OR s.employee_code ILIKE @SearchPattern ESCAPE '\'
                           OR s.full_name_ar ILIKE @SearchPattern ESCAPE '\'
                           OR s.full_name_en ILIKE @SearchPattern ESCAPE '\'
                           OR s.email ILIKE @SearchPattern ESCAPE '\')
                      AND (
                           @IsSuperAdmin = TRUE
                           OR (
                               s.is_system_protected = FALSE
                               AND s.department_code <> 'EXECUTIVE'
                               AND staff.get_staff_hierarchy_level(s.id) < @ActorLevel
                           )
                      )
                    ORDER BY s.is_system_protected DESC, staff.get_staff_hierarchy_level(s.id) DESC, s.employee_code ASC
                    LIMIT @PageSize OFFSET @Offset;
                    """,
                    queryParams,
                    transaction: dbTx,
                    cancellationToken: cancellationToken))).AsList();

            if (staffRows.Count == 0)
            {
                return new StaffDirectoryReadResult([], totalCount, statusCounts, departmentCounts);
            }

            var staffIds = staffRows.Select(r => r.Id).ToArray();
            var roleRows = await connection.QueryAsync<StaffActiveRoleCodeRow>(
                new CommandDefinition(
                    """
                    SELECT asr.staff_id AS StaffId,
                           asr.role_code AS RoleCode
                    FROM staff.employee_roles asr
                    JOIN rbac.roles ar ON ar.code = asr.role_code
                    WHERE asr.staff_id = ANY(@StaffIds)
                      AND asr.assignment_status = 'ACTIVE'
                      AND ar.is_active = TRUE
                    ORDER BY asr.role_code;
                    """,
                    new { StaffIds = staffIds },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));

            var roleMap = new Dictionary<Guid, List<string>>();
            foreach (var roleRow in roleRows)
            {
                if (!roleMap.TryGetValue(roleRow.StaffId, out var list))
                {
                    list = [];
                    roleMap[roleRow.StaffId] = list;
                }

                list.Add(roleRow.RoleCode);
            }

            var items = staffRows
                .Select(s => new AdminStaffDirectoryItemDto(
                    s.Id,
                    s.EmployeeCode,
                    s.FullNameAr,
                    s.FullNameEn,
                    s.Email,
                    s.DepartmentCode,
                    s.DepartmentNameAr,
                    s.DepartmentNameEn,
                    s.EmploymentStatus,
                    s.IsSystemProtected,
                    DateOnly.ParseExact(s.HiredAtText, "yyyy-MM-dd", CultureInfo.InvariantCulture),
                    ToUtcOffset(s.LastLoginAt),
                    roleMap.TryGetValue(s.Id, out var roles) ? roles : [],
                    s.HierarchyLevel))
                .ToList();

            return new StaffDirectoryReadResult(items, totalCount, statusCounts, departmentCounts);
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    public async Task<AdminStaffDetailDto?> GetStaffDetailByIdAsync(
        Guid staffId,
        CancellationToken cancellationToken,
        Guid? actorStaffId = null)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var dbTx = dbContext.Database.CurrentTransaction?.GetDbTransaction();
            var actorScope = await ResolveActorScopeAsync(connection, dbTx, actorStaffId, cancellationToken);

            var staffRow = await connection.QueryFirstOrDefaultAsync<StaffDetailRow>(
                new CommandDefinition(
                    """
                    SELECT s.id AS Id,
                           s.employee_code AS EmployeeCode,
                           s.full_name_ar AS FullNameAr,
                           s.full_name_en AS FullNameEn,
                           s.email AS Email,
                           s.department_code AS DepartmentCode,
                           d.name_ar AS DepartmentNameAr,
                           d.name_en AS DepartmentNameEn,
                           s.employment_status AS EmploymentStatus,
                           s.status_reason AS StatusReason,
                           to_char(s.hired_at, 'YYYY-MM-DD') AS HiredAtText,
                           s.is_system_protected AS IsSystemProtected,
                           s.failed_login_attempts AS FailedLoginAttempts,
                           s.locked_until AS LockedUntil,
                           s.last_login_at AS LastLoginAt,
                           s.password_updated_at AS PasswordUpdatedAt,
                           s.password_updated_by_staff_id AS PasswordUpdatedByStaffId,
                           pw_actor.employee_code AS PasswordUpdatedByEmployeeCode,
                           pw_actor.full_name_ar AS PasswordUpdatedByNameAr,
                           pw_actor.full_name_en AS PasswordUpdatedByNameEn,
                           s.created_at AS CreatedAt,
                           s.updated_at AS UpdatedAt,
                           s.xmin::text AS RowVersion,
                           staff.get_staff_hierarchy_level(s.id)::int AS TargetHierarchyLevel
                    FROM staff.employees s
                    JOIN rbac.departments d ON d.code = s.department_code
                    LEFT JOIN staff.employees pw_actor ON pw_actor.id = s.password_updated_by_staff_id
                    WHERE s.id = @StaffId;
                    """,
                    new { StaffId = staffId },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));

            if (staffRow is null)
            {
                return null;
            }

            if (!actorScope.IsSuperAdmin &&
                (staffRow.IsSystemProtected ||
                 string.Equals(staffRow.DepartmentCode, "EXECUTIVE", StringComparison.Ordinal) ||
                 staffRow.TargetHierarchyLevel >= actorScope.ActorLevel))
            {
                return null;
            }

            var activeRoles = (await connection.QueryAsync<StaffRoleAssignmentRow>(
                new CommandDefinition(
                    """
                    SELECT asr.role_code AS RoleCode,
                           ar.name_ar AS RoleNameAr,
                           ar.name_en AS RoleNameEn,
                           asr.assignment_status AS AssignmentStatus,
                           asr.assigned_by_staff_id AS AssignedByStaffId,
                           actor.employee_code AS AssignedByEmployeeCode,
                           actor.full_name_ar AS AssignedByNameAr,
                           actor.full_name_en AS AssignedByNameEn,
                           asr.assigned_at AS AssignedAt
                    FROM staff.employee_roles asr
                    JOIN rbac.roles ar ON ar.code = asr.role_code
                    LEFT JOIN staff.employees actor ON actor.id = asr.assigned_by_staff_id
                    WHERE asr.staff_id = @StaffId
                      AND asr.assignment_status = 'ACTIVE'
                    ORDER BY asr.assigned_at DESC, asr.role_code;
                    """,
                    new { StaffId = staffId },
                    transaction: dbTx,
                    cancellationToken: cancellationToken)))
                .Select(r => new AdminStaffRoleAssignmentDto(
                    r.RoleCode,
                    r.RoleNameAr,
                    r.RoleNameEn,
                    r.AssignmentStatus,
                    r.AssignedByStaffId,
                    r.AssignedByEmployeeCode,
                    r.AssignedByNameAr,
                    r.AssignedByNameEn,
                    ToUtcOffset(r.AssignedAt)))
                .ToList();

            var activeDirectAndDependencyGrants = (await connection.QueryAsync<StaffPermissionAssignmentRow>(
                new CommandDefinition(
                    """
                    SELECT asp.permission_code AS PermissionCode,
                           ap.name_ar AS PermissionNameAr,
                           ap.name_en AS PermissionNameEn,
                           ap.department_code AS DepartmentCode,
                           'DIRECT' AS GrantSource,
                           CAST(NULL AS varchar(60)) AS SourcePermissionCode,
                           asp.assignment_status AS AssignmentStatus,
                           asp.granted_by_staff_id AS GrantedByStaffId,
                           actor.employee_code AS GrantedByEmployeeCode,
                           actor.full_name_ar AS GrantedByNameAr,
                           actor.full_name_en AS GrantedByNameEn,
                           asp.granted_at AS GrantedAt,
                           staff.is_super_admin(asp.granted_by_staff_id) AS LockedBySuperAdmin
                    FROM staff.employee_permissions asp
                    JOIN rbac.permissions ap ON ap.code = asp.permission_code
                    LEFT JOIN staff.employees actor ON actor.id = asp.granted_by_staff_id
                    WHERE asp.staff_id = @StaffId
                      AND asp.assignment_status = 'ACTIVE'
                      AND asp.effect = 'ALLOW'
                      AND (@IsSuperAdmin = TRUE OR ap.department_code <> 'EXECUTIVE')
                    ORDER BY asp.permission_code;
                    """,
                    new { StaffId = staffId, actorScope.IsSuperAdmin },
                    transaction: dbTx,
                    cancellationToken: cancellationToken)))
                .Select(p => new AdminStaffPermissionAssignmentDto(
                    p.PermissionCode,
                    p.PermissionNameAr,
                    p.PermissionNameEn,
                    p.DepartmentCode,
                    p.GrantSource,
                    p.SourcePermissionCode,
                    p.AssignmentStatus,
                    p.GrantedByStaffId,
                    p.GrantedByEmployeeCode,
                    p.GrantedByNameAr,
                    p.GrantedByNameEn,
                    ToUtcOffset(p.GrantedAt),
                    p.LockedBySuperAdmin))
                .ToList();

            var deniedPermissionCodes = (await connection.QueryAsync<string>(
                new CommandDefinition(
                    """
                    SELECT asp.permission_code
                    FROM staff.employee_permissions asp
                    JOIN rbac.permissions ap ON ap.code = asp.permission_code
                    WHERE asp.staff_id = @StaffId
                      AND asp.assignment_status = 'ACTIVE'
                      AND asp.effect = 'DENY'
                      AND (@IsSuperAdmin = TRUE OR ap.department_code <> 'EXECUTIVE')
                    ORDER BY asp.permission_code;
                    """,
                    new { StaffId = staffId, actorScope.IsSuperAdmin },
                    transaction: dbTx,
                    cancellationToken: cancellationToken))).AsList();

            var superAdminLockedPermissionCodes = (await connection.QueryAsync<string>(
                new CommandDefinition(
                    """
                    SELECT asp.permission_code
                    FROM staff.employee_permissions asp
                    WHERE asp.staff_id = @StaffId
                      AND asp.assignment_status = 'ACTIVE'
                      AND staff.is_super_admin(asp.granted_by_staff_id) = TRUE
                    ORDER BY asp.permission_code;
                    """,
                    new { StaffId = staffId },
                    transaction: dbTx,
                    cancellationToken: cancellationToken))).AsList();

            var effectivePermissions = (await connection.QueryAsync<AdminStaffEffectivePermissionDto>(
                new CommandDefinition(
                    """
                    SELECT ep.permission_code AS PermissionCode,
                           ap.name_ar AS PermissionNameAr,
                           ap.name_en AS PermissionNameEn,
                           ap.department_code AS DepartmentCode,
                           ep.grant_source AS GrantSource
                    FROM staff.get_staff_effective_permissions(@StaffId) ep
                    JOIN rbac.permissions ap ON ap.code = ep.permission_code
                    WHERE (@IsSuperAdmin = TRUE OR ap.department_code <> 'EXECUTIVE')
                    ORDER BY ap.department_code, ep.permission_code;
                    """,
                    new { StaffId = staffId, actorScope.IsSuperAdmin },
                    transaction: dbTx,
                    cancellationToken: cancellationToken))).AsList();

            return new AdminStaffDetailDto(
                staffRow.Id,
                staffRow.EmployeeCode,
                staffRow.FullNameAr,
                staffRow.FullNameEn,
                staffRow.Email,
                staffRow.DepartmentCode,
                staffRow.DepartmentNameAr,
                staffRow.DepartmentNameEn,
                staffRow.EmploymentStatus,
                staffRow.StatusReason,
                DateOnly.ParseExact(staffRow.HiredAtText, "yyyy-MM-dd", CultureInfo.InvariantCulture),
                staffRow.IsSystemProtected,
                staffRow.FailedLoginAttempts,
                ToUtcOffset(staffRow.LockedUntil),
                ToUtcOffset(staffRow.LastLoginAt),
                ToUtcOffset(staffRow.PasswordUpdatedAt),
                staffRow.PasswordUpdatedByStaffId,
                staffRow.PasswordUpdatedByEmployeeCode,
                staffRow.PasswordUpdatedByNameAr,
                staffRow.PasswordUpdatedByNameEn,
                ToUtcOffset(staffRow.CreatedAt),
                ToUtcOffset(staffRow.UpdatedAt),
                activeRoles,
                activeDirectAndDependencyGrants,
                effectivePermissions,
                staffRow.RowVersion,
                deniedPermissionCodes,
                superAdminLockedPermissionCodes);
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    public async Task<IReadOnlyDictionary<Guid, string>> GetEmployeeCodesByIdsAsync(
        IReadOnlyCollection<Guid> staffIds,
        CancellationToken cancellationToken)
    {
        if (staffIds.Count == 0)
        {
            return new Dictionary<Guid, string>();
        }

        var distinctIds = staffIds.Distinct().ToArray();
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var rows = await connection.QueryAsync<StaffCodeLookupRow>(
                new CommandDefinition(
                    """
                    SELECT id AS Id, employee_code AS EmployeeCode
                    FROM staff.employees
                    WHERE id = ANY(@StaffIds);
                    """,
                    new { StaffIds = distinctIds },
                    cancellationToken: cancellationToken));

            return rows.ToDictionary(x => x.Id, x => x.EmployeeCode);
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    public async Task<IReadOnlyDictionary<Guid, StaffDisplaySummary>> GetStaffDisplaySummariesByIdsAsync(
        IReadOnlyCollection<Guid> staffIds,
        CancellationToken cancellationToken)
    {
        if (staffIds.Count == 0)
        {
            return new Dictionary<Guid, StaffDisplaySummary>();
        }

        var distinctIds = staffIds.Distinct().ToArray();
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var rows = await connection.QueryAsync<StaffDisplayLookupRow>(
                new CommandDefinition(
                    """
                    SELECT s.id AS StaffId,
                           s.employee_code AS EmployeeCode,
                           s.full_name_ar AS FullNameAr,
                           s.full_name_en AS FullNameEn,
                           EXISTS (
                               SELECT 1
                               FROM staff.employee_roles asr
                               WHERE asr.staff_id = s.id
                                 AND asr.role_code = 'SUPER_ADMIN'
                                 AND asr.assignment_status = 'ACTIVE'
                           ) AS IsSuperAdmin
                    FROM staff.employees s
                    WHERE s.id = ANY(@StaffIds);
                    """,
                    new { StaffIds = distinctIds },
                    cancellationToken: cancellationToken));

            return rows.ToDictionary(
                x => x.StaffId,
                x => new StaffDisplaySummary(x.StaffId, x.EmployeeCode, x.FullNameAr, x.FullNameEn, x.IsSuperAdmin));
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    public async Task<bool> IsSuperAdminAsync(
        Guid staffId,
        CancellationToken cancellationToken)
    {
        if (staffId == Guid.Empty)
        {
            return false;
        }

        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            return await connection.ExecuteScalarAsync<bool>(
                new CommandDefinition(
                    """
                    SELECT EXISTS (
                        SELECT 1
                        FROM staff.employees s
                        JOIN staff.employee_roles asr ON asr.staff_id = s.id
                        WHERE s.id = @StaffId
                          AND s.employment_status = 'ACTIVE'
                          AND asr.role_code = 'SUPER_ADMIN'
                          AND asr.assignment_status = 'ACTIVE'
                    );
                    """,
                    new { StaffId = staffId },
                    cancellationToken: cancellationToken));
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    public async Task<IReadOnlySet<Guid>> GetSuperAdminStaffIdsAsync(CancellationToken cancellationToken)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var ids = await connection.QueryAsync<Guid>(
                new CommandDefinition(
                    """
                    SELECT DISTINCT s.id
                    FROM staff.employees s
                    JOIN staff.employee_roles asr ON asr.staff_id = s.id
                    WHERE s.employment_status = 'ACTIVE'
                      AND asr.role_code = 'SUPER_ADMIN'
                      AND asr.assignment_status = 'ACTIVE';
                    """,
                    cancellationToken: cancellationToken));

            return ids.ToHashSet();
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    private static async Task<ActorScope> ResolveActorScopeAsync(
        IDbConnection connection,
        IDbTransaction? dbTx,
        Guid? actorStaffId,
        CancellationToken cancellationToken)
    {
        if (!actorStaffId.HasValue || actorStaffId.Value == Guid.Empty)
        {
            return new ActorScope(true, 100);
        }

        var scope = await connection.QuerySingleOrDefaultAsync<ActorScope>(
            new CommandDefinition(
                """
                SELECT staff.is_super_admin(@ActorId) AS IsSuperAdmin,
                       staff.get_staff_hierarchy_level(@ActorId)::int AS ActorLevel;
                """,
                new { ActorId = actorStaffId.Value },
                transaction: dbTx,
                cancellationToken: cancellationToken));

        return scope ?? new ActorScope(false, 0);
    }

    private static DateTimeOffset ToUtcOffset(DateTime value)
        => new(DateTime.SpecifyKind(value, DateTimeKind.Utc));

    private static DateTimeOffset? ToUtcOffset(DateTime? value)
        => value.HasValue ? ToUtcOffset(value.Value) : null;

    private sealed record ActorScope(bool IsSuperAdmin, int ActorLevel);

    private sealed record RoleRow(
        string Code,
        string DepartmentCode,
        int HierarchyLevel,
        string NameAr,
        string NameEn,
        string? DescriptionAr,
        string? DescriptionEn,
        bool IsSystem,
        bool IsActive,
        string? RowVersion = null);

    private sealed record RolePermissionRow(string RoleCode, string PermissionCode);

    private sealed record StaffDirectoryRow(
        Guid Id,
        string EmployeeCode,
        string FullNameAr,
        string FullNameEn,
        string Email,
        string DepartmentCode,
        string DepartmentNameAr,
        string DepartmentNameEn,
        string EmploymentStatus,
        bool IsSystemProtected,
        string HiredAtText,
        DateTime? LastLoginAt,
        int HierarchyLevel);

    private sealed record StaffActiveRoleCodeRow(Guid StaffId, string RoleCode);

    private sealed record StaffDepartmentCountRow(string DepartmentCode, int Count);

    private sealed record StaffRoleAssignmentRow(
        string RoleCode,
        string RoleNameAr,
        string RoleNameEn,
        string AssignmentStatus,
        Guid? AssignedByStaffId,
        string? AssignedByEmployeeCode,
        string? AssignedByNameAr,
        string? AssignedByNameEn,
        DateTime AssignedAt);

    private sealed record StaffPermissionAssignmentRow(
        string PermissionCode,
        string PermissionNameAr,
        string PermissionNameEn,
        string DepartmentCode,
        string GrantSource,
        string? SourcePermissionCode,
        string AssignmentStatus,
        Guid GrantedByStaffId,
        string? GrantedByEmployeeCode,
        string? GrantedByNameAr,
        string? GrantedByNameEn,
        DateTime GrantedAt,
        bool LockedBySuperAdmin);

    private sealed record StaffDetailRow(
        Guid Id,
        string EmployeeCode,
        string FullNameAr,
        string FullNameEn,
        string Email,
        string DepartmentCode,
        string DepartmentNameAr,
        string DepartmentNameEn,
        string EmploymentStatus,
        string? StatusReason,
        string HiredAtText,
        bool IsSystemProtected,
        short FailedLoginAttempts,
        DateTime? LockedUntil,
        DateTime? LastLoginAt,
        DateTime? PasswordUpdatedAt,
        Guid? PasswordUpdatedByStaffId,
        string? PasswordUpdatedByEmployeeCode,
        string? PasswordUpdatedByNameAr,
        string? PasswordUpdatedByNameEn,
        DateTime CreatedAt,
        DateTime UpdatedAt,
        string RowVersion,
        int TargetHierarchyLevel);

    private static string EscapeLikePattern(string value) =>
        value.Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal);

    private sealed record StaffCodeLookupRow(Guid Id, string EmployeeCode);

    private sealed record StaffDisplayLookupRow(
        Guid StaffId,
        string EmployeeCode,
        string FullNameAr,
        string FullNameEn,
        bool IsSuperAdmin);
}
