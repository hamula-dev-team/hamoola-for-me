using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Hamoola.Modules.Identity.Infrastructure.Options;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Issues JWT Access Tokens scoped strictly to authenticated operational API access (<c>token_purpose = access</c>).
/// </summary>
internal sealed class JwtAccessTokenIssuer(
    IOptions<JwtOptions> jwtOptions,
    TimeProvider timeProvider) : IAccessTokenIssuer
{
    public AccessTokenResult IssueAccessToken(User user, UserPortalAccount account, int lifetimeMinutes)
    {
        var claims = new Claim[]
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString("D")),
            new(JwtRegisteredClaimNames.Jti, Guid.CreateVersion7().ToString("D")),
            new(JwtTokenHelper.PortalAccountIdClaim, account.Id.ToString("D")),
            new(JwtTokenHelper.RoleClaim, IdentityEnumCodec.ToDatabaseValue(user.PrimaryRole)),
            new(JwtTokenHelper.PortalClaim, account.PortalCode),
            new(JwtTokenHelper.AccountTypeClaim, IdentityEnumCodec.ToDatabaseValue(account.AccountType)),
            new(JwtTokenHelper.TokenPurposeClaim, JwtTokenHelper.AccessTokenPurpose)
        };

        var (serialized, expires) = JwtTokenHelper.CreateSignedJwt(
            jwtOptions.Value,
            timeProvider.GetUtcNow(),
            lifetimeMinutes,
            claims);

        return new AccessTokenResult(serialized, expires);
    }
}
