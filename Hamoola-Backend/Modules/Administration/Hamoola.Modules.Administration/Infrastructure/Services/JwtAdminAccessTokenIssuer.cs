using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain.Entities;

namespace Hamoola.Modules.Administration.Infrastructure.Services;

/// <summary>
/// Issues JWT Access Tokens strictly scoped to internal Hamoola administration (<c>token_purpose = admin_access</c>).
/// </summary>
internal sealed class JwtAdminAccessTokenIssuer(IHamoolaJwtIssuer jwtIssuer) : IAdminAccessTokenIssuer
{
    public AdminAccessTokenResult IssueAccessToken(
        AdminStaff staff,
        IReadOnlyList<string> roles,
        int lifetimeMinutes)
    {
        var claims = new Dictionary<string, object?>(StringComparer.Ordinal)
        {
            [HamoolaAuthConstants.SubjectClaim] = staff.Id.ToString("D"),
            ["employee_code"] = staff.EmployeeCode,
            ["department_code"] = staff.DepartmentCode,
            ["roles"] = roles,
            ["is_system_protected"] = staff.IsSystemProtected,
            [HamoolaAuthConstants.TokenPurposeClaim] = HamoolaAuthConstants.AdminAccessTokenPurpose
        };

        var issued = jwtIssuer.IssueToken(claims, lifetimeMinutes);
        return new AdminAccessTokenResult(issued.Token, issued.ExpiresAt);
    }
}
