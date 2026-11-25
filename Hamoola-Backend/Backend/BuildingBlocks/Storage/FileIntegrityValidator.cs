using System.Security;
using Microsoft.Extensions.Options;

namespace Hamoola.BuildingBlocks.Storage;

public sealed class FileIntegrityValidator : IFileIntegrityValidator
{
    private static readonly byte[] JpegMagic = [0xFF, 0xD8, 0xFF];
    private static readonly byte[] PngMagic = [0x89, 0x50, 0x4E, 0x47];
    private static readonly byte[] PdfMagic = [0x25, 0x50, 0x44, 0x46]; // %PDF

    private readonly PhysicalStorageOptions _options;

    public FileIntegrityValidator(IOptions<PhysicalStorageOptions> options)
    {
        _options = options.Value;
    }

    public FileValidationResult Validate(
        string originalFileName,
        string declaredContentType,
        long fileSizeBytes,
        ReadOnlySpan<byte> headerBytes,
        string sha256Hash)
        => Validate(originalFileName, declaredContentType, fileSizeBytes, headerBytes, sha256Hash, null);

    public FileValidationResult Validate(
        string originalFileName,
        string declaredContentType,
        long fileSizeBytes,
        ReadOnlySpan<byte> headerBytes,
        string sha256Hash,
        IReadOnlyCollection<string>? allowedExtensionsOverride)
    {
        if (string.IsNullOrWhiteSpace(originalFileName))
        {
            return FileValidationResult.Failure("FILE_NAME_EMPTY", "File name cannot be empty.");
        }

        if (fileSizeBytes < _options.MinFileSizeBytes)
        {
            return FileValidationResult.Failure("FILE_EMPTY", "File cannot be empty (0 bytes).");
        }

        if (fileSizeBytes > _options.MaxFileSizeBytes)
        {
            return FileValidationResult.Failure("FILE_TOO_LARGE", $"File size exceeds maximum allowed limit of {_options.MaxFileSizeBytes} bytes.");
        }

        var ext = Path.GetExtension(originalFileName).ToLowerInvariant();
        if (string.IsNullOrEmpty(ext) || !_options.AllowedExtensions.Contains(ext, StringComparer.OrdinalIgnoreCase))
        {
            return FileValidationResult.Failure("EXTENSION_NOT_ALLOWED", $"File extension '{ext}' is not permitted.");
        }

        if (allowedExtensionsOverride is not null &&
            !allowedExtensionsOverride.Contains(ext, StringComparer.OrdinalIgnoreCase))
        {
            return FileValidationResult.Failure("EXTENSION_NOT_ALLOWED_FOR_DOCUMENT_TYPE", $"File extension '{ext}' is not permitted for this document type.");
        }

        // Validate magic bytes
        var detectedType = DetectFileType(headerBytes);
        if (detectedType is null)
        {
            return FileValidationResult.Failure("INVALID_FILE_SIGNATURE", "File header does not match any accepted binary signature.");
        }

        // Verify compatibility between extension and detected signature
        var (verifiedExt, verifiedMime) = detectedType.Value;

        var isExtensionCompatible = ext switch
        {
            ".jpg" or ".jpeg" => verifiedExt is ".jpg" or ".jpeg",
            ".png" => verifiedExt == ".png",
            ".pdf" => verifiedExt == ".pdf",
            _ => false
        };

        if (!isExtensionCompatible)
        {
            return FileValidationResult.Failure("SIGNATURE_EXTENSION_MISMATCH", $"File extension '{ext}' does not match detected format '{verifiedExt}'.");
        }

        // Normalize extension: prefer .jpg for jpeg
        var normalizedExt = ext == ".jpeg" ? ".jpg" : ext;

        return FileValidationResult.Success(normalizedExt, verifiedMime, fileSizeBytes, sha256Hash);
    }

    public void ValidateSafeRelativePath(string relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath))
        {
            throw new ArgumentException("Path cannot be empty or null.", nameof(relativePath));
        }

        if (relativePath.Contains(".."))
        {
            throw new SecurityException("Path traversal attempt detected ('..').");
        }

        if (relativePath.Contains(':'))
        {
            throw new SecurityException("Invalid character in path (':').");
        }

        if (Path.IsPathRooted(relativePath))
        {
            throw new SecurityException("Rooted path is not allowed.");
        }

        if (relativePath.IndexOfAny(Path.GetInvalidPathChars()) >= 0)
        {
            throw new SecurityException("Path contains invalid characters.");
        }
    }

    private static (string Extension, string MimeType)? DetectFileType(ReadOnlySpan<byte> header)
    {
        if (header.Length >= 3 && header[0] == JpegMagic[0] && header[1] == JpegMagic[1] && header[2] == JpegMagic[2])
        {
            return (".jpg", "image/jpeg");
        }

        if (header.Length >= 4 && header[0] == PngMagic[0] && header[1] == PngMagic[1] && header[2] == PngMagic[2] && header[3] == PngMagic[3])
        {
            return (".png", "image/png");
        }

        if (header.Length >= 4 && header[0] == PdfMagic[0] && header[1] == PdfMagic[1] && header[2] == PdfMagic[2] && header[3] == PdfMagic[3])
        {
            return (".pdf", "application/pdf");
        }

        return null;
    }
}

