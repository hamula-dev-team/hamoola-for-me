using Hamoola.Modules.Staff.Application.Features.Staff;

namespace Hamoola.Modules.Staff.Application.Abstractions;

public interface IAdminStaffReadRepository
{
    Task<IReadOnlyList<AdminDepartmentSummaryDto>> GetDepartmentsAsync(
        CancellationToken cancellationToken,
        Guid? actorStaffId = null);

    Task<IReadOnlyList<AdminRoleCatalogDto>> GetRolesAsync(
        CancellationToken cancellationToken,
        Guid? actorStaffId = null);

    Task<AdminPermissionsCatalogResponse> GetPermissionsCatalogAsync(
        CancellationToken cancellationToken,
        Guid? actorStaffId = null);

    Task<IReadOnlyList<AdminStaffDirectoryItemDto>> GetStaffDirectoryAsync(
        string? departmentCode,
        string? employmentStatus,
        string? search,
        CancellationToken cancellationToken,
        Guid? actorStaffId = null);

    Task<AdminStaffDetailDto?> GetStaffDetailByIdAsync(
        Guid staffId,
        CancellationToken cancellationToken,
        Guid? actorStaffId = null);
}
