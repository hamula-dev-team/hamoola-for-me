using Hamoola.Modules.Administration.Domain.Entities;

namespace Hamoola.Modules.Administration.Application.Abstractions;

public sealed record AdminAccessTokenResult(string Token, DateTimeOffset ExpiresAt);

public interface IAdminAccessTokenIssuer
{
    AdminAccessTokenResult IssueAccessToken(
        AdminStaff staff,
        IReadOnlyList<string> roles,
        int lifetimeMinutes);
}
