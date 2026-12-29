using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Features.Staff;

namespace Hamoola.Modules.Staff.Application.Abstractions;

public sealed record CreateDepartmentPersistenceRequest(
    string DepartmentCode,
    string RoleCode,
    string NameAr,
    string NameEn,
    string DefaultRoleNameAr,
    string DefaultRoleNameEn,
    IReadOnlyList<string> PermissionCodes,
    Guid ActorStaffId);

public sealed record UpdateDepartmentPersistenceRequest(
    string DepartmentCode,
    string NameAr,
    string NameEn,
    bool IsActive,
    string DefaultRoleNameAr,
    string DefaultRoleNameEn,
    IReadOnlyList<string> PermissionCodes,
    Guid ActorStaffId,
    string? RowVersion = null);

public sealed record CreateRolePersistenceRequest(
    string RoleCode,
    string DepartmentCode,
    string NameAr,
    string NameEn,
    IReadOnlyList<string> PermissionCodes,
    Guid ActorStaffId);

public sealed record UpdateRolePersistenceRequest(
    string RoleCode,
    string NameAr,
    string NameEn,
    bool IsActive,
    IReadOnlyList<string> PermissionCodes,
    Guid ActorStaffId,
    string? RowVersion = null);

public sealed record UpdatePermissionPersistenceRequest(
    string PermissionCode,
    string NameAr,
    string NameEn,
    string DepartmentCode,
    bool IsActive,
    Guid ActorStaffId,
    string? RowVersion = null);

/// <summary>Persistence contract for managing departments, department-scoped roles, and permission catalog toggles.</summary>
public interface IRbacManagementRepository
{
    Task<Result<AdminDepartmentSummaryDto>> CreateDepartmentAsync(
        CreateDepartmentPersistenceRequest request,
        CancellationToken cancellationToken);

    Task<Result<AdminDepartmentSummaryDto>> UpdateDepartmentAsync(
        UpdateDepartmentPersistenceRequest request,
        CancellationToken cancellationToken);

    Task<Result<AdminRoleCatalogDto>> CreateRoleAsync(
        CreateRolePersistenceRequest request,
        CancellationToken cancellationToken);

    Task<Result<AdminRoleCatalogDto>> UpdateRoleAsync(
        UpdateRolePersistenceRequest request,
        CancellationToken cancellationToken);

    Task<Result<AdminPermissionCatalogDto>> UpdatePermissionAsync(
        UpdatePermissionPersistenceRequest request,
        CancellationToken cancellationToken);
}
