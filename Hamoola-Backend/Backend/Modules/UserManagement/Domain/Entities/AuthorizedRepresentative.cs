namespace Hamoola.UserManagement.Domain.Entities;

public sealed class AuthorizedRepresentative
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid CompanyMerchantProfileId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public IdentityDocumentType IdentityDocumentType { get; set; } = IdentityDocumentType.NationalId;
    public string IdentityDocumentNumber { get; set; } = string.Empty;
    public string RepresentativeCapacity { get; set; } = string.Empty;
    public Guid? AuthorizationDocumentId { get; set; }
    public DateOnly? AuthorizationExpiryDate { get; set; }
    public bool IsIdentityApproved { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public CompanyMerchantProfile? CompanyMerchantProfile { get; set; }
}

