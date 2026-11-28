namespace Hamoola.UserManagement.Domain.Entities;

/// <summary>
/// Associates documents with a specific license draft cycle, preserving chain of custody and replacement history.
/// </summary>
public sealed class TransportCompanyLicenseDraftDocument
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid LicenseDraftId { get; set; }
    public Guid DocumentId { get; set; }
    public LicenseDocumentRole DocumentRole { get; set; } = LicenseDocumentRole.PrimaryCertificate;

    public Guid? SupersededDocumentId { get; set; }
    public string? ReplacementReason { get; set; }
    public bool IsCurrentCertificate { get; set; } = true;
    public DateTimeOffset UploadedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    // Navigation
    public TransportCompanyLicenseDraft? Draft { get; set; }
    public VerificationDocument? Document { get; set; }
    public VerificationDocument? SupersededDocument { get; set; }
}

