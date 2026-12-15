using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain.Enums;
using Hamoola.Modules.Identity.Infrastructure.Options;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Issues short-lived signed JWT tokens scoped strictly to post-OTP password setup/reset.
/// </summary>
internal sealed class JwtSetupTokenIssuer(
    IOptions<JwtOptions> jwtOptions,
    TimeProvider timeProvider) : ISetupTokenIssuer
{
    public SetupTokenResult IssuePasswordSetupToken(
        Guid userId,
        Guid portalAccountId,
        UserRole role,
        string portalCode,
        OtpPurpose sourcePurpose,
        int lifetimeMinutes)
    {
        var opts = jwtOptions.Value;
        var now = timeProvider.GetUtcNow();
        var expires = now.AddMinutes(Math.Max(1, lifetimeMinutes));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(opts.SigningKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new Claim[]
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString("D")),
            new(JwtRegisteredClaimNames.Jti, Guid.CreateVersion7().ToString("D")),
            new("portal_account_id", portalAccountId.ToString("D")),
            new("role", IdentityEnumCodec.ToDatabaseValue(role)),
            new("portal", portalCode),
            new("token_purpose", "setup_password"),
            new("otp_purpose", IdentityEnumCodec.ToDatabaseValue(sourcePurpose))
        };

        var token = new JwtSecurityToken(
            issuer: opts.Issuer,
            audience: opts.Audience,
            claims: claims,
            notBefore: now.UtcDateTime,
            expires: expires.UtcDateTime,
            signingCredentials: credentials);

        var serialized = new JwtSecurityTokenHandler().WriteToken(token);
        return new SetupTokenResult(serialized, expires);
    }
}
