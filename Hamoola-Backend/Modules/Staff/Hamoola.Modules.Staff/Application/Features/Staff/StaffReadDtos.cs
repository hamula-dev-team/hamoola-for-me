namespace Hamoola.Modules.Staff.Application.Features.Staff;

/// <summary>Administrative department catalog item including default role and active staff metrics.</summary>
public sealed record AdminDepartmentSummaryDto(
    string Code,
    string NameAr,
    string NameEn,
    string? DescriptionAr,
    string? DescriptionEn,
    bool IsActive,
    string DefaultRoleCode,
    string DefaultRoleNameAr,
    string DefaultRoleNameEn,
    int StaffCount,
    int ActiveStaffCount,
    string? RowVersion = null);

/// <summary>Administrative role catalog item with owning department, hierarchy tier, and bundled permissions.</summary>
public sealed record AdminRoleCatalogDto(
    string Code,
    string NameAr,
    string NameEn,
    string? DescriptionAr,
    string? DescriptionEn,
    bool IsSystem,
    bool IsActive,
    IReadOnlyList<string> PermissionCodes,
    string DepartmentCode = "",
    int HierarchyLevel = 10,
    string? RowVersion = null);

/// <summary>Granular operational permission definition scoped to a department.</summary>
public sealed record AdminPermissionCatalogDto(
    string Code,
    string DepartmentCode,
    string NameAr,
    string NameEn,
    string? DescriptionAr,
    string? DescriptionEn,
    bool IsActive,
    string RowVersion = "");

/// <summary>Automatic permission dependency rule linking a permission to its required prerequisite.</summary>
public sealed record AdminPermissionDependencyDto(
    string PermissionCode,
    string RequiredPermissionCode,
    string DependencyType,
    string RationaleAr,
    string RationaleEn);

/// <summary>Combined permissions and dependency graph response for Staff RBAC screens.</summary>
public sealed record AdminPermissionsCatalogResponse(
    IReadOnlyList<AdminPermissionCatalogDto> Permissions,
    IReadOnlyList<AdminPermissionDependencyDto> Dependencies);

/// <summary>Directory summary row for an internal staff member.</summary>
public sealed record AdminStaffDirectoryItemDto(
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
    DateOnly HiredAt,
    DateTimeOffset? LastLoginAt,
    IReadOnlyList<string> ActiveRoleCodes,
    int HierarchyLevel = 10);

public sealed record AdminStaffRoleAssignmentDto(
    string RoleCode,
    string RoleNameAr,
    string RoleNameEn,
    string AssignmentStatus,
    Guid? AssignedByStaffId,
    string? AssignedByEmployeeCode,
    string? AssignedByNameAr,
    string? AssignedByNameEn,
    DateTimeOffset AssignedAt);

public sealed record AdminStaffPermissionAssignmentDto(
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
    DateTimeOffset GrantedAt,
    bool LockedBySuperAdmin = false);

public sealed record AdminStaffEffectivePermissionDto(
    string PermissionCode,
    string PermissionNameAr,
    string PermissionNameEn,
    string DepartmentCode,
    string GrantSource);

/// <summary>Detailed staff member profile with roles, direct grants, effective permissions, and PostgreSQL xmin concurrency token.</summary>
public sealed record AdminStaffDetailDto(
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
    DateOnly HiredAt,
    bool IsSystemProtected,
    short FailedLoginAttempts,
    DateTimeOffset? LockedUntil,
    DateTimeOffset? LastLoginAt,
    DateTimeOffset? PasswordUpdatedAt,
    Guid? PasswordUpdatedByStaffId,
    string? PasswordUpdatedByEmployeeCode,
    string? PasswordUpdatedByNameAr,
    string? PasswordUpdatedByNameEn,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<AdminStaffRoleAssignmentDto> ActiveRoles,
    IReadOnlyList<AdminStaffPermissionAssignmentDto> ActiveDirectAndDependencyGrants,
    IReadOnlyList<AdminStaffEffectivePermissionDto> EffectivePermissions,
    string? RowVersion = null,
    IReadOnlyList<string>? DeniedPermissionCodes = null,
    IReadOnlyList<string>? SuperAdminLockedPermissionCodes = null);
