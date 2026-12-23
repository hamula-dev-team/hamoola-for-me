namespace Hamoola.BuildingBlocks.Identity;

/// <summary>
/// Maps granular database role and account type codes into canonical <see cref="HamoolaActorRoles"/> JWT values.
/// </summary>
public static class ActorRoleMapper
{
    /// <summary>
    /// Maps an external portal <paramref name="accountType"/> (or fallback <paramref name="primaryRole"/>) to <see cref="HamoolaActorRoles"/>.
    /// </summary>
    public static string MapExternalPortalRole(string? accountType, string? primaryRole = null)
    {
        if (!string.IsNullOrWhiteSpace(accountType))
        {
            var normalizedAccountType = accountType.Trim().ToUpperInvariant();
            switch (normalizedAccountType)
            {
                case "SHIPPER_INDIVIDUAL":
                case "SHIPPER_BUSINESS":
                    return HamoolaActorRoles.ShipperOwner;
                case "TRANSPORT_PARTNER":
                    return HamoolaActorRoles.PartnerDispatcher;
                case "DRIVER_FLEET":
                    return HamoolaActorRoles.FleetDriver;
                case "DRIVER_INDEPENDENT":
                case "DRIVER":
                    return HamoolaActorRoles.IndependentDriver;
            }
        }

        if (!string.IsNullOrWhiteSpace(primaryRole))
        {
            return primaryRole.Trim().ToUpperInvariant() switch
            {
                "SHIPPER" => HamoolaActorRoles.ShipperOwner,
                "PARTNER" => HamoolaActorRoles.PartnerDispatcher,
                "DRIVER" => HamoolaActorRoles.IndependentDriver,
                _ => HamoolaActorRoles.ShipperOwner
            };
        }

        return HamoolaActorRoles.ShipperOwner;
    }

    /// <summary>
    /// Maps internal database staff roles (<c>SUPER_ADMIN</c>, <c>FINANCE_AUDITOR</c>, etc.) to <see cref="HamoolaActorRoles"/>.
    /// </summary>
    public static string MapStaffRole(IEnumerable<string> activeRoleCodes)
    {
        var normalized = activeRoleCodes
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => r.Trim().ToUpperInvariant())
            .ToHashSet(StringComparer.Ordinal);

        if (normalized.Contains("SUPER_ADMIN"))
        {
            return HamoolaActorRoles.SuperAdmin;
        }

        if (normalized.Contains("FINANCE_AUDITOR"))
        {
            return HamoolaActorRoles.FinanceAdmin;
        }

        return HamoolaActorRoles.Admin;
    }
}
