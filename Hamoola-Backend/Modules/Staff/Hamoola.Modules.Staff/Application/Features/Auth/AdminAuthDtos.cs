using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain.Enums;

namespace Hamoola.Modules.Staff.Application.Features.Auth;

/// <summary>Authenticated internal staff profile, roles, and effective permissions projection.</summary>
public sealed record AdminStaffProfileDto(
    Guid StaffId,
    string EmployeeCode,
    string Email,
    string FullNameAr,
    string FullNameEn,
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

/// <summary>Internal staff authentication response containing bearer token and staff profile.</summary>
public sealed record AdminLoginResponse(
    string AccessToken,
    string TokenType,
    DateTimeOffset ExpiresAt,
    AdminStaffProfileDto Staff,
    string? RefreshToken = null,
    DateTimeOffset? RefreshExpiresAt = null);
