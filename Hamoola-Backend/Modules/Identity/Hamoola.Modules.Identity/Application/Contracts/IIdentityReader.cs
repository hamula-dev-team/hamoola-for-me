namespace Hamoola.Modules.Identity.Application.Contracts;

/// <summary>Minimal verified/unverified identity user projection shared across modules.</summary>
public sealed record IdentityUserSummary(
    Guid UserId,
    string CustomerCode,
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

/// <summary>Portal account lifecycle and verification summary projection shared across modules.</summary>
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
    Task<IReadOnlyDictionary<Guid, IdentityUserSummary>> GetUserSummariesByIdsAsync(
        IReadOnlyCollection<Guid> userIds,
        CancellationToken cancellationToken);
    Task<IdentityPortalAccountSummary?> GetPortalAccountSummaryAsync(Guid portalAccountId, CancellationToken cancellationToken);
    Task<bool> IsActiveTransactionalPortalAsync(string portalCode, CancellationToken cancellationToken);
    Task<bool> IsActiveNationalityAsync(string nationalityCode, CancellationToken cancellationToken);
}
