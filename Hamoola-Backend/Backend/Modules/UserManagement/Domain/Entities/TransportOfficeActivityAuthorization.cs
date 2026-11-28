using System.ComponentModel.DataAnnotations.Schema;

namespace Hamoola.UserManagement.Domain.Entities;

public enum TransportOfficeAuthorizationStatus
{
    NotApproved = 0,
    Approved = 1,
    Suspended = 2,
    Revoked = 3
}

public sealed class TransportOfficeActivityAuthorization
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid TransportOfficeProfileId { get; set; }
    public TransportOfficeActivityKind ActivityKind { get; set; }
    public TransportOfficeAuthorizationStatus AuthorizationStatus { get; set; } = TransportOfficeAuthorizationStatus.NotApproved;

    public Guid? CurrentApprovedVersionId { get; set; }
    public int CurrentVersionNumber { get; set; }
    public Guid? ApprovedLicenseDocumentId { get; set; }
    public DateOnly? LicenseExpiryDate { get; set; }

    // Last foundation snapshot/version reviewed administratively for this active authorization
    public Guid? LastReviewedFoundationSnapshotId { get; set; }
    public int? LastReviewedFoundationVersion { get; set; }
    public bool FoundationChangeReviewRecommended { get; set; }

    // Governance audit fields
    public string? GovernanceReason { get; set; }
    public Guid? GovernanceAdminId { get; set; }
    public DateTimeOffset? GovernanceUpdatedAtUtc { get; set; }

    public int ConcurrencyVersion { get; set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public TransportOfficeProfile? TransportOfficeProfile { get; set; }
    public ICollection<TransportOfficeActivityLicenseVersion> Versions { get; set; } = [];

    /// <summary>
    /// Computed single-source-of-truth check (never stored separately in DB).
    /// </summary>
    [NotMapped]
    public bool IsApproved =>
        AuthorizationStatus == TransportOfficeAuthorizationStatus.Approved &&
        CurrentApprovedVersionId.HasValue;
}

