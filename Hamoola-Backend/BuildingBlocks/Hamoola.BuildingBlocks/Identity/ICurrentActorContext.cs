namespace Hamoola.BuildingBlocks.Identity;

/// <summary>
/// Unified abstraction exposing authenticated actor claims across all Hamoola bounded contexts.
/// </summary>
public interface ICurrentActorContext
{
    /// <summary>Indicates whether the current HTTP request carries an authenticated actor principal.</summary>
    bool IsAuthenticated { get; }

    /// <summary>Global user ID (<c>users.id</c>) or internal staff ID (<c>staff_members.id</c>) from <c>sub</c>.</summary>
    Guid? ActorUserId { get; }

    /// <summary>Portal account ID (<c>user_portal_accounts.id</c>) from <c>account_id</c>; <c>null</c> for internal staff.</summary>
    Guid? AccountId { get; }

    /// <summary>Canonical cross-team actor role from <see cref="HamoolaActorRoles"/>.</summary>
    string? ActorRole { get; }

    /// <summary>Granular portal account type (e.g., <c>SHIPPER_INDIVIDUAL</c>, <c>SHIPPER_BUSINESS</c>).</summary>
    string? AccountType => null;

    /// <summary>Portal account verification lifecycle status (<c>UNVERIFIED</c>, <c>UNDER_REVIEW</c>, <c>VERIFIED</c>, <c>REJECTED</c>).</summary>
    string? VerificationStatus => null;

    /// <summary>Scoped token purpose (<c>access</c> or <c>admin_access</c>).</summary>
    string? TokenPurpose => null;

    /// <summary>Checks whether <see cref="ActorRole"/> matches any of the supplied <paramref name="roles"/>.</summary>
    bool IsInRole(params string[] roles) =>
        !string.IsNullOrWhiteSpace(ActorRole)
        && roles.Any(r => string.Equals(r, ActorRole, StringComparison.OrdinalIgnoreCase));

    /// <summary>Alias for <see cref="IsInRole"/> kept for cross-module contract compatibility.</summary>
    bool IsInAnyRole(params string[] allowedRoles) => IsInRole(allowedRoles);
}
