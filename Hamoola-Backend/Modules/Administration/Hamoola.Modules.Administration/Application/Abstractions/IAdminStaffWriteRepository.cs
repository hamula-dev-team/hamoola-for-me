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

public sealed record ChangeAdminStaffStatusPersistenceRequest(
    Guid StaffId,
    string TargetStatus,
    string? NormalizedStatusReason,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason);

public sealed record ResetAdminStaffPasswordPersistenceRequest(
    Guid StaffId,
    string NewPasswordHash,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason);

public sealed record UnlockAdminStaffPersistenceRequest(
    Guid StaffId,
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

    Task<Result<AdminStaffDetailDto>> ChangeStaffStatusAsync(
        ChangeAdminStaffStatusPersistenceRequest request,
        CancellationToken cancellationToken);

    Task<Result<AdminStaffDetailDto>> ResetStaffPasswordAsync(
        ResetAdminStaffPasswordPersistenceRequest request,
        CancellationToken cancellationToken);

    Task<Result<AdminStaffDetailDto>> UnlockStaffAsync(
        UnlockAdminStaffPersistenceRequest request,
        CancellationToken cancellationToken);
}
