namespace Hamoola.UserManagement.Domain.Entities;

public sealed class TransportLicenseAuthorityAuditLog
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid IssuingAuthorityId { get; set; }
    public string ActionType { get; set; } = string.Empty; // Created, Updated, Suspended, Activated, Deactivated
    public Guid AdminUserId { get; set; }
    public string LegalReason { get; set; } = string.Empty;
    public string? BeforeStateJson { get; set; }
    public string AfterStateJson { get; set; } = "{}";
    public DateTimeOffset OccurredAtUtc { get; set; }

    public TransportLicenseIssuingAuthority? IssuingAuthority { get; set; }
}

