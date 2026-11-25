namespace Hamoola.BuildingBlocks.Storage;

public sealed record PhysicalStorageFileInfo(
    string RelativePath,
    string FullPath,
    long SizeBytes,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset LastModifiedAtUtc);

public sealed record TempFileResult(
    string TempRelativePath,
    string VerifiedExtension,
    string VerifiedMimeType,
    long FileSizeBytes,
    string Sha256Hash);

public interface IPhysicalStorageEngine
{
    Task<TempFileResult> SaveTempFileAsync(
        Stream contentStream,
        string originalFileName,
        string declaredContentType,
        CancellationToken cancellationToken = default);

    Task<TempFileResult> SaveTempFileAsync(
        Stream contentStream,
        string originalFileName,
        string declaredContentType,
        IReadOnlyCollection<string>? allowedExtensions,
        CancellationToken cancellationToken = default);

    Task<string> PromoteTempFileAsync(
        string tempRelativePath,
        string accountType,
        string extension,
        CancellationToken cancellationToken = default);

    Task<string> PromoteTempFileToPathAsync(
        string tempRelativePath,
        string destinationRelativePath,
        CancellationToken cancellationToken = default);

    Task<Stream> OpenReadStreamAsync(string relativePath, CancellationToken cancellationToken = default);

    Task<bool> DeleteFileAsync(string relativePath, CancellationToken cancellationToken = default);

    Task<bool> FileExistsAsync(string relativePath, CancellationToken cancellationToken = default);

    Task<string> ComputeFileSha256Async(string relativePath, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<PhysicalStorageFileInfo>> ListExpiredTempFilesAsync(TimeSpan olderThan, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<PhysicalStorageFileInfo>> ListPermanentFilesAsync(TimeSpan olderThan, CancellationToken cancellationToken = default);

    string ResolveAndValidatePath(string relativePath);
}

