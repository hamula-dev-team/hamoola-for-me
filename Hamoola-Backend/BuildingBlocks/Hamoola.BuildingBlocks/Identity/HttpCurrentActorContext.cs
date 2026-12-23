using System.Security.Claims;
using Hamoola.BuildingBlocks.Security;
using Microsoft.AspNetCore.Http;

namespace Hamoola.BuildingBlocks.Identity;

/// <summary>
/// Reads authenticated actor identity claims from <see cref="IHttpContextAccessor"/> consistently across modules.
/// </summary>
internal sealed class HttpCurrentActorContext(IHttpContextAccessor httpContextAccessor) : ICurrentActorContext
{
    private ClaimsPrincipal? Principal => httpContextAccessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public Guid? ActorUserId => ParseGuidClaim(ClaimTypes.NameIdentifier, HamoolaAuthConstants.SubjectClaim);

    public Guid? AccountId => ParseGuidClaim(HamoolaAuthConstants.AccountIdClaim, HamoolaAuthConstants.LegacyPortalAccountIdClaim);

    public string? ActorRole => FindClaimValue(ClaimTypes.Role, HamoolaAuthConstants.RoleClaim);

    public string? AccountType => FindClaimValue(HamoolaAuthConstants.AccountTypeClaim);

    public string? VerificationStatus => FindClaimValue(HamoolaAuthConstants.VerificationStatusClaim);

    public string? TokenPurpose => FindClaimValue(HamoolaAuthConstants.TokenPurposeClaim);

    public bool IsInRole(params string[] roles)
    {
        var current = ActorRole;
        if (string.IsNullOrWhiteSpace(current))
        {
            return false;
        }

        return roles.Any(r => string.Equals(r, current, StringComparison.OrdinalIgnoreCase));
    }

    private Guid? ParseGuidClaim(params string[] claimTypes)
    {
        var raw = FindClaimValue(claimTypes);
        return Guid.TryParse(raw, out var parsed) && parsed != Guid.Empty ? parsed : null;
    }

    private string? FindClaimValue(params string[] claimTypes)
    {
        var principal = Principal;
        if (principal is null)
        {
            return null;
        }

        foreach (var claimType in claimTypes)
        {
            var value = principal.FindFirst(claimType)?.Value;
            if (!string.IsNullOrWhiteSpace(value))
            {
                return value;
            }
        }

        return null;
    }
}
