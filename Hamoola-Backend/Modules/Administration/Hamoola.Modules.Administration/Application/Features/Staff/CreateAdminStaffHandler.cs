using System.Text.RegularExpressions;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain;

namespace Hamoola.Modules.Administration.Application.Features.Staff;

public sealed record CreateAdminStaffCommand(
    string FullNameAr,
    string FullNameEn,
    string JobTitleAr,
    string JobTitleEn,
    string Email,
    string DepartmentCode,
    string InitialPassword,
    IReadOnlyList<string> RoleCodes,
    IReadOnlyList<string>? DirectPermissionCodes,
    Guid ActorStaffId,
    string AuditReason);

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
            return Result.Failure<AdminStaffDetailDto>(Error.Forbidden(AdministrationErrors.StaffCreateForbidden));
        }

        var fullNameAr = command.FullNameAr?.Trim() ?? string.Empty;
        var fullNameEn = command.FullNameEn?.Trim() ?? string.Empty;
        var jobTitleAr = command.JobTitleAr?.Trim() ?? string.Empty;
        var jobTitleEn = command.JobTitleEn?.Trim() ?? string.Empty;
        var email = command.Email?.Trim().ToLowerInvariant() ?? string.Empty;
        var dept = command.DepartmentCode?.Trim().ToUpperInvariant() ?? string.Empty;

        if (fullNameAr.Length is 0 or > 150 ||
            fullNameEn.Length is 0 or > 150 ||
            jobTitleAr.Length is 0 or > 100 ||
            jobTitleEn.Length is 0 or > 100 ||
            email.Length is < 5 or > 254 ||
            !EmailPattern().IsMatch(email) ||
            dept.Length is < 3 or > 30)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffCreateInvalidInput));
        }

        var auditReason = command.AuditReason?.Trim() ?? string.Empty;
        if (auditReason.Length < 3)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffCreateAuditReasonRequired));
        }

        var roles = (command.RoleCodes ?? [])
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => r.Trim().ToUpperInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        if (roles.Length == 0)
        {
            return Result.Failure<AdminStaffDetailDto>(Error.Validation(AdministrationErrors.StaffCreateAtLeastOneRoleRequired));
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
                Error.Validation(
                    AdministrationErrors.StaffCreateWeakPassword,
                    new Dictionary<string, object?> { ["minLength"] = policy.PasswordMinLength }));
        }

        var passwordHash = passwordHasher.Hash(password);
        var persistenceRequest = new CreateAdminStaffPersistenceRequest(
            fullNameAr,
            fullNameEn,
            jobTitleAr,
            jobTitleEn,
            email,
            dept,
            passwordHash,
            roles,
            directPermissions,
            command.ActorStaffId,
            auditReason,
            timeProvider.GetUtcNow());

        return await writeRepository.CreateStaffAsync(persistenceRequest, cancellationToken);
    }
}
