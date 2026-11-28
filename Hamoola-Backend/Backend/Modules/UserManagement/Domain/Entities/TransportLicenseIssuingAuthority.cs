namespace Hamoola.UserManagement.Domain.Entities;

public enum IssuingAuthorityType
{
    CentralAuthority = 1,
    MinistryOffice = 2,
    GovernorateBranch = 3,
    DelegatedLocalAuthority = 4
}

public enum IssuingAuthorityGeographicScope
{
    National = 1,
    Governorate = 2,
    Regional = 3
}

public enum IssuingAuthorityStatus
{
    Active = 1,
    Suspended = 2,
    Inactive = 3
}

public sealed class TransportLicenseIssuingAuthority
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string Code { get; set; } = string.Empty;
    public string AuthorityNameAr { get; set; } = string.Empty;
    public string AuthorityNameEn { get; set; } = string.Empty;
    public IssuingAuthorityType AuthorityType { get; set; }
    public string? BranchName { get; set; }
    public string GovernorateCode { get; set; } = string.Empty;
    public IssuingAuthorityGeographicScope GeographicScope { get; set; }
    public string AllowedGovernoratesJson { get; set; } = "[]";
    public string AllowedActivityKindsJson { get; set; } = "[]";
    public string LegalBasisReference { get; set; } = string.Empty;
    public IssuingAuthorityStatus Status { get; set; } = IssuingAuthorityStatus.Active;
    public bool RequiresExtraVerification { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }

    public ICollection<TransportLicenseAuthorityAuditLog> AuditLogs { get; set; } = [];
}

