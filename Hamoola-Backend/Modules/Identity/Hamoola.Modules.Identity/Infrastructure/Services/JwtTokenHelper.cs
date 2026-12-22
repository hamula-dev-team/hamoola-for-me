using System.IdentityModel.Tokens.Jwt;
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
    public const string AccountIdClaim = HamoolaAuthConstants.AccountIdClaim;
    public const string LegacyPortalAccountIdClaim = HamoolaAuthConstants.LegacyPortalAccountIdClaim;
    public const string RoleClaim = HamoolaAuthConstants.RoleClaim;
    public const string PortalClaim = HamoolaAuthConstants.PortalClaim;
    public const string AccountTypeClaim = HamoolaAuthConstants.AccountTypeClaim;
    public const string VerificationStatusClaim = HamoolaAuthConstants.VerificationStatusClaim;
    public const string CustomerCodeClaim = HamoolaAuthConstants.CustomerCodeClaim;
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
}
