namespace Hamoola.Modules.TransportRequests.Application.Abstractions;

internal sealed record StoredAttachmentObject(
    string Bucket,
    string ObjectKey,
    string Sha256Hex,
    long SizeBytes);

/// <summary>
/// Storage port decoupling <c>LoadAttachmentsService</c> from local dev disk vs S3/R2/Azure Blob.
/// </summary>
internal interface ILoadAttachmentStorage
{
    Task<StoredAttachmentObject> SaveAsync(
        Guid loadId,
        Guid attachmentId,
        string fileExtension,
        byte[] content,
        CancellationToken ct = default);

    Task<Stream?> OpenReadAsync(
        string bucket,
        string objectKey,
        CancellationToken ct = default);

    Task DeleteIfExistsAsync(
        string bucket,
        string objectKey,
        CancellationToken ct = default);
}
