using System.IdentityModel.Tokens.Jwt;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Issues and validates short-lived signed JWT tokens scoped strictly to post-OTP password setup.
/// </summary>
internal sealed class JwtSetupTokenIssuer(
    IOptions<JwtOptions> jwtOptions,
    IHamoolaJwtIssuer jwtIssuer,
    ILogger<JwtSetupTokenIssuer>? logger = null) : ISetupTokenIssuer, ISetupTokenValidator
{
    private static readonly JwtSecurityTokenHandler TokenHandler = new() { MapInboundClaims = false };

    public SetupTokenResult IssuePasswordSetupToken(
        Guid userId,
        Guid portalAccountId,
        Guid otpId,
        UserRole role,
        string portalCode,
        OtpPurpose sourcePurpose,
        int lifetimeMinutes)
    {
        var claims = new Dictionary<string, object?>(StringComparer.Ordinal)
        {
            [JwtRegisteredClaimNames.Sub] = userId.ToString("D"),
            [JwtRegisteredClaimNames.Jti] = Guid.CreateVersion7().ToString("D"),
            [JwtTokenHelper.AccountIdClaim] = portalAccountId.ToString("D"),
            [JwtTokenHelper.OtpIdClaim] = otpId.ToString("D"),
            [JwtTokenHelper.RoleClaim] = IdentityEnumCodec.ToDatabaseValue(role),
            [JwtTokenHelper.PortalClaim] = portalCode,
            [JwtTokenHelper.TokenPurposeClaim] = JwtTokenHelper.SetupTokenPurpose,
            [JwtTokenHelper.OtpPurposeClaim] = IdentityEnumCodec.ToDatabaseValue(sourcePurpose)
        };

        var issued = jwtIssuer.IssueToken(claims, lifetimeMinutes);
        return new SetupTokenResult(issued.Token, issued.ExpiresAt);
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
            var parameters = JwtTokenHelper.BuildValidationParameters(jwtOptions.Value);
            var principal = TokenHandler.ValidateToken(token.Trim(), parameters, out _);

            var purpose = principal.FindFirst(JwtTokenHelper.TokenPurposeClaim)?.Value;
            if (!string.Equals(purpose, JwtTokenHelper.SetupTokenPurpose, StringComparison.Ordinal))
            {
                return false;
            }

            var rawAccountId = principal.FindFirst(JwtTokenHelper.AccountIdClaim)?.Value
                ?? principal.FindFirst(JwtTokenHelper.LegacyPortalAccountIdClaim)?.Value;

            if (!Guid.TryParse(principal.FindFirst(JwtRegisteredClaimNames.Sub)?.Value, out var userId) ||
                !Guid.TryParse(rawAccountId, out var portalAccountId) ||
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
        catch (Exception ex) when (ex is SecurityTokenException or ArgumentException)
        {
            logger?.LogDebug(ex, "Rejected invalid or expired setup_password token.");
            return false;
        }
    }
}
