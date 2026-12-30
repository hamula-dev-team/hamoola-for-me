using Hamoola.Modules.Identity.Domain.Entities;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record AccessTokenResult(string Token, DateTimeOffset ExpiresAt);

public interface IAccessTokenIssuer
{
    AccessTokenResult IssueAccessToken(
        User user,
        UserPortalAccount account,
        int lifetimeMinutes,
        Guid? tokenFamilyId = null,
        Guid? trustedDeviceId = null);
}
