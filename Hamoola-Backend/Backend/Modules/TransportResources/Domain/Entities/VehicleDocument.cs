namespace Hamoola.TransportResources.Domain.Entities;

public sealed class VehicleDocument
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid VehicleDraftId { get; set; }
    public Guid OwnerUserProfileId { get; set; }
    public string DocumentType { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string MimeType { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public string StoragePath { get; set; } = string.Empty;
    public string Sha256Hash { get; set; } = string.Empty;
    public string DocumentStatus { get; set; } = "Uploaded";
    public string? RejectionReason { get; set; }
    public Guid? ReplacedByDocumentId { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}

