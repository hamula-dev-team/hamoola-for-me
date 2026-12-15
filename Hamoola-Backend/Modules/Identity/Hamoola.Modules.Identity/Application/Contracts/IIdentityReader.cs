namespace Hamoola.Modules.Identity.Application.Contracts;

public sealed record IdentityUserSummary(
    Guid UserId,
    string CountryCode,
    string PhoneNumber,
    string PrimaryRole,
    string GlobalStatus,
    string FirstName,
    string SecondName,
    string ThirdName,
    string LastName,
    bool IsPhoneVerified,
    string PreferredLanguage);

public sealed record IdentityPortalAccountSummary(
    Guid PortalAccountId,
    Guid UserId,
    string PortalCode,
    string AccountType,
    string VerificationStatus,
    string AccountStatus,
    DateTimeOffset? VerifiedAt);

/// <summary>
/// Read-only cross-module contract exposed by Identity for Verification, Profiles, and Fleet.
/// </summary>
public interface IIdentityReader
{
    Task<IdentityUserSummary?> GetUserSummaryAsync(Guid userId, CancellationToken cancellationToken);
    Task<IdentityPortalAccountSummary?> GetPortalAccountSummaryAsync(Guid portalAccountId, CancellationToken cancellationToken);
    Task<bool> IsActiveTransactionalPortalAsync(string portalCode, CancellationToken cancellationToken);
}
