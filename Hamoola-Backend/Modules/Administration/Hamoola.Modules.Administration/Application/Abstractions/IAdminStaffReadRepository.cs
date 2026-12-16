using Hamoola.Modules.Administration.Application.Features.Staff;

namespace Hamoola.Modules.Administration.Application.Abstractions;

public interface IAdminStaffReadRepository
{
    Task<IReadOnlyList<AdminDepartmentSummaryDto>> GetDepartmentsAsync(CancellationToken cancellationToken);

    Task<IReadOnlyList<AdminRoleCatalogDto>> GetRolesAsync(CancellationToken cancellationToken);

    Task<AdminPermissionsCatalogResponse> GetPermissionsCatalogAsync(CancellationToken cancellationToken);

    Task<IReadOnlyList<AdminStaffDirectoryItemDto>> GetStaffDirectoryAsync(
        string? departmentCode,
        string? employmentStatus,
        string? search,
        CancellationToken cancellationToken);

    Task<AdminStaffDetailDto?> GetStaffDetailByIdAsync(Guid staffId, CancellationToken cancellationToken);
}
