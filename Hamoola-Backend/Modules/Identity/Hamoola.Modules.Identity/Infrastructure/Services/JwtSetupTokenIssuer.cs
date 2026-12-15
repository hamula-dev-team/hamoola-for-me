using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain.Enums;
using Hamoola.Modules.Identity.Infrastructure.Options;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Issues and validates short-lived signed JWT tokens scoped strictly to post-OTP password setup.
/// </summary>
internal sealed class JwtSetupTokenIssuer(
    IOptions<JwtOptions> jwtOptions,
    TimeProvider timeProvider) : ISetupTokenIssuer, ISetupTokenValidator
{
    public SetupTokenResult IssuePasswordSetupToken(
        Guid userId,
        Guid portalAccountId,
        Guid otpId,
        UserRole role,
        string portalCode,
        OtpPurpose sourcePurpose,
        int lifetimeMinutes)
    {
        var claims = new Claim[]
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString("D")),
            new(JwtRegisteredClaimNames.Jti, Guid.CreateVersion7().ToString("D")),
            new(JwtTokenHelper.PortalAccountIdClaim, portalAccountId.ToString("D")),
            new(JwtTokenHelper.OtpIdClaim, otpId.ToString("D")),
            new(JwtTokenHelper.RoleClaim, IdentityEnumCodec.ToDatabaseValue(role)),
            new(JwtTokenHelper.PortalClaim, portalCode),
            new(JwtTokenHelper.TokenPurposeClaim, JwtTokenHelper.SetupTokenPurpose),
            new(JwtTokenHelper.OtpPurposeClaim, IdentityEnumCodec.ToDatabaseValue(sourcePurpose))
        };

        var (serialized, expires) = JwtTokenHelper.CreateSignedJwt(
            jwtOptions.Value,
            timeProvider.GetUtcNow(),
            lifetimeMinutes,
            claims);

        return new SetupTokenResult(serialized, expires);
    }

    public bool TryValidate(string token, out ValidatedSetupToken? claims)
    {
        claims = null;
        if (string.IsNullOrWhiteSpace(token))
        {
            return false;
        }

        try
        {
            var handler = new JwtSecurityTokenHandler { MapInboundClaims = false };
            var parameters = JwtTokenHelper.BuildValidationParameters(jwtOptions.Value);
            var principal = handler.ValidateToken(token.Trim(), parameters, out _);

            var purpose = principal.FindFirst(JwtTokenHelper.TokenPurposeClaim)?.Value;
            if (!string.Equals(purpose, JwtTokenHelper.SetupTokenPurpose, StringComparison.Ordinal))
            {
                return false;
            }

            if (!Guid.TryParse(principal.FindFirst(JwtRegisteredClaimNames.Sub)?.Value, out var userId) ||
                !Guid.TryParse(principal.FindFirst(JwtTokenHelper.PortalAccountIdClaim)?.Value, out var portalAccountId) ||
                !Guid.TryParse(principal.FindFirst(JwtTokenHelper.OtpIdClaim)?.Value, out var otpId))
            {
                return false;
            }

            var rawRole = principal.FindFirst(JwtTokenHelper.RoleClaim)?.Value;
            var portalCode = principal.FindFirst(JwtTokenHelper.PortalClaim)?.Value;
            var rawOtpPurpose = principal.FindFirst(JwtTokenHelper.OtpPurposeClaim)?.Value;

            if (!IdentityEnumCodec.TryParse<UserRole>(rawRole, out var role) ||
                string.IsNullOrWhiteSpace(portalCode) ||
                !IdentityEnumCodec.TryParse<OtpPurpose>(rawOtpPurpose, out var otpPurpose))
            {
                return false;
            }

            claims = new ValidatedSetupToken(userId, portalAccountId, otpId, role, portalCode, otpPurpose);
            return true;
        }
        catch
        {
            return false;
        }
    }
}
