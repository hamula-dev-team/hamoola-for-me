namespace Hamoola.UserManagement.Domain.Entities;

/// <summary>
/// Centralized immutable record for uploaded verification documents with SHA-256 fingerprint.
/// Stored in WORM (Write Once, Read Many) fashion.
/// </summary>
public sealed class VerificationDocument
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OwnerUserId { get; set; }
    public string StoragePath { get; set; } = string.Empty;
    public string OriginalFileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public string Sha256Checksum { get; set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
}

