using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Staff;

namespace Hamoola.Modules.Administration.Application.Abstractions;

public sealed record CreateAdminStaffPersistenceRequest(
    string FullNameAr,
    string FullNameEn,
    string JobTitleAr,
    string JobTitleEn,
    string NormalizedEmail,
    string DepartmentCode,
    string PasswordHash,
    IReadOnlyList<string> RoleCodes,
    IReadOnlyList<string> DirectPermissionCodes,
    Guid ActorStaffId,
    string AuditReason,
    DateTimeOffset Now);

public sealed record UpdateAdminStaffAccessPersistenceRequest(
    Guid StaffId,
    string DepartmentCode,
    IReadOnlyList<string> RoleCodes,
    IReadOnlyList<string> DirectPermissionCodes,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason);

public interface IAdminStaffWriteRepository
{
    Task<Result<AdminStaffDetailDto>> CreateStaffAsync(
        CreateAdminStaffPersistenceRequest request,
        CancellationToken cancellationToken);

    Task<Result<AdminStaffDetailDto>> UpdateStaffAccessAsync(
        UpdateAdminStaffAccessPersistenceRequest request,
        CancellationToken cancellationToken);
}
