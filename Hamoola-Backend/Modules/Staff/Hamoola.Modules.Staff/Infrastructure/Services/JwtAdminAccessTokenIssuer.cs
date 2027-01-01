using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain.Entities;

namespace Hamoola.Modules.Staff.Infrastructure.Services;

/// <summary>
/// Issues JWT Access Tokens strictly scoped to internal Hamoola staff (<c>token_purpose = admin_access</c>).
/// </summary>
internal sealed class JwtAdminAccessTokenIssuer(IHamoolaJwtIssuer jwtIssuer) : IAdminAccessTokenIssuer
{
    public AdminAccessTokenResult IssueAccessToken(
        AdminStaff staff,
        IReadOnlyList<string> roles,
        int lifetimeMinutes,
        Guid? tokenFamilyId = null)
    {
        var canonicalActorRole = ActorRoleMapper.MapStaffRole(roles);
        var claims = new Dictionary<string, object?>(StringComparer.Ordinal)
        {
            [HamoolaAuthConstants.SubjectClaim] = staff.Id.ToString("D"),
            [HamoolaAuthConstants.RoleClaim] = canonicalActorRole,
            [HamoolaAuthConstants.StaffRoleClaim] = roles.FirstOrDefault() ?? string.Empty,
            [HamoolaAuthConstants.EmployeeCodeClaim] = staff.EmployeeCode,
            [HamoolaAuthConstants.DepartmentCodeClaim] = staff.DepartmentCode,
            ["roles"] = roles,
            ["is_system_protected"] = staff.IsSystemProtected,
            [HamoolaAuthConstants.TokenPurposeClaim] = HamoolaAuthConstants.AdminAccessTokenPurpose,
            [HamoolaAuthConstants.TokenVersionClaim] = staff.TokenVersion
        };

        if (tokenFamilyId.HasValue && tokenFamilyId.Value != Guid.Empty)
        {
            claims[HamoolaAuthConstants.TokenFamilyIdClaim] = tokenFamilyId.Value.ToString("D");
        }

        var issued = jwtIssuer.IssueToken(claims, lifetimeMinutes);
        return new AdminAccessTokenResult(issued.Token, issued.ExpiresAt);
    }
}
