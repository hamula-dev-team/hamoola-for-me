namespace Hamoola.Modules.Profiles.Application.Contracts;

/// <summary>Verified shipper personal and commercial profile projection returned by Profiles contracts and endpoints.</summary>
public sealed record ShipperProfileSummaryDto(
    Guid ShipperId,
    Guid PortalAccountId,
    Guid PersonalIdentityId,
    string ShipperType,
    string OperationalStatus,
    string? StatusReason,
    DateTimeOffset ApprovedAt,
    string IdentityOperationalStatus,
    string FirstName,
    string SecondName,
    string ThirdName,
    string LastName,
    string IdDocumentType,
    string NationalityCode,
    string IdNumber,
    string IdIssuingAuthority,
    DateOnly IdIssueDate,
    DateOnly IdExpiryDate,
    string PlaceOfBirth,
    DateOnly DateOfBirth,
    Guid? CommercialEntityId,
    string? EnterpriseName,
    string? CommercialRegistrationNumber,
    DateOnly? CrExpiryDate);

/// <summary>
/// Cross-module read contract exposed by Profiles for Verification, Identity, and future operational contexts.
/// </summary>
public interface IProfilesReader
{
    Task<bool> HasActivePersonalIdentityAsync(Guid userId, CancellationToken cancellationToken);
    Task<bool> IsIdNumberTakenAsync(string nationalityCode, string idNumber, Guid excludingUserId, CancellationToken cancellationToken);
    Task<ShipperProfileSummaryDto?> GetShipperProfileByPortalAccountAsync(Guid portalAccountId, CancellationToken cancellationToken);
}
