namespace Hamoola.TransportPartnerManagement.Domain.Enums;

/// <summary>
/// Overall verification and operational status of a transport company account.
/// </summary>
public enum TransportCompanyAccountVerificationStatus
{
    PendingIdentity = 1,
    IdentityVerified = 2,
    FoundationSubmitted = 3,
    FoundationActionRequired = 4,
    FoundationVerified = 5,
    OperationalWithActiveLicense = 6,
    NonOperationalAllLicensesSuspendedOrExpired = 7,
    RejectedOrDisabled = 8
}

