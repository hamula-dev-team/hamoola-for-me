namespace Hamoola.Modules.Administration.Application.Features.Staff;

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
    int ActiveStaffCount);

public sealed record AdminRoleCatalogDto(
    string Code,
    string NameAr,
    string NameEn,
    string? DescriptionAr,
    string? DescriptionEn,
    bool IsSystem,
    bool IsActive,
    IReadOnlyList<string> PermissionCodes);

public sealed record AdminPermissionCatalogDto(
    string Code,
    string DepartmentCode,
    string NameAr,
    string NameEn,
    string? DescriptionAr,
    string? DescriptionEn,
    bool IsActive);

public sealed record AdminPermissionDependencyDto(
    string PermissionCode,
    string RequiredPermissionCode,
    string DependencyType,
    string RationaleAr,
    string RationaleEn);

public sealed record AdminPermissionsCatalogResponse(
    IReadOnlyList<AdminPermissionCatalogDto> Permissions,
    IReadOnlyList<AdminPermissionDependencyDto> Dependencies);

public sealed record AdminStaffDirectoryItemDto(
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
    DateOnly HiredAt,
    DateTimeOffset? LastLoginAt,
    IReadOnlyList<string> ActiveRoleCodes);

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
    DateTimeOffset GrantedAt);

public sealed record AdminStaffEffectivePermissionDto(
    string PermissionCode,
    string PermissionNameAr,
    string PermissionNameEn,
    string DepartmentCode,
    string GrantSource);

public sealed record AdminStaffDetailDto(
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
    IReadOnlyList<AdminStaffEffectivePermissionDto> EffectivePermissions);
