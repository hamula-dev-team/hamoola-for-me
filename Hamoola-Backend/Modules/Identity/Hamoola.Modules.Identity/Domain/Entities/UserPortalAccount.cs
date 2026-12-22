using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Domain.Entities;

/// <summary>
/// Represents a user's single portal account binding and verification/operational state in <c>identity.user_portal_accounts</c>.
/// </summary>
public sealed class UserPortalAccount
{
    private UserPortalAccount() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string PortalCode { get; private set; } = string.Empty;
    public PortalAccountType AccountType { get; private set; }
    public AccountVerificationStatus VerificationStatus { get; private set; }
    public PortalAccountStatus AccountStatus { get; private set; }
    public DateTimeOffset? VerifiedAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public uint RowVersion { get; private set; }

    public User? User { get; private set; }
    public Portal? Portal { get; private set; }

    public static UserPortalAccount CreateInitial(
        Guid userId,
        string portalCode,
        PortalAccountType initialAccountType,
        DateTimeOffset now)
    {
        return new UserPortalAccount
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            PortalCode = portalCode.Trim().ToUpperInvariant(),
            AccountType = initialAccountType,
            VerificationStatus = AccountVerificationStatus.Unverified,
            AccountStatus = PortalAccountStatus.Active,
            VerifiedAt = null
        };
    }

    public void Suspend() => AccountStatus = PortalAccountStatus.Suspended;
    public void Unsuspend() => AccountStatus = PortalAccountStatus.Active;
    public void Revoke() => AccountStatus = PortalAccountStatus.Revoked;
    public void Restore() => AccountStatus = PortalAccountStatus.Active;

    public static (UserRole Role, PortalAccountType InitialAccountType)? ResolvePortalDefaults(string portalCode)
        => portalCode.Trim().ToUpperInvariant() switch
        {
            "SHIPPER_APP" => (UserRole.Shipper, PortalAccountType.ShipperIndividual),
            "SHIPPER_WEB" => (UserRole.Shipper, PortalAccountType.ShipperIndividual),
            "DRIVER_APP" => (UserRole.Driver, PortalAccountType.Driver),
            "PARTNER_WEB" => (UserRole.Partner, PortalAccountType.TransportPartner),
            _ => null
        };
}
