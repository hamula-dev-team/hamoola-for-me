namespace Hamoola.BuildingBlocks.Storage;

public interface IFileIntegrityValidator
{
    FileValidationResult Validate(
        string originalFileName,
        string declaredContentType,
        long fileSizeBytes,
        ReadOnlySpan<byte> headerBytes,
        string sha256Hash);

    FileValidationResult Validate(
        string originalFileName,
        string declaredContentType,
        long fileSizeBytes,
        ReadOnlySpan<byte> headerBytes,
        string sha256Hash,
        IReadOnlyCollection<string>? allowedExtensionsOverride);

    void ValidateSafeRelativePath(string relativePath);
}

