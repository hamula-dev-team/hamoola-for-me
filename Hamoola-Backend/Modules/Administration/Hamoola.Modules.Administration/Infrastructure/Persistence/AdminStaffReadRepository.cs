using System.Data;
using System.Globalization;
using Dapper;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Staff;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence;

internal sealed class AdminStaffReadRepository(AdministrationDbContext dbContext) : IAdminStaffReadRepository
{
    public async Task<IReadOnlyList<AdminDepartmentSummaryDto>> GetDepartmentsAsync(
        CancellationToken cancellationToken)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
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
                           COALESCE(COUNT(s.id), 0)::int AS StaffCount,
                           COALESCE(COUNT(s.id) FILTER (WHERE s.employment_status = 'ACTIVE'), 0)::int AS ActiveStaffCount
                    FROM administration.admin_departments d
                    JOIN administration.admin_roles dr ON dr.code = d.default_role_code
                    LEFT JOIN administration.admin_staff s ON s.department_code = d.code
                    GROUP BY d.code, d.name_ar, d.name_en, d.description_ar, d.description_en, d.is_active, d.default_role_code, dr.name_ar, dr.name_en
                    ORDER BY d.code;
                    """,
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
        CancellationToken cancellationToken)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var roles = (await connection.QueryAsync<RoleRow>(
                new CommandDefinition(
                    """
                    SELECT code AS Code,
                           name_ar AS NameAr,
                           name_en AS NameEn,
                           description_ar AS DescriptionAr,
                           description_en AS DescriptionEn,
                           is_system AS IsSystem,
                           is_active AS IsActive
                    FROM administration.admin_roles
                    ORDER BY is_system DESC, code;
                    """,
                    cancellationToken: cancellationToken))).AsList();

            var rolePermPairs = await connection.QueryAsync<RolePermissionRow>(
                new CommandDefinition(
                    """
                    SELECT arp.role_code AS RoleCode,
                           arp.permission_code AS PermissionCode
                    FROM administration.admin_role_permissions arp
                    JOIN administration.admin_permissions ap ON ap.code = arp.permission_code
                    WHERE ap.is_active = TRUE
                    ORDER BY arp.role_code, arp.permission_code;
                    """,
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
                    map.TryGetValue(r.Code, out var perms) ? perms : []))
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
        CancellationToken cancellationToken)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var permissions = (await connection.QueryAsync<AdminPermissionCatalogDto>(
                new CommandDefinition(
                    """
                    SELECT code AS Code,
                           department_code AS DepartmentCode,
                           name_ar AS NameAr,
                           name_en AS NameEn,
                           description_ar AS DescriptionAr,
                           description_en AS DescriptionEn,
                           is_active AS IsActive
                    FROM administration.admin_permissions
                    ORDER BY department_code, code;
                    """,
                    cancellationToken: cancellationToken))).AsList();

            var dependencies = (await connection.QueryAsync<AdminPermissionDependencyDto>(
                new CommandDefinition(
                    """
                    SELECT permission_code AS PermissionCode,
                           required_permission_code AS RequiredPermissionCode,
                           dependency_type AS DependencyType,
                           rationale_ar AS RationaleAr,
                           rationale_en AS RationaleEn
                    FROM administration.admin_permission_dependencies
                    WHERE is_active = TRUE
                    ORDER BY permission_code, required_permission_code;
                    """,
                    cancellationToken: cancellationToken))).AsList();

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

    public async Task<IReadOnlyList<AdminStaffDirectoryItemDto>> GetStaffDirectoryAsync(
        string? departmentCode,
        string? employmentStatus,
        string? search,
        CancellationToken cancellationToken)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var searchPattern = string.IsNullOrEmpty(search) ? null : $"%{search}%";

            var staffRows = (await connection.QueryAsync<StaffDirectoryRow>(
                new CommandDefinition(
                    """
                    SELECT s.id AS Id,
                           s.employee_code AS EmployeeCode,
                           s.full_name_ar AS FullNameAr,
                           s.full_name_en AS FullNameEn,
                           s.job_title_ar AS JobTitleAr,
                           s.job_title_en AS JobTitleEn,
                           s.email AS Email,
                           s.department_code AS DepartmentCode,
                           d.name_ar AS DepartmentNameAr,
                           d.name_en AS DepartmentNameEn,
                           s.employment_status AS EmploymentStatus,
                           s.is_system_protected AS IsSystemProtected,
                           to_char(s.hired_at, 'YYYY-MM-DD') AS HiredAtText,
                           s.last_login_at AS LastLoginAt
                    FROM administration.admin_staff s
                    JOIN administration.admin_departments d ON d.code = s.department_code
                    WHERE (@DepartmentCode IS NULL OR s.department_code = @DepartmentCode)
                      AND (@EmploymentStatus IS NULL OR s.employment_status = @EmploymentStatus)
                      AND (@SearchPattern IS NULL
                           OR s.employee_code ILIKE @SearchPattern
                           OR s.full_name_ar ILIKE @SearchPattern
                           OR s.full_name_en ILIKE @SearchPattern
                           OR s.email ILIKE @SearchPattern)
                    ORDER BY s.is_system_protected DESC, s.employee_code ASC;
                    """,
                    new
                    {
                        DepartmentCode = departmentCode,
                        EmploymentStatus = employmentStatus,
                        SearchPattern = searchPattern
                    },
                    cancellationToken: cancellationToken))).AsList();

            if (staffRows.Count == 0)
            {
                return [];
            }

            var staffIds = staffRows.Select(r => r.Id).ToArray();
            var roleRows = await connection.QueryAsync<StaffActiveRoleCodeRow>(
                new CommandDefinition(
                    """
                    SELECT asr.staff_id AS StaffId,
                           asr.role_code AS RoleCode
                    FROM administration.admin_staff_roles asr
                    JOIN administration.admin_roles ar ON ar.code = asr.role_code
                    WHERE asr.staff_id = ANY(@StaffIds)
                      AND asr.assignment_status = 'ACTIVE'
                      AND ar.is_active = TRUE
                    ORDER BY asr.role_code;
                    """,
                    new { StaffIds = staffIds },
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

            return staffRows
                .Select(s => new AdminStaffDirectoryItemDto(
                    s.Id,
                    s.EmployeeCode,
                    s.FullNameAr,
                    s.FullNameEn,
                    s.JobTitleAr,
                    s.JobTitleEn,
                    s.Email,
                    s.DepartmentCode,
                    s.DepartmentNameAr,
                    s.DepartmentNameEn,
                    s.EmploymentStatus,
                    s.IsSystemProtected,
                    DateOnly.ParseExact(s.HiredAtText, "yyyy-MM-dd", CultureInfo.InvariantCulture),
                    ToUtcOffset(s.LastLoginAt),
                    roleMap.TryGetValue(s.Id, out var roles) ? roles : []))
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

    public async Task<AdminStaffDetailDto?> GetStaffDetailByIdAsync(
        Guid staffId,
        CancellationToken cancellationToken)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var staffRow = await connection.QueryFirstOrDefaultAsync<StaffDetailRow>(
                new CommandDefinition(
                    """
                    SELECT s.id AS Id,
                           s.employee_code AS EmployeeCode,
                           s.full_name_ar AS FullNameAr,
                           s.full_name_en AS FullNameEn,
                           s.job_title_ar AS JobTitleAr,
                           s.job_title_en AS JobTitleEn,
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
                           s.updated_at AS UpdatedAt
                    FROM administration.admin_staff s
                    JOIN administration.admin_departments d ON d.code = s.department_code
                    LEFT JOIN administration.admin_staff pw_actor ON pw_actor.id = s.password_updated_by_staff_id
                    WHERE s.id = @StaffId;
                    """,
                    new { StaffId = staffId },
                    transaction: dbContext.Database.CurrentTransaction?.GetDbTransaction(),
                    cancellationToken: cancellationToken));

            if (staffRow is null)
            {
                return null;
            }

            var dbTx = dbContext.Database.CurrentTransaction?.GetDbTransaction();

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
                    FROM administration.admin_staff_roles asr
                    JOIN administration.admin_roles ar ON ar.code = asr.role_code
                    LEFT JOIN administration.admin_staff actor ON actor.id = asr.assigned_by_staff_id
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
                           asp.grant_source AS GrantSource,
                           asp.source_permission_code AS SourcePermissionCode,
                           asp.assignment_status AS AssignmentStatus,
                           asp.granted_by_staff_id AS GrantedByStaffId,
                           actor.employee_code AS GrantedByEmployeeCode,
                           actor.full_name_ar AS GrantedByNameAr,
                           actor.full_name_en AS GrantedByNameEn,
                           asp.granted_at AS GrantedAt
                    FROM administration.admin_staff_permissions asp
                    JOIN administration.admin_permissions ap ON ap.code = asp.permission_code
                    LEFT JOIN administration.admin_staff actor ON actor.id = asp.granted_by_staff_id
                    WHERE asp.staff_id = @StaffId
                      AND asp.assignment_status = 'ACTIVE'
                    ORDER BY asp.grant_source, asp.permission_code;
                    """,
                    new { StaffId = staffId },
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
                    ToUtcOffset(p.GrantedAt)))
                .ToList();

            var effectivePermissions = (await connection.QueryAsync<AdminStaffEffectivePermissionDto>(
                new CommandDefinition(
                    """
                    SELECT ep.permission_code AS PermissionCode,
                           ap.name_ar AS PermissionNameAr,
                           ap.name_en AS PermissionNameEn,
                           ap.department_code AS DepartmentCode,
                           ep.grant_source AS GrantSource
                    FROM administration.get_staff_effective_permissions(@StaffId) ep
                    JOIN administration.admin_permissions ap ON ap.code = ep.permission_code
                    ORDER BY ap.department_code, ep.permission_code;
                    """,
                    new { StaffId = staffId },
                    transaction: dbTx,
                    cancellationToken: cancellationToken))).AsList();

            return new AdminStaffDetailDto(
                staffRow.Id,
                staffRow.EmployeeCode,
                staffRow.FullNameAr,
                staffRow.FullNameEn,
                staffRow.JobTitleAr,
                staffRow.JobTitleEn,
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
                effectivePermissions);
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    private static DateTimeOffset ToUtcOffset(DateTime value)
        => new(DateTime.SpecifyKind(value, DateTimeKind.Utc));

    private static DateTimeOffset? ToUtcOffset(DateTime? value)
        => value.HasValue ? ToUtcOffset(value.Value) : null;

    private sealed record RoleRow(
        string Code,
        string NameAr,
        string NameEn,
        string? DescriptionAr,
        string? DescriptionEn,
        bool IsSystem,
        bool IsActive);

    private sealed record RolePermissionRow(string RoleCode, string PermissionCode);

    private sealed record StaffDirectoryRow(
        Guid Id,
        string EmployeeCode,
        string FullNameAr,
        string FullNameEn,
        string JobTitleAr,
        string JobTitleEn,
        string Email,
        string DepartmentCode,
        string DepartmentNameAr,
        string DepartmentNameEn,
        string EmploymentStatus,
        bool IsSystemProtected,
        string HiredAtText,
        DateTime? LastLoginAt);

    private sealed record StaffActiveRoleCodeRow(Guid StaffId, string RoleCode);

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
        DateTime GrantedAt);

    private sealed record StaffDetailRow(
        Guid Id,
        string EmployeeCode,
        string FullNameAr,
        string FullNameEn,
        string JobTitleAr,
        string JobTitleEn,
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
        DateTime UpdatedAt);
}
