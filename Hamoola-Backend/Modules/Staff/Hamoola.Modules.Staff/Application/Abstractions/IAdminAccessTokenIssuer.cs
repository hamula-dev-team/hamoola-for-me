using Hamoola.Modules.Staff.Domain.Entities;

namespace Hamoola.Modules.Staff.Application.Abstractions;

public sealed record AdminAccessTokenResult(string Token, DateTimeOffset ExpiresAt);

public interface IAdminAccessTokenIssuer
{
    AdminAccessTokenResult IssueAccessToken(
        AdminStaff staff,
        IReadOnlyList<string> roles,
        int lifetimeMinutes,
        Guid? tokenFamilyId = null);
}
