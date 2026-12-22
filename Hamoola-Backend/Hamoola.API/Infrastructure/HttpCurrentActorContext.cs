using System.Security.Claims;
using Hamoola.BuildingBlocks.Identity;

namespace Hamoola.API.Infrastructure;

/// <summary>
/// Reads authenticated actor claims from JWT in all environments, and falls back
/// strictly in Development mode to X-Dev-Actor-* headers so load-lifecycle endpoints
/// can be verified independently of the Teammate's Identity/Login endpoints.
/// </summary>
internal sealed class HttpCurrentActorContext(
    IHttpContextAccessor httpContextAccessor,
    IHostEnvironment hostEnvironment) : ICurrentActorContext
{
    private static readonly Guid DefaultDevActorId =
        Guid.Parse("00000000-0000-0000-0000-000000000001");

    public bool IsAuthenticated
    {
        get
        {
            var context = httpContextAccessor.HttpContext;
            if (context?.User?.Identity?.IsAuthenticated == true) return true;

            if (hostEnvironment.IsDevelopment() && context is not null)
            {
                var hasDevActor = Guid.TryParse(context.Request.Headers["X-Dev-Actor-Id"].FirstOrDefault(), out _);
                var hasDevRole = !string.IsNullOrWhiteSpace(context.Request.Headers["X-Dev-Actor-Role"].FirstOrDefault());
                return hasDevActor || hasDevRole;
            }

            return false;
        }
    }

    public Guid? ActorUserId
    {
        get
        {
            var context = httpContextAccessor.HttpContext;
            var claimVal = context?.User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? context?.User.FindFirstValue("sub");
            if (Guid.TryParse(claimVal, out var parsed)) return parsed;

            if (hostEnvironment.IsDevelopment() && context is not null)
            {
                var header = context.Request.Headers["X-Dev-Actor-Id"].FirstOrDefault();
                if (Guid.TryParse(header, out var devId)) return devId;

                var hasDevRole = !string.IsNullOrWhiteSpace(context.Request.Headers["X-Dev-Actor-Role"].FirstOrDefault());
                if (hasDevRole) return DefaultDevActorId;
            }

            return null;
        }
    }

    public Guid? AccountId
    {
        get
        {
            var context = httpContextAccessor.HttpContext;
            var claimVal = context?.User.FindFirstValue("account_id")
                ?? context?.User.FindFirstValue("portal_account_id");
            if (Guid.TryParse(claimVal, out var parsed)) return parsed;

            if (hostEnvironment.IsDevelopment() && context is not null)
            {
                var header = context.Request.Headers["X-Dev-Account-Id"].FirstOrDefault();
                if (Guid.TryParse(header, out var devAccountId)) return devAccountId;
            }

            return null;
        }
    }

    public string? AccountType
    {
        get
        {
            var context = httpContextAccessor.HttpContext;
            var claimVal = context?.User.FindFirstValue("account_type");
            if (!string.IsNullOrWhiteSpace(claimVal)) return claimVal.Trim();

            if (hostEnvironment.IsDevelopment() && context is not null)
            {
                var header = context.Request.Headers["X-Dev-Account-Type"].FirstOrDefault();
                if (!string.IsNullOrWhiteSpace(header)) return header.Trim();
            }

            return null;
        }
    }

    public string? VerificationStatus
    {
        get
        {
            var context = httpContextAccessor.HttpContext;
            var claimVal = context?.User.FindFirstValue("verification_status");
            if (!string.IsNullOrWhiteSpace(claimVal)) return claimVal.Trim();

            if (hostEnvironment.IsDevelopment() && context is not null)
            {
                var header = context.Request.Headers["X-Dev-Verification-Status"].FirstOrDefault();
                if (!string.IsNullOrWhiteSpace(header)) return header.Trim();
            }

            return null;
        }
    }

    public string? TokenPurpose
    {
        get
        {
            var context = httpContextAccessor.HttpContext;
            var claimVal = context?.User.FindFirstValue("token_purpose");
            if (!string.IsNullOrWhiteSpace(claimVal)) return claimVal.Trim();

            if (hostEnvironment.IsDevelopment() && context is not null)
            {
                var header = context.Request.Headers["X-Dev-Token-Purpose"].FirstOrDefault();
                if (!string.IsNullOrWhiteSpace(header)) return header.Trim();
            }

            return null;
        }
    }

    public string? ActorRole
    {
        get
        {
            var context = httpContextAccessor.HttpContext;
            var role = context?.User.FindFirstValue(ClaimTypes.Role)
                ?? context?.User.FindFirstValue("role");
            if (!string.IsNullOrWhiteSpace(role)) return role;

            if (hostEnvironment.IsDevelopment() && context is not null)
            {
                var headerRole = context.Request.Headers["X-Dev-Actor-Role"].FirstOrDefault();
                if (!string.IsNullOrWhiteSpace(headerRole)) return headerRole.Trim();
            }

            return null;
        }
    }

    public bool IsInAnyRole(params string[] allowedRoles)
    {
        var current = ActorRole;
        if (string.IsNullOrWhiteSpace(current)) return false;
        return allowedRoles.Contains(current, StringComparer.OrdinalIgnoreCase);
    }
}
