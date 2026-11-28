using Hamoola.BuildingBlocks.Contracts.Governance;
using Microsoft.AspNetCore.Identity;

namespace Hamoola.Identity.Infrastructure;

public class ApplicationUser : IdentityUser<Guid>
{
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Mirror compatibility flag synchronized strictly with <see cref="AccountStatus"/>.
    /// Never mutate directly outside <see cref="ApplyAccountStatus"/>.
    /// </summary>
    public bool IsEnabled { get; private set; } = true;

    /// <summary>
    /// Centralized governance status (Single Source of Truth across all 6 approved account types).
    /// </summary>
    public AccountStatus AccountStatus { get; private set; } = AccountStatus.Active;

    /// <summary>
    /// Full operational authentication guard: allows enabled accounts in <see cref="AccountStatus.Active"/> only.
    /// </summary>
    public bool CanAuthenticate => IsEnabled && AccountStatus == AccountStatus.Active;

    /// <summary>
    /// Restricted authentication guard for <see cref="AccountStatus.Suspended"/> accounts:
    /// grants a restricted session strictly for viewing suspension reason, submitting appeals, support, and logout.
    /// </summary>
    public bool CanAuthenticateRestricted => IsEnabled && AccountStatus == AccountStatus.Suspended;

    /// <summary>
    /// Applies an approved <see cref="AccountStatus"/> transition and synchronizes <see cref="IsEnabled"/>.
    /// </summary>
    public void ApplyAccountStatus(AccountStatus status)
    {
        if (!Enum.IsDefined(status))
        {
            throw new ArgumentOutOfRangeException(nameof(status), status, "Unsupported AccountStatus value.");
        }

        AccountStatus = status;
        IsEnabled = status != AccountStatus.Disabled;
    }
}
