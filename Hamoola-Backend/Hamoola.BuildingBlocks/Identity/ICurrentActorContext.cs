namespace Hamoola.BuildingBlocks.Identity;

/// <summary>
/// Narrow read-only actor context bridging Identity/UserManagement (Shehab's track) and
/// Load Lifecycle &amp; Operations modules (Mustafa's track) without tight coupling.
/// </summary>
public interface ICurrentActorContext
{
    bool IsAuthenticated { get; }
    Guid? ActorUserId { get; }
    Guid? AccountId { get; }
    string ActorRole { get; }
    string? AccountType => null;
    bool IsInAnyRole(params string[] allowedRoles);
}

public static class HamoolaActorRoles
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Admin = "Admin";
    public const string FinanceAdmin = "FinanceAdmin";
    public const string ShipperOwner = "ShipperOwner";
    public const string PartnerDispatcher = "PartnerDispatcher";
    public const string IndependentDriver = "IndependentDriver";
    public const string FleetDriver = "FleetDriver";
}
