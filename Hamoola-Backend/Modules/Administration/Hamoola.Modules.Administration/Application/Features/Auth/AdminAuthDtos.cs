using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain.Enums;

namespace Hamoola.Modules.Administration.Application.Features.Auth;

public sealed record AdminStaffProfileDto(
    Guid StaffId,
    string EmployeeCode,
    string Email,
    string FullNameAr,
    string FullNameEn,
    string JobTitleAr,
    string JobTitleEn,
    string DepartmentCode,
    string DepartmentNameAr,
    string DepartmentNameEn,
    string EmploymentStatus,
    bool IsSystemProtected,
    bool IsSuperAdmin,
    IReadOnlyList<string> Roles,
    IReadOnlyList<string> Permissions,
    DateTimeOffset? LastLoginAt)
{
    public static AdminStaffProfileDto FromContext(AdminStaffAuthContext ctx)
    {
        var isSuperAdmin = ctx.ActiveRoles.Any(r => string.Equals(r, "SUPER_ADMIN", StringComparison.OrdinalIgnoreCase));
        return new AdminStaffProfileDto(
            ctx.Staff.Id,
            ctx.Staff.EmployeeCode,
            ctx.Staff.Email,
            ctx.Staff.FullNameAr,
            ctx.Staff.FullNameEn,
            ctx.Staff.JobTitleAr,
            ctx.Staff.JobTitleEn,
            ctx.Staff.DepartmentCode,
            ctx.DepartmentNameAr,
            ctx.DepartmentNameEn,
            AdminEnumCodec.ToDatabaseValue(ctx.Staff.EmploymentStatus),
            ctx.Staff.IsSystemProtected,
            isSuperAdmin,
            ctx.ActiveRoles,
            ctx.EffectivePermissions,
            ctx.Staff.LastLoginAt);
    }
}

public sealed record AdminLoginResponse(
    string AccessToken,
    string TokenType,
    DateTimeOffset ExpiresAt,
    AdminStaffProfileDto Staff);
