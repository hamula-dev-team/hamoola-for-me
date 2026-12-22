namespace Hamoola.BuildingBlocks.Storage;

public sealed record StoredFileDescriptor(
    string StorageKey,
    string MimeType,
    int SizeBytes);

public sealed record RetrievedFileStream(
    Stream Content,
    string MimeType,
    string FileName) : IAsyncDisposable, IDisposable
{
    public void Dispose() => Content.Dispose();
    public ValueTask DisposeAsync() => Content.DisposeAsync();
}

/// <summary>
/// Domain-agnostic file storage contract supporting safe isolated document persistence and retrieval.
/// </summary>
public interface IFileStorageService
{
    int MaxFileSizeBytes { get; }

    bool IsAllowedDocumentPayload(
        ReadOnlySpan<byte> content,
        string declaredMimeType,
        out string normalizedMimeType,
        out string extension);

    Task<StoredFileDescriptor> SaveVerificationDocumentAsync(
        Guid userId,
        Guid requestId,
        string documentType,
        string declaredMimeType,
        ReadOnlyMemory<byte> content,
        CancellationToken cancellationToken);

    Task<RetrievedFileStream?> OpenReadAsync(
        string storageKey,
        CancellationToken cancellationToken);

    Task DeleteIfExistsAsync(
        string storageKey,
        CancellationToken cancellationToken);
}
