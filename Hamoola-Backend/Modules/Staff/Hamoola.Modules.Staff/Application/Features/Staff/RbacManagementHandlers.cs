using System.Text.RegularExpressions;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;

namespace Hamoola.Modules.Staff.Application.Features.Staff;

public sealed record CreateDepartmentCommand(
    string? Code,
    string NameAr,
    string NameEn,
    string DefaultRoleNameAr,
    string DefaultRoleNameEn,
    IReadOnlyList<string>? PermissionCodes,
    Guid ActorStaffId,
    string? RowVersion = null);

public sealed record UpdateDepartmentCommand(
    string DepartmentCode,
    string NameAr,
    string NameEn,
    bool IsActive,
    string DefaultRoleNameAr,
    string DefaultRoleNameEn,
    IReadOnlyList<string>? PermissionCodes,
    Guid ActorStaffId,
    string? RowVersion = null);

public sealed record UpdatePermissionCommand(
    string PermissionCode,
    string NameAr,
    string NameEn,
    string DepartmentCode,
    bool IsActive,
    Guid ActorStaffId,
    string? RowVersion = null);

public sealed record CreateRoleCommand(
    string? Code,
    string DepartmentCode,
    string NameAr,
    string NameEn,
    IReadOnlyList<string>? PermissionCodes,
    Guid ActorStaffId,
    string? RowVersion = null);

public sealed record UpdateRoleCommand(
    string RoleCode,
    string NameAr,
    string NameEn,
    bool IsActive,
    IReadOnlyList<string>? PermissionCodes,
    Guid ActorStaffId,
    string? RowVersion = null);

public sealed partial class CreateDepartmentHandler(
    IRbacManagementRepository repository,
    TimeProvider timeProvider)
{
    [GeneratedRegex(@"^[A-Z0-9_]{3,30}$", RegexOptions.CultureInvariant)]
    private static partial Regex CodeRegex();

    public async Task<Result<AdminDepartmentSummaryDto>> HandleAsync(
        CreateDepartmentCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessForbidden));
        }

        var nameAr = command.NameAr?.Trim() ?? string.Empty;
        var nameEn = command.NameEn?.Trim() ?? string.Empty;
        var roleNameAr = command.DefaultRoleNameAr?.Trim() ?? string.Empty;
        var roleNameEn = command.DefaultRoleNameEn?.Trim() ?? string.Empty;

        if (nameAr.Length is 0 or > 100 ||
            nameEn.Length is 0 or > 100 ||
            roleNameAr.Length is 0 or > 100 ||
            roleNameEn.Length is 0 or > 100)
        {
            return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Validation(StaffErrors.RbacDepartmentInvalidInput));
        }

        var rawCode = command.Code?.Trim().ToUpperInvariant();
        _ = timeProvider;
        var deptCode = string.IsNullOrWhiteSpace(rawCode)
            ? $"DEPT_{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}"
            : rawCode;

        if (!CodeRegex().IsMatch(deptCode))
        {
            return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Validation(StaffErrors.RbacDepartmentInvalidInput));
        }

        var roleCode = deptCode.Length <= 35 ? $"{deptCode}_ROLE" : deptCode;
        var perms = (command.PermissionCodes ?? [])
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .Select(p => p.Trim().ToLowerInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        return await repository.CreateDepartmentAsync(
            new CreateDepartmentPersistenceRequest(
                deptCode,
                roleCode,
                nameAr,
                nameEn,
                roleNameAr,
                roleNameEn,
                perms,
                command.ActorStaffId),
            cancellationToken);
    }
}

public sealed class UpdateDepartmentHandler(
    IRbacManagementRepository repository,
    IRealtimeEventPublisher? realtimePublisher = null)
{
    public async Task<Result<AdminDepartmentSummaryDto>> HandleAsync(
        UpdateDepartmentCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessForbidden));
        }

        var deptCode = command.DepartmentCode?.Trim().ToUpperInvariant() ?? string.Empty;
        var nameAr = command.NameAr?.Trim() ?? string.Empty;
        var nameEn = command.NameEn?.Trim() ?? string.Empty;
        var roleNameAr = command.DefaultRoleNameAr?.Trim() ?? string.Empty;
        var roleNameEn = command.DefaultRoleNameEn?.Trim() ?? string.Empty;

        if (deptCode.Length is < 3 or > 30 ||
            nameAr.Length is 0 or > 100 ||
            nameEn.Length is 0 or > 100 ||
            roleNameAr.Length is 0 or > 100 ||
            roleNameEn.Length is 0 or > 100)
        {
            return Result.Failure<AdminDepartmentSummaryDto>(DomainError.Validation(StaffErrors.RbacDepartmentInvalidInput));
        }

        var perms = (command.PermissionCodes ?? [])
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .Select(p => p.Trim().ToLowerInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        var result = await repository.UpdateDepartmentAsync(
            new UpdateDepartmentPersistenceRequest(
                deptCode,
                nameAr,
                nameEn,
                command.IsActive,
                roleNameAr,
                roleNameEn,
                perms,
                command.ActorStaffId,
                command.RowVersion),
            cancellationToken);

        if (result.IsSuccess && realtimePublisher is not null)
        {
            await realtimePublisher.SignalOutboxWakeupAsync("staff", cancellationToken);
        }

        return result;
    }
}

public sealed class UpdatePermissionHandler(
    IRbacManagementRepository repository,
    IRealtimeEventPublisher? realtimePublisher = null)
{
    public async Task<Result<AdminPermissionCatalogDto>> HandleAsync(
        UpdatePermissionCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminPermissionCatalogDto>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessForbidden));
        }

        var permCode = command.PermissionCode?.Trim().ToLowerInvariant() ?? string.Empty;
        var nameAr = command.NameAr?.Trim() ?? string.Empty;
        var nameEn = command.NameEn?.Trim() ?? string.Empty;
        var deptCode = command.DepartmentCode?.Trim().ToUpperInvariant() ?? string.Empty;

        if (permCode.Length is < 3 or > 60 ||
            nameAr.Length is 0 or > 120 ||
            nameEn.Length is 0 or > 120 ||
            deptCode.Length is < 3 or > 30)
        {
            return Result.Failure<AdminPermissionCatalogDto>(DomainError.Validation(StaffErrors.RbacPermissionInvalidInput));
        }

        if (!RowVersionToken.TryParse(command.RowVersion, out var expectedXmin))
        {
            return Result.Failure<AdminPermissionCatalogDto>(DomainError.Conflict("Common.Concurrency.InvalidToken"));
        }

        var result = await repository.UpdatePermissionAsync(
            new UpdatePermissionPersistenceRequest(
                permCode,
                nameAr,
                nameEn,
                deptCode,
                command.IsActive,
                command.ActorStaffId,
                RowVersionToken.Format(expectedXmin)),
            cancellationToken);

        if (result.IsSuccess && realtimePublisher is not null)
        {
            await realtimePublisher.SignalOutboxWakeupAsync("staff", cancellationToken);
        }

        return result;
    }
}

public sealed partial class CreateRoleHandler(
    IRbacManagementRepository repository,
    TimeProvider timeProvider)
{
    [GeneratedRegex(@"^[A-Z0-9_]{3,40}$", RegexOptions.CultureInvariant)]
    private static partial Regex RoleCodeRegex();

    public async Task<Result<AdminRoleCatalogDto>> HandleAsync(
        CreateRoleCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminRoleCatalogDto>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessForbidden));
        }

        var deptCode = command.DepartmentCode?.Trim().ToUpperInvariant() ?? string.Empty;
        var nameAr = command.NameAr?.Trim() ?? string.Empty;
        var nameEn = command.NameEn?.Trim() ?? string.Empty;

        if (deptCode.Length is < 3 or > 30 ||
            nameAr.Length is 0 or > 100 ||
            nameEn.Length is 0 or > 100)
        {
            return Result.Failure<AdminRoleCatalogDto>(DomainError.Validation(StaffErrors.RbacRoleInvalidInput));
        }

        var rawCode = command.Code?.Trim().ToUpperInvariant();
        _ = timeProvider;
        var roleCode = string.IsNullOrWhiteSpace(rawCode)
            ? $"{deptCode[..Math.Min(deptCode.Length, 16)]}_ROLE_{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}"
            : rawCode;

        if (!RoleCodeRegex().IsMatch(roleCode))
        {
            return Result.Failure<AdminRoleCatalogDto>(DomainError.Validation(StaffErrors.RbacRoleInvalidInput));
        }

        var perms = (command.PermissionCodes ?? [])
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .Select(p => p.Trim().ToLowerInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        return await repository.CreateRoleAsync(
            new CreateRolePersistenceRequest(roleCode, deptCode, nameAr, nameEn, perms, command.ActorStaffId),
            cancellationToken);
    }
}

public sealed class UpdateRoleHandler(
    IRbacManagementRepository repository,
    IRealtimeEventPublisher? realtimePublisher = null)
{
    public async Task<Result<AdminRoleCatalogDto>> HandleAsync(
        UpdateRoleCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminRoleCatalogDto>(DomainError.Forbidden(StaffErrors.StaffUpdateAccessForbidden));
        }

        var roleCode = command.RoleCode?.Trim().ToUpperInvariant() ?? string.Empty;
        var nameAr = command.NameAr?.Trim() ?? string.Empty;
        var nameEn = command.NameEn?.Trim() ?? string.Empty;

        if (roleCode.Length is < 3 or > 40 ||
            nameAr.Length is 0 or > 100 ||
            nameEn.Length is 0 or > 100)
        {
            return Result.Failure<AdminRoleCatalogDto>(DomainError.Validation(StaffErrors.RbacRoleInvalidInput));
        }

        var perms = (command.PermissionCodes ?? [])
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .Select(p => p.Trim().ToLowerInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        var result = await repository.UpdateRoleAsync(
            new UpdateRolePersistenceRequest(roleCode, nameAr, nameEn, command.IsActive, perms, command.ActorStaffId, command.RowVersion),
            cancellationToken);

        if (result.IsSuccess && realtimePublisher is not null)
        {
            await realtimePublisher.SignalOutboxWakeupAsync("staff", cancellationToken);
        }

        return result;
    }
}
