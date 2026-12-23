namespace Hamoola.BuildingBlocks.Identity;

/// <summary>
/// Canonical cross-team actor role identifiers emitted inside the <c>role</c> JWT claim.
/// </summary>
public static class HamoolaActorRoles
{
    /// <summary>Root system administrator role.</summary>
    public const string SuperAdmin = "SuperAdmin";

    /// <summary>Operational platform staff role.</summary>
    public const string Admin = "Admin";

    /// <summary>Financial operations and escrow oversight staff role.</summary>
    public const string FinanceAdmin = "FinanceAdmin";

    /// <summary>Individual or commercial shipper portal owner role.</summary>
    public const string ShipperOwner = "ShipperOwner";

    /// <summary>Transport partner / carrier dispatcher role.</summary>
    public const string PartnerDispatcher = "PartnerDispatcher";

    /// <summary>Independent driver role (including unverified initial driver registrations).</summary>
    public const string IndependentDriver = "IndependentDriver";

    /// <summary>Partner fleet-affiliated driver role.</summary>
    public const string FleetDriver = "FleetDriver";
}
