using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Security;
using Microsoft.IdentityModel.Tokens;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

internal static class JwtTokenHelper
{
    public const string TokenPurposeClaim = HamoolaAuthConstants.TokenPurposeClaim;
    public const string SetupTokenPurpose = HamoolaAuthConstants.SetupPasswordTokenPurpose;
    public const string AccessTokenPurpose = HamoolaAuthConstants.AccessTokenPurpose;
    public const string PortalAccountIdClaim = "portal_account_id";
    public const string RoleClaim = "role";
    public const string PortalClaim = "portal";
    public const string AccountTypeClaim = "account_type";
    public const string OtpPurposeClaim = "otp_purpose";
    public const string OtpIdClaim = "otp_id";

    public static TokenValidationParameters BuildValidationParameters(JwtOptions options)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(options.SigningKey));
        return new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = options.Issuer,
            ValidateAudience = true,
            ValidAudience = options.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = key,
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(15),
            NameClaimType = JwtRegisteredClaimNames.Sub,
            RoleClaimType = RoleClaim
        };
    }

    public static (string Token, DateTimeOffset ExpiresAt) CreateSignedJwt(
        JwtOptions options,
        DateTimeOffset nowUtc,
        int lifetimeMinutes,
        IEnumerable<Claim> claims)
    {
        var expires = nowUtc.AddMinutes(Math.Max(1, lifetimeMinutes));
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(options.SigningKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: options.Issuer,
            audience: options.Audience,
            claims: claims,
            notBefore: nowUtc.UtcDateTime,
            expires: expires.UtcDateTime,
            signingCredentials: credentials);

        var serialized = new JwtSecurityTokenHandler().WriteToken(token);
        return (serialized, expires);
    }
}
