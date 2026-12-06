using System.Globalization;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Hamoola.Identity.Application;
using Microsoft.IdentityModel.Tokens;

namespace Hamoola.Identity.Infrastructure;

public sealed class IdentityAccessTokenIssuer(IdentityTokenOptions options) : IIdentityAccessTokenIssuer
{
    public IdentityAccessToken Issue(
        Guid userId,
        Guid sessionId,
        DateTimeOffset issuedAtUtc,
        IReadOnlyCollection<string>? roles = null,
        string? securityStamp = null,
        string? accountStatus = null,
        string? accessScope = null)
    {
        var tokenId = Guid.NewGuid().ToString("N");
        var expiresAtUtc = issuedAtUtc + IdentityTokenOptions.AccessTokenLifetime;
        var claims = new List<Claim>
        {
            new Claim(JwtRegisteredClaimNames.Sub, userId.ToString("D")),
            new Claim(JwtRegisteredClaimNames.Jti, tokenId),
            new Claim(JwtRegisteredClaimNames.Iat,
                issuedAtUtc.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture), ClaimValueTypes.Integer64),
            new Claim("sid", sessionId.ToString("D"))
        };
        if (!string.IsNullOrWhiteSpace(securityStamp))
        {
            claims.Add(new Claim(IdentityAccessTokenClaims.SecurityStamp, securityStamp));
        }
        if (!string.IsNullOrWhiteSpace(accountStatus))
        {
            claims.Add(new Claim(IdentityAccessTokenClaims.AccountStatus, accountStatus));
        }
        if (!string.IsNullOrWhiteSpace(accessScope))
        {
            claims.Add(new Claim(IdentityAccessTokenClaims.AccessScope, accessScope));
        }
        if (roles is not null)
        {
            claims.AddRange(roles.Select(role => new Claim(ClaimTypes.Role, role)));
        }
        var signingKey = new SymmetricSecurityKey(options.CurrentSigningKey) { KeyId = options.CurrentKeyId };
        var token = new JwtSecurityToken(
            issuer: options.Issuer,
            audience: options.Audience,
            claims: claims,
            notBefore: issuedAtUtc.UtcDateTime,
            expires: expiresAtUtc.UtcDateTime,
            signingCredentials: new SigningCredentials(signingKey, SecurityAlgorithms.HmacSha256));
        token.Header[JwtHeaderParameterNames.Kid] = options.CurrentKeyId;

        return new IdentityAccessToken(new JwtSecurityTokenHandler().WriteToken(token), expiresAtUtc, tokenId);
    }
}
