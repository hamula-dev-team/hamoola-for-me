namespace Hamoola.UserManagement.Domain.Entities;

/// <summary>
/// Authorization lifecycle status for a transport company activity license.
/// </summary>
public enum TransportCompanyAuthorizationStatus
{
    NotApproved = 1,
    Approved = 2,
    Suspended = 3,
    Revoked = 4
}

