namespace Hamoola.UserManagement.Domain.Entities;

public sealed class AuthorizedRepresentative
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid CompanyMerchantProfileId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public IdentityDocumentType IdentityDocumentType { get; set; } = IdentityDocumentType.NationalId;
    public string IdentityDocumentNumber { get; set; } = string.Empty;
    public string RepresentativeCapacity { get; set; } = string.Empty;
    public RepresentationBasis? RepresentationBasis { get; set; }
    public string? DocumentNumber { get; set; }
    public string? IssuingAuthority { get; set; }
    public DateOnly? IssueDate { get; set; }
    public DateOnly? ValidityStartDate { get; set; }
    public string? ScopeOfPowers { get; set; }
    public Guid? AuthorizationDocumentId { get; set; }
    public DateOnly? AuthorizationExpiryDate { get; set; }
    public Guid? ApprovedIdentitySnapshotId { get; set; }
    public int ApprovedIdentityVersion { get; set; }
    public bool IsIdentityApproved { get; set; }
    public RepresentativeStatus RepresentativeStatus { get; set; } = RepresentativeStatus.Pending;
    public string? SuspensionReason { get; set; }
    public Guid? SuspendedByAdminId { get; set; }
    public DateTimeOffset? SuspendedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public CompanyMerchantProfile? CompanyMerchantProfile { get; set; }
}

