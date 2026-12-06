namespace Hamoola.UserManagement.Domain.Entities;

/// <summary>
/// Immutable historical record for each approved license version of a TransportOffice activity.
/// </summary>
public sealed class TransportOfficeActivityLicenseVersion
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ActivityAuthorizationId { get; set; }
    public int VersionNumber { get; set; }

    public Guid LicenseSnapshotId { get; set; }
    public Guid VerificationRequestId { get; set; }
    public Guid ApprovedLicenseDocumentId { get; set; }

    // Frozen license fields for this approved version
    public string TransportLicenseNumber { get; set; } = string.Empty;
    public Guid? IssuingAuthorityId { get; set; }
    public string? CustomIssuingAuthorityName { get; set; }
    public string LicenseGovernorateCode { get; set; } = string.Empty;
    public string? LicenseBranchName { get; set; }
    public string LicensedEntityName { get; set; } = string.Empty;
    public string LicensedActivityText { get; set; } = string.Empty;
    public string? TransportCategory { get; set; }
    public DateOnly LicenseIssueDate { get; set; }
    public DateOnly? LicenseExpiryDate { get; set; }

    // Immutable submission-time foundation reference (never altered after submission)
    public Guid SubmittedAgainstFoundationSnapshotId { get; set; }
    public int SubmittedAgainstFoundationVersion { get; set; }

    // Foundation reference reviewed at approval time of this version
    public Guid LastReviewedFoundationSnapshotId { get; set; }
    public int LastReviewedFoundationVersion { get; set; }

    public Guid ApprovedByAdminId { get; set; }
    public DateTimeOffset ApprovedAtUtc { get; set; }

    public TransportOfficeActivityAuthorization? ActivityAuthorization { get; set; }
}

