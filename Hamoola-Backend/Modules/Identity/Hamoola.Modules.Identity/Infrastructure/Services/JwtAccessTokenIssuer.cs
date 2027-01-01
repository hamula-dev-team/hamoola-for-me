using System.IdentityModel.Tokens.Jwt;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Issues JWT Access Tokens scoped strictly to authenticated operational API access (<c>token_purpose = access</c>).
/// </summary>
internal sealed class JwtAccessTokenIssuer(IHamoolaJwtIssuer jwtIssuer) : IAccessTokenIssuer
{
    public AccessTokenResult IssueAccessToken(
        User user,
        UserPortalAccount account,
        int lifetimeMinutes,
        Guid? tokenFamilyId = null,
        Guid? trustedDeviceId = null)
    {
        var dbAccountType = IdentityEnumCodec.ToDatabaseValue(account.AccountType);
        var dbPrimaryRole = IdentityEnumCodec.ToDatabaseValue(user.PrimaryRole);
        var dbVerificationStatus = IdentityEnumCodec.ToDatabaseValue(account.VerificationStatus);
        var canonicalActorRole = ActorRoleMapper.MapExternalPortalRole(dbAccountType, dbPrimaryRole);

        var claims = new Dictionary<string, object?>(StringComparer.Ordinal)
        {
            [JwtRegisteredClaimNames.Sub] = user.Id.ToString("D"),
            [JwtRegisteredClaimNames.Jti] = Guid.CreateVersion7().ToString("D"),
            [JwtTokenHelper.AccountIdClaim] = account.Id.ToString("D"),
            [JwtTokenHelper.RoleClaim] = canonicalActorRole,
            [JwtTokenHelper.PortalClaim] = account.PortalCode,
            [JwtTokenHelper.CustomerCodeClaim] = user.CustomerCode,
            [JwtTokenHelper.AccountTypeClaim] = dbAccountType,
            [JwtTokenHelper.VerificationStatusClaim] = dbVerificationStatus,
            [JwtTokenHelper.TokenPurposeClaim] = JwtTokenHelper.AccessTokenPurpose,
            [HamoolaAuthConstants.TokenVersionClaim] = user.TokenVersion
        };

        if (tokenFamilyId.HasValue && tokenFamilyId.Value != Guid.Empty)
        {
            claims[HamoolaAuthConstants.TokenFamilyIdClaim] = tokenFamilyId.Value.ToString("D");
        }

        if (trustedDeviceId.HasValue && trustedDeviceId.Value != Guid.Empty)
        {
            claims[HamoolaAuthConstants.TrustedDeviceIdClaim] = trustedDeviceId.Value.ToString("D");
        }

        var issued = jwtIssuer.IssueToken(claims, lifetimeMinutes);
        return new AccessTokenResult(issued.Token, issued.ExpiresAt);
    }
}
