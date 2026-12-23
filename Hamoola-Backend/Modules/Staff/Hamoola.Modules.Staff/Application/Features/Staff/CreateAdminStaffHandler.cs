using System.Text.RegularExpressions;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;

namespace Hamoola.Modules.Staff.Application.Features.Staff;

public sealed record CreateAdminStaffCommand(
    string FullNameAr,
    string FullNameEn,
    string Email,
    string DepartmentCode,
    string InitialPassword,
    IReadOnlyList<string>? DirectPermissionCodes,
    Guid ActorStaffId,
    string AuditReason,
    string? RoleCode = null);

public sealed partial class CreateAdminStaffHandler(
    IAdminStaffWriteRepository writeRepository,
    IAdminAuthPolicyProvider authPolicyProvider,
    IAdminPasswordHasher passwordHasher,
    TimeProvider timeProvider)
{
    [GeneratedRegex(@"^[^@\s]+@[^@\s.]+\.[^@\s]+$", RegexOptions.CultureInvariant)]
    private static partial Regex EmailPattern();

    public async Task<Result<AdminStaffDetailDto>> HandleAsync(
        CreateAdminStaffCommand command,
        CancellationToken cancellationToken)
    {
        if (command.ActorStaffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Forbidden(StaffErrors.StaffCreateForbidden));
        }

        var fullNameAr = command.FullNameAr?.Trim() ?? string.Empty;
        var fullNameEn = command.FullNameEn?.Trim() ?? string.Empty;
        var email = command.Email?.Trim().ToLowerInvariant() ?? string.Empty;
        var dept = command.DepartmentCode?.Trim().ToUpperInvariant() ?? string.Empty;

        if (fullNameAr.Length is 0 or > 150 ||
            fullNameEn.Length is 0 or > 150 ||
            email.Length is < 5 or > 254 ||
            !EmailPattern().IsMatch(email) ||
            dept.Length is < 3 or > 30)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Validation(StaffErrors.StaffCreateInvalidInput));
        }

        var auditReason = command.AuditReason?.Trim() ?? string.Empty;
        if (auditReason.Length < 3)
        {
            return Result.Failure<AdminStaffDetailDto>(DomainError.Validation(StaffErrors.StaffCreateAuditReasonRequired));
        }

        var directPermissions = (command.DirectPermissionCodes ?? [])
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .Select(p => p.Trim().ToLowerInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        var policy = await authPolicyProvider.GetPolicyAsync(cancellationToken);
        var password = command.InitialPassword ?? string.Empty;
        if (password.Length < policy.PasswordMinLength)
        {
            return Result.Failure<AdminStaffDetailDto>(
                DomainError.Validation(StaffErrors.StaffCreateWeakPassword, policy.PasswordMinLength));
        }

        var normalizedRoleCode = string.IsNullOrWhiteSpace(command.RoleCode)
            ? null
            : command.RoleCode.Trim().ToUpperInvariant();

        if (string.Equals(normalizedRoleCode, "SUPER_ADMIN", StringComparison.Ordinal))
        {
            return Result.Failure<AdminStaffDetailDto>(
                DomainError.Forbidden(StaffErrors.StaffCreateSuperAdminSingletonLocked));
        }

        var passwordHash = passwordHasher.Hash(password);
        var persistenceRequest = new CreateAdminStaffPersistenceRequest(
            fullNameAr,
            fullNameEn,
            email,
            dept,
            passwordHash,
            directPermissions,
            command.ActorStaffId,
            auditReason,
            timeProvider.GetUtcNow(),
            normalizedRoleCode);

        return await writeRepository.CreateStaffAsync(persistenceRequest, cancellationToken);
    }
}
