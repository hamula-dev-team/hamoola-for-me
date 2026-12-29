using Hamoola.Modules.Verification.Domain.Enums;

namespace Hamoola.Modules.Verification.Domain.Entities;

public sealed class RequestDocument
{
    private RequestDocument()
    {
    }

    public Guid Id { get; private set; }
    public Guid RequestId { get; private set; }
    public VerificationDocumentType DocumentType { get; private set; }
    public string? SectionType { get; private set; }
    public string FileStorageKey { get; private set; } = string.Empty;
    public string MimeType { get; private set; } = string.Empty;
    public int FileSizeBytes { get; private set; }
    public string? ChecksumSha256 { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public static RequestDocument Create(
        Guid id,
        Guid requestId,
        VerificationDocumentType documentType,
        string fileStorageKey,
        string mimeType,
        int fileSizeBytes,
        DateTimeOffset nowUtc,
        string? checksumSha256 = null)
    {
        return new RequestDocument
        {
            Id = id,
            RequestId = requestId,
            DocumentType = documentType,
            FileStorageKey = fileStorageKey,
            MimeType = mimeType,
            FileSizeBytes = fileSizeBytes,
            ChecksumSha256 = checksumSha256,
            CreatedAt = nowUtc,
            UpdatedAt = nowUtc
        };
    }

    public void ReplaceFile(string fileStorageKey, string mimeType, int fileSizeBytes, DateTimeOffset nowUtc, string? checksumSha256 = null)
    {
        FileStorageKey = fileStorageKey;
        MimeType = mimeType;
        FileSizeBytes = fileSizeBytes;
        ChecksumSha256 = checksumSha256;
        UpdatedAt = nowUtc;
    }
}
