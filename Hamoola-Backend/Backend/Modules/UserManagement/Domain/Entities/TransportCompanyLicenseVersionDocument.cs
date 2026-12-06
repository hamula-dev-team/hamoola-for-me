namespace Hamoola.UserManagement.Domain.Entities;

/// <summary>
/// Freezes and binds documents that formed the legal basis of an approved license version.
/// </summary>
public sealed class TransportCompanyLicenseVersionDocument
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid LicenseVersionId { get; set; }
    public Guid DocumentId { get; set; }
    public LicenseDocumentRole DocumentRole { get; set; } = LicenseDocumentRole.PrimaryCertificate;
    public DateTimeOffset FrozenAtUtc { get; set; } = DateTimeOffset.UtcNow;

    // Navigation
    public TransportCompanyLicenseVersion? Version { get; set; }
    public VerificationDocument? Document { get; set; }
}

