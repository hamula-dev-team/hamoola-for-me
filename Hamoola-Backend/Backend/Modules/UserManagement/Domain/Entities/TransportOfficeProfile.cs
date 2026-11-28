using System.ComponentModel.DataAnnotations.Schema;

namespace Hamoola.UserManagement.Domain.Entities;

public enum EntityLegalNature
{
    SoleProprietorship = 1,
    Company = 2
}

public enum TransportOfficeActivityKind
{
    CargoTransportOffice = 1,
    CargoTransportAgency = 2
}

public sealed class TransportOfficeProfile
{
    public Guid UserProfileId { get; set; }

    // Legacy columns retained for backward compatibility; superseded by structured foundation/license entities
    public string? CommercialRegistrationNumber { get; set; }
    public string? BrokerLicenseNumber { get; set; }
    public DateOnly? BrokerLicenseExpiryDate { get; set; }
    public string? OfficeManagerName { get; set; }

    // Approved shared foundation data
    public string? LegalEntityName { get; set; }
    public string? RegisteredCommercialActivitiesText { get; set; }
    public string? CommercialIssuingOffice { get; set; }
    public DateOnly? CommercialRegistrationDate { get; set; }
    public DateOnly? CommercialRenewalOrExpiryDate { get; set; }
    public EntityLegalNature? EntityLegalNature { get; set; }
    public string? LegalFormCode { get; set; }
    public string? OtherLegalFormName { get; set; }
    public string? FormationDocumentNumber { get; set; }
    public DateOnly? FormationDate { get; set; }
    public string? RepresentativeCapacity { get; set; }
    public RepresentationBasis? RepresentationBasis { get; set; }
    public string? AuthorizationDocumentNumber { get; set; }
    public DateOnly? AuthorizationIssueDate { get; set; }
    public string? AuthorizationIssuingAuthority { get; set; }
    public DateOnly? AuthorizationExpiryDate { get; set; }
    public string? ChamberMembershipNumber { get; set; }
    public string? ChamberIssuingAuthority { get; set; }
    public DateOnly? ChamberCardExpiryDate { get; set; }

    // Approved document references (no duplicate file storage)
    public Guid? ApprovedCommercialRegistryDocumentId { get; set; }
    public Guid? ApprovedFormationDocumentId { get; set; }
    public Guid? ApprovedAuthorizationDocumentId { get; set; }
    public Guid? ApprovedChamberCardDocumentId { get; set; }

    // Foundation approval & versioning
    public bool IsFoundationApproved { get; set; }
    public Guid? ApprovedFoundationSnapshotId { get; set; }
    public int FoundationVerifiedVersion { get; set; }
    public DateTimeOffset? ApprovedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public UserProfile? UserProfile { get; set; }
    public ICollection<TransportOfficeActivityAuthorization> ActivityAuthorizations { get; set; } = [];

    /// <summary>
    /// Computed property (not persisted as a DB column per design).
    /// True only when foundation is approved and at least one activity has AuthorizationStatus == Approved with an approved version.
    /// </summary>
    [NotMapped]
    public bool IsOfficeApproved =>
        IsFoundationApproved &&
        ActivityAuthorizations.Any(a =>
            a.AuthorizationStatus == TransportOfficeAuthorizationStatus.Approved &&
            a.CurrentApprovedVersionId.HasValue);

    public TransportOfficeProfile() { }

    public TransportOfficeProfile(Guid userProfileId)
    {
        UserProfileId = userProfileId;
    }
}
