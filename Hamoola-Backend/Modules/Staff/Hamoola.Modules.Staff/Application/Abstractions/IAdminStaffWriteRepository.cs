using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Features.Staff;

namespace Hamoola.Modules.Staff.Application.Abstractions;

public sealed record CreateAdminStaffPersistenceRequest(
    string FullNameAr,
    string FullNameEn,
    string NormalizedEmail,
    string DepartmentCode,
    string PasswordHash,
    IReadOnlyList<string> DirectPermissionCodes,
    Guid ActorStaffId,
    string AuditReason,
    DateTimeOffset Now,
    string? RoleCode = null);

public sealed record UpdateAdminStaffAccessPersistenceRequest(
    Guid StaffId,
    string DepartmentCode,
    IReadOnlyList<string>? RequestedRoleCodes,
    IReadOnlyList<string> DirectPermissionCodes,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string? AuditReason = null,
    string? ExpectedRowVersion = null,
    IReadOnlyList<string>? DeniedPermissionCodes = null);

public sealed record ChangeAdminStaffStatusPersistenceRequest(
    Guid StaffId,
    string TargetStatus,
    string? NormalizedStatusReason,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason,
    string? ExpectedRowVersion = null);

public sealed record ResetAdminStaffPasswordPersistenceRequest(
    Guid StaffId,
    string NewPasswordHash,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason,
    string? ExpectedRowVersion = null);

public sealed record UnlockAdminStaffPersistenceRequest(
    Guid StaffId,
    DateTimeOffset ExpectedUpdatedAt,
    Guid ActorStaffId,
    string AuditReason,
    string? ExpectedRowVersion = null);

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
