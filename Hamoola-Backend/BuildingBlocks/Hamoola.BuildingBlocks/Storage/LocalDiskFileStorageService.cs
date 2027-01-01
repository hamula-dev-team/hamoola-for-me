using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

namespace Hamoola.BuildingBlocks.Storage;

/// <summary>
/// Local disk implementation storing uploaded verification assets outside webroot in isolated per-request folders.
/// </summary>
internal sealed class LocalDiskFileStorageService(
    IOptions<FileStorageOptions> options,
    IHostEnvironment hostEnvironment) : IFileStorageService
{
    private static readonly IReadOnlyDictionary<string, string> ExtensionToMime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
    {
        [".jpg"] = "image/jpeg",
        [".png"] = "image/png",
        [".webp"] = "image/webp",
        [".pdf"] = "application/pdf"
    };

    private readonly string _rootDirectory = ResolveRootDirectory(options.Value.RootPath, hostEnvironment.ContentRootPath);

    public int MaxFileSizeBytes => options.Value.MaxFileSizeBytes;

    public bool IsAllowedDocumentPayload(
        ReadOnlySpan<byte> content,
        string declaredMimeType,
        out string normalizedMimeType,
        out string extension)
    {
        normalizedMimeType = string.Empty;
        extension = string.Empty;

        if (content.IsEmpty || content.Length > MaxFileSizeBytes)
        {
            return false;
        }

        var normalizedDeclared = declaredMimeType?.Trim().ToLowerInvariant() ?? string.Empty;
        if (normalizedDeclared == "image/jpg")
        {
            normalizedDeclared = "image/jpeg";
        }

        if (!TryDetectMagicMime(content, out var detectedMime, out var detectedExt))
        {
            return false;
        }

        if (!string.IsNullOrEmpty(normalizedDeclared) &&
            !string.Equals(normalizedDeclared, detectedMime, StringComparison.Ordinal))
        {
            return false;
        }

        normalizedMimeType = detectedMime;
        extension = detectedExt;
        return true;
    }

    public async Task<StoredFileDescriptor> SaveVerificationDocumentAsync(
        Guid userId,
        Guid requestId,
        string documentType,
        string declaredMimeType,
        ReadOnlyMemory<byte> content,
        CancellationToken cancellationToken)
    {
        if (!IsAllowedDocumentPayload(content.Span, declaredMimeType, out var normalizedMime, out var ext))
        {
            throw new InvalidOperationException("Unsupported or corrupted document payload.");
        }

        if (!ImageMetadataStripper.TryStripLossless(content, normalizedMime, out var sanitizedContent))
        {
            throw new InvalidOperationException("Unsupported or corrupted document payload.");
        }

        var safeDocType = SanitizeSegment(documentType);
        var fileName = $"{safeDocType}_{Guid.CreateVersion7():N}{ext}";
        var relativeKey = $"verification/{userId:D}/{requestId:D}/{fileName}";
        var targetFullPath = ResolveSafePath(relativeKey);

        var parentDir = Path.GetDirectoryName(targetFullPath)!;
        Directory.CreateDirectory(parentDir);

        await using (var fs = new FileStream(
                         targetFullPath,
                         FileMode.CreateNew,
                         FileAccess.Write,
                         FileShare.None,
                         bufferSize: 64 * 1024,
                         useAsync: true))
        {
            await fs.WriteAsync(sanitizedContent, cancellationToken);
            await fs.FlushAsync(cancellationToken);
        }

        return new StoredFileDescriptor(relativeKey, normalizedMime, sanitizedContent.Length);
    }

    public Task<RetrievedFileStream?> OpenReadAsync(string storageKey, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (string.IsNullOrWhiteSpace(storageKey))
        {
            return Task.FromResult<RetrievedFileStream?>(null);
        }

        var fullPath = ResolveSafePath(storageKey);
        if (!File.Exists(fullPath))
        {
            return Task.FromResult<RetrievedFileStream?>(null);
        }

        var ext = Path.GetExtension(fullPath);
        var mimeType = ExtensionToMime.TryGetValue(ext, out var mapped)
            ? mapped
            : "application/octet-stream";

        Stream stream = new FileStream(
            fullPath,
            FileMode.Open,
            FileAccess.Read,
            FileShare.Read,
            bufferSize: 64 * 1024,
            useAsync: true);

        return Task.FromResult<RetrievedFileStream?>(
            new RetrievedFileStream(stream, mimeType, Path.GetFileName(fullPath)));
    }

    public Task DeleteIfExistsAsync(string storageKey, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        if (string.IsNullOrWhiteSpace(storageKey))
        {
            return Task.CompletedTask;
        }

        try
        {
            var fullPath = ResolveSafePath(storageKey);
            if (File.Exists(fullPath))
            {
                File.Delete(fullPath);
            }
        }
        catch (InvalidOperationException)
        {
            // Ignore malformed storage keys during defensive cleanup.
        }

        return Task.CompletedTask;
    }

    private static string ResolveRootDirectory(string configuredRoot, string contentRootPath)
    {
        var combined = Path.IsPathRooted(configuredRoot)
            ? configuredRoot
            : Path.Combine(contentRootPath, configuredRoot);
        return Path.GetFullPath(combined).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
    }

    private string ResolveSafePath(string storageKey)
    {
        var normalized = storageKey.Replace('\\', '/').Trim().TrimStart('/');
        if (string.IsNullOrWhiteSpace(normalized) || normalized.Contains("..", StringComparison.Ordinal))
        {
            throw new InvalidOperationException("Invalid storage key.");
        }

        var candidate = Path.GetFullPath(Path.Combine(_rootDirectory, normalized.Replace('/', Path.DirectorySeparatorChar)));
        var rootWithSep = _rootDirectory + Path.DirectorySeparatorChar;
        if (!candidate.StartsWith(rootWithSep, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Storage key escapes configured storage root.");
        }

        return candidate;
    }

    private static string SanitizeSegment(string value)
    {
        var chars = value.Trim().ToUpperInvariant()
            .Select(ch => (ch is >= 'A' and <= 'Z' or >= '0' and <= '9' or '_') ? ch : '_')
            .ToArray();
        return chars.Length == 0 ? "DOC" : new string(chars);
    }

    private static bool TryDetectMagicMime(
        ReadOnlySpan<byte> bytes,
        out string mimeType,
        out string extension)
    {
        // JPEG: FF D8 FF
        if (bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            mimeType = "image/jpeg";
            extension = ".jpg";
            return true;
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (bytes.Length >= 8 &&
            bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47 &&
            bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A)
        {
            mimeType = "image/png";
            extension = ".png";
            return true;
        }

        // WEBP: "RIFF" .... "WEBP"
        if (bytes.Length >= 12 &&
            bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 &&
            bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50)
        {
            mimeType = "image/webp";
            extension = ".webp";
            return true;
        }

        // PDF: "%PDF-"
        if (bytes.Length >= 5 &&
            bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44 && bytes[3] == 0x46 && bytes[4] == 0x2D)
        {
            mimeType = "application/pdf";
            extension = ".pdf";
            return true;
        }

        mimeType = string.Empty;
        extension = string.Empty;
        return false;
    }
}
