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

    public User? User { get; private set; }
    public Portal? Portal { get; private set; }
}
