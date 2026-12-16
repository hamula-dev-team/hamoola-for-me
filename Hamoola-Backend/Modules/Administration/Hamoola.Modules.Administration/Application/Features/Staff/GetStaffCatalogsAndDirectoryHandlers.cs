using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain;

namespace Hamoola.Modules.Administration.Application.Features.Staff;

public sealed class GetDepartmentsHandler(IAdminStaffReadRepository repository)
{
    public async Task<Result<IReadOnlyList<AdminDepartmentSummaryDto>>> HandleAsync(
        CancellationToken cancellationToken)
    {
        var departments = await repository.GetDepartmentsAsync(cancellationToken);
        return Result.Success(departments);
    }
}

public sealed class GetRolesCatalogHandler(IAdminStaffReadRepository repository)
{
    public async Task<Result<IReadOnlyList<AdminRoleCatalogDto>>> HandleAsync(
        CancellationToken cancellationToken)
    {
        var roles = await repository.GetRolesAsync(cancellationToken);
        return Result.Success(roles);
    }
}

public sealed class GetPermissionsCatalogHandler(IAdminStaffReadRepository repository)
{
    public async Task<Result<AdminPermissionsCatalogResponse>> HandleAsync(
        CancellationToken cancellationToken)
    {
        var catalog = await repository.GetPermissionsCatalogAsync(cancellationToken);
        return Result.Success(catalog);
    }
}

public sealed class GetStaffDirectoryHandler(IAdminStaffReadRepository repository)
{
    public async Task<Result<IReadOnlyList<AdminStaffDirectoryItemDto>>> HandleAsync(
        string? departmentCode,
        string? employmentStatus,
        string? search,
        CancellationToken cancellationToken)
    {
        var normalizedDept = string.IsNullOrWhiteSpace(departmentCode)
            ? null
            : departmentCode.Trim().ToUpperInvariant();
        var normalizedStatus = string.IsNullOrWhiteSpace(employmentStatus)
            ? null
            : employmentStatus.Trim().ToUpperInvariant();
        var normalizedSearch = string.IsNullOrWhiteSpace(search)
            ? null
            : search.Trim();

        var staff = await repository.GetStaffDirectoryAsync(
            normalizedDept,
            normalizedStatus,
            normalizedSearch,
            cancellationToken);

        return Result.Success(staff);
    }
}

public sealed class GetStaffDetailHandler(IAdminStaffReadRepository repository)
{
    public async Task<Result<AdminStaffDetailDto>> HandleAsync(
        Guid staffId,
        CancellationToken cancellationToken)
    {
        if (staffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.NotFound(AdministrationErrors.StaffGetByIdNotFound));
        }

        var detail = await repository.GetStaffDetailByIdAsync(staffId, cancellationToken);
        return detail is null
            ? Result.Failure<AdminStaffDetailDto>(Error.NotFound(AdministrationErrors.StaffGetByIdNotFound))
            : Result.Success(detail);
    }
}
