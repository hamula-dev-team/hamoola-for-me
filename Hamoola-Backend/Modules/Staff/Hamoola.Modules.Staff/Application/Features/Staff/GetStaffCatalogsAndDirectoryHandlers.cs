using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;

namespace Hamoola.Modules.Staff.Application.Features.Staff;

public sealed class GetDepartmentsHandler(IAdminStaffReadRepository repository)
{
    public async Task<Result<IReadOnlyList<AdminDepartmentSummaryDto>>> HandleAsync(
        CancellationToken cancellationToken,
        Guid? actorStaffId = null)
    {
        var departments = await repository.GetDepartmentsAsync(cancellationToken, actorStaffId);
        return Result.Success(departments);
    }
}

public sealed class GetRolesCatalogHandler(IAdminStaffReadRepository repository)
{
    public async Task<Result<IReadOnlyList<AdminRoleCatalogDto>>> HandleAsync(
        CancellationToken cancellationToken,
        Guid? actorStaffId = null)
    {
        var roles = await repository.GetRolesAsync(cancellationToken, actorStaffId);
        return Result.Success(roles);
    }
}

public sealed class GetPermissionsCatalogHandler(IAdminStaffReadRepository repository)
{
    public async Task<Result<AdminPermissionsCatalogResponse>> HandleAsync(
        CancellationToken cancellationToken,
        Guid? actorStaffId = null)
    {
        var catalog = await repository.GetPermissionsCatalogAsync(cancellationToken, actorStaffId);
        return Result.Success(catalog);
    }
}

public sealed class GetStaffDirectoryHandler(IAdminStaffReadRepository repository)
{
    public async Task<Result<IReadOnlyList<AdminStaffDirectoryItemDto>>> HandleAsync(
        string? departmentCode,
        string? employmentStatus,
        string? search,
        CancellationToken cancellationToken,
        Guid? actorStaffId = null)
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
            cancellationToken,
            actorStaffId);

        return Result.Success(staff);
    }
}

public sealed class GetStaffDetailHandler(IAdminStaffReadRepository repository)
{
    public async Task<Result<AdminStaffDetailDto>> HandleAsync(
        Guid staffId,
        CancellationToken cancellationToken,
        Guid? actorStaffId = null)
    {
        if (staffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.NotFound(StaffErrors.StaffGetByIdNotFound));
        }

        var detail = await repository.GetStaffDetailByIdAsync(staffId, cancellationToken, actorStaffId);
        return detail is null
            ? Result.Failure<AdminStaffDetailDto>(DomainError.NotFound(StaffErrors.StaffGetByIdNotFound))
            : Result.Success(detail);
    }
}
