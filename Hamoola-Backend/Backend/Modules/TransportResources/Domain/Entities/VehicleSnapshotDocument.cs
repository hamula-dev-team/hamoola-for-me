namespace Hamoola.TransportResources.Domain.Entities;

public sealed class VehicleSnapshotDocument
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid SnapshotId { get; set; }
    public Guid DocumentId { get; set; }
    public string DocumentType { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string MimeType { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public string StoragePath { get; set; } = string.Empty;
    public string Sha256Hash { get; set; } = string.Empty;
    public DateTimeOffset CapturedAtUtc { get; set; }

    public VehicleVerificationSnapshot? Snapshot { get; set; }
}

