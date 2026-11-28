using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Domain.Guards;

/// <summary>
/// Enforces valid state transitions for transport company activity licenses.
/// Terminal state rule: Once a license is Revoked, it can NEVER transition to any other status.
/// </summary>
public static class LicenseStateTransitionGuard
{
    public static bool CanTransition(TransportCompanyAuthorizationStatus from, TransportCompanyAuthorizationStatus to)
    {
        if (from == to) return true;

        // Terminal state: Revoked cannot transition to anything
        if (from == TransportCompanyAuthorizationStatus.Revoked)
        {
            return false;
        }

        return from switch
        {
            TransportCompanyAuthorizationStatus.NotApproved =>
                to == TransportCompanyAuthorizationStatus.Approved,

            TransportCompanyAuthorizationStatus.Approved =>
                to is TransportCompanyAuthorizationStatus.Suspended or TransportCompanyAuthorizationStatus.Revoked,

            TransportCompanyAuthorizationStatus.Suspended =>
                to is TransportCompanyAuthorizationStatus.Approved or TransportCompanyAuthorizationStatus.Revoked,

            _ => false
        };
    }

    public static void AssertCanTransition(TransportCompanyAuthorizationStatus from, TransportCompanyAuthorizationStatus to)
    {
        if (!CanTransition(from, to))
        {
            throw new InvalidOperationException(
                $"Illegal license status transition from '{from}' to '{to}'. Terminal state '{from}' cannot be changed.");
        }
    }
}

