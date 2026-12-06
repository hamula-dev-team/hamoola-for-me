using System.Security;
using System.Security.Cryptography;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Hamoola.BuildingBlocks.Storage;

public sealed class PhysicalStorageEngine : IPhysicalStorageEngine
{
    private readonly PhysicalStorageOptions _options;
    private readonly IFileIntegrityValidator _validator;
    private readonly ILogger<PhysicalStorageEngine> _logger;
    private readonly string _rootFullPath;
    private readonly string _tempFullPath;

    public PhysicalStorageEngine(
        IOptions<PhysicalStorageOptions> options,
        IFileIntegrityValidator validator,
        ILogger<PhysicalStorageEngine> logger)
    {
        _options = options.Value;
        _validator = validator;
        _logger = logger;

        _rootFullPath = Path.GetFullPath(_options.RootPath);
        _tempFullPath = Path.GetFullPath(Path.Combine(_rootFullPath, _options.TempDirectoryName));

        EnsureDirectoryExists(_rootFullPath);
        EnsureDirectoryExists(_tempFullPath);
    }

    public Task<TempFileResult> SaveTempFileAsync(
        Stream contentStream,
        string originalFileName,
        string declaredContentType,
        CancellationToken cancellationToken = default)
        => SaveTempFileAsync(contentStream, originalFileName, declaredContentType, null, cancellationToken);

    public async Task<TempFileResult> SaveTempFileAsync(
        Stream contentStream,
        string originalFileName,
        string declaredContentType,
        IReadOnlyCollection<string>? allowedExtensions,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(contentStream);

        // Generate unguessable temp file name
        var tempFileName = $"{Guid.NewGuid():N}.tmp";
        var tempRelativePath = Path.Combine(_options.TempDirectoryName, tempFileName).Replace('\\', '/');
        var tempPhysicalPath = Path.Combine(_tempFullPath, tempFileName);

        byte[] headerBuffer = new byte[32];
        int headerBytesRead = 0;
        long totalBytesWritten = 0;

        using var sha256 = SHA256.Create();
        using var cryptoStream = new CryptoStream(Stream.Null, sha256, CryptoStreamMode.Write);

        try
        {
            await using (var fileStream = new FileStream(tempPhysicalPath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, true))
            {
                byte[] buffer = new byte[81920];
                int bytesRead;

                while ((bytesRead = await contentStream.ReadAsync(buffer.AsMemory(0, buffer.Length), cancellationToken)) > 0)
                {
                    totalBytesWritten += bytesRead;
                    if (totalBytesWritten > _options.MaxFileSizeBytes)
                    {
                        throw new InvalidOperationException($"File exceeds maximum allowed size of {_options.MaxFileSizeBytes} bytes.");
                    }

                    // Capture initial header bytes for magic bytes validation
                    if (headerBytesRead < headerBuffer.Length)
                    {
                        var needed = Math.Min(bytesRead, headerBuffer.Length - headerBytesRead);
                        Array.Copy(buffer, 0, headerBuffer, headerBytesRead, needed);
                        headerBytesRead += needed;
                    }

                    await fileStream.WriteAsync(buffer.AsMemory(0, bytesRead), cancellationToken);
                    cryptoStream.Write(buffer, 0, bytesRead);
                }
            }

            cryptoStream.FlushFinalBlock();
            var sha256Hex = Convert.ToHexString(sha256.Hash!).ToLowerInvariant();

            // Run integrity validation on the saved file
            var validation = _validator.Validate(
                originalFileName,
                declaredContentType,
                totalBytesWritten,
                headerBuffer.AsSpan(0, headerBytesRead),
                sha256Hex,
                allowedExtensions);

            if (!validation.IsValid)
            {
                DeletePhysicalFileQuietly(tempPhysicalPath);
                throw new InvalidOperationException($"Validation failed: {validation.ErrorCode} - {validation.ErrorMessage}");
            }

            _logger.LogInformation("Saved temporary document {TempPath} of size {Size} bytes with SHA-256 {Hash}",
                tempRelativePath, totalBytesWritten, sha256Hex);

            return new TempFileResult(
                tempRelativePath,
                validation.VerifiedExtension,
                validation.VerifiedMimeType,
                totalBytesWritten,
                sha256Hex);
        }
        catch (Exception ex)
        {
            DeletePhysicalFileQuietly(tempPhysicalPath);
            _logger.LogError(ex, "Failed to save temporary document from original file {OriginalName}", originalFileName);
            throw;
        }
    }

    public Task<string> PromoteTempFileAsync(
        string tempRelativePath,
        string accountType,
        string extension,
        CancellationToken cancellationToken = default)
    {
        var sanitizedAccountType = string.IsNullOrWhiteSpace(accountType) ? "general" : accountType.Trim().ToLowerInvariant();
        if (sanitizedAccountType.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
        {
            sanitizedAccountType = "general";
        }

        var normalizedExt = extension.StartsWith('.') ? extension.ToLowerInvariant() : $".{extension.ToLowerInvariant()}";
        var now = DateTimeOffset.UtcNow;
        var permanentRelativeDir = Path.Combine(sanitizedAccountType, now.ToString("yyyy"), now.ToString("MM"));
        var permanentFileName = $"{Guid.NewGuid():N}{normalizedExt}";
        var permanentRelativePath = Path.Combine(permanentRelativeDir, permanentFileName).Replace('\\', '/');

        return PromoteTempFileToPathAsync(tempRelativePath, permanentRelativePath, cancellationToken);
    }

    public Task<string> PromoteTempFileToPathAsync(
        string tempRelativePath,
        string destinationRelativePath,
        CancellationToken cancellationToken = default)
    {
        var normalizedDestRelative = destinationRelativePath.Replace('\\', '/');
        var destinationPhysicalPath = ResolveAndValidatePath(normalizedDestRelative);

        if (File.Exists(destinationPhysicalPath))
        {
            // Idempotent return if destination already promoted before a crash
            return Task.FromResult(normalizedDestRelative);
        }

        var sourcePhysicalPath = ResolveAndValidatePath(tempRelativePath);
        if (!File.Exists(sourcePhysicalPath))
        {
            throw new FileNotFoundException("Temporary file not found for promotion.", sourcePhysicalPath);
        }

        var destinationDir = Path.GetDirectoryName(destinationPhysicalPath)!;
        EnsureDirectoryExists(destinationDir);

        File.Move(sourcePhysicalPath, destinationPhysicalPath);

        _logger.LogInformation("Promoted temporary document {TempPath} to permanent path {PermanentPath}",
            tempRelativePath, normalizedDestRelative);

        return Task.FromResult(normalizedDestRelative);
    }

    public Task<Stream> OpenReadStreamAsync(string relativePath, CancellationToken cancellationToken = default)
    {
        var physicalPath = ResolveAndValidatePath(relativePath);
        if (!File.Exists(physicalPath))
        {
            throw new FileNotFoundException("Requested physical document file not found.", physicalPath);
        }

        Stream stream = new FileStream(physicalPath, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, true);
        return Task.FromResult(stream);
    }

    public Task<bool> DeleteFileAsync(string relativePath, CancellationToken cancellationToken = default)
    {
        var physicalPath = ResolveAndValidatePath(relativePath);
        if (File.Exists(physicalPath))
        {
            File.Delete(physicalPath);
            _logger.LogInformation("Deleted physical document file at {Path}", relativePath);
            return Task.FromResult(true);
        }

        return Task.FromResult(false);
    }

    public Task<bool> FileExistsAsync(string relativePath, CancellationToken cancellationToken = default)
    {
        var physicalPath = ResolveAndValidatePath(relativePath);
        return Task.FromResult(File.Exists(physicalPath));
    }

    public async Task<string> ComputeFileSha256Async(string relativePath, CancellationToken cancellationToken = default)
    {
        await using var stream = await OpenReadStreamAsync(relativePath, cancellationToken);
        using var sha256 = SHA256.Create();
        var hashBytes = await sha256.ComputeHashAsync(stream, cancellationToken);
        return Convert.ToHexString(hashBytes).ToLowerInvariant();
    }

    public Task<IReadOnlyList<PhysicalStorageFileInfo>> ListExpiredTempFilesAsync(
        TimeSpan olderThan,
        CancellationToken cancellationToken = default)
    {
        if (!Directory.Exists(_tempFullPath))
        {
            return Task.FromResult<IReadOnlyList<PhysicalStorageFileInfo>>([]);
        }

        var cutoffUtc = DateTimeOffset.UtcNow.Subtract(olderThan);
        var dirInfo = new DirectoryInfo(_tempFullPath);
        var list = new List<PhysicalStorageFileInfo>();

        foreach (var file in dirInfo.EnumerateFiles("*.tmp"))
        {
            if (file.LastWriteTimeUtc < cutoffUtc)
            {
                var relative = Path.Combine(_options.TempDirectoryName, file.Name).Replace('\\', '/');
                list.Add(new PhysicalStorageFileInfo(
                    relative,
                    file.FullName,
                    file.Length,
                    file.CreationTimeUtc,
                    file.LastWriteTimeUtc));
            }
        }

        return Task.FromResult<IReadOnlyList<PhysicalStorageFileInfo>>(list);
    }

    public Task<IReadOnlyList<PhysicalStorageFileInfo>> ListPermanentFilesAsync(
        TimeSpan olderThan,
        CancellationToken cancellationToken = default)
    {
        if (!Directory.Exists(_rootFullPath))
        {
            return Task.FromResult<IReadOnlyList<PhysicalStorageFileInfo>>([]);
        }

        var cutoffUtc = DateTimeOffset.UtcNow.Subtract(olderThan);
        var list = new List<PhysicalStorageFileInfo>();
        var rootDir = new DirectoryInfo(_rootFullPath);

        foreach (var file in rootDir.EnumerateFiles("*", SearchOption.AllDirectories))
        {
            if (cancellationToken.IsCancellationRequested)
            {
                break;
            }

            if (file.FullName.StartsWith(_tempFullPath, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (file.LastWriteTimeUtc < cutoffUtc)
            {
                var relative = Path.GetRelativePath(_rootFullPath, file.FullName).Replace('\\', '/');
                list.Add(new PhysicalStorageFileInfo(
                    relative,
                    file.FullName,
                    file.Length,
                    file.CreationTimeUtc,
                    file.LastWriteTimeUtc));
            }
        }

        return Task.FromResult<IReadOnlyList<PhysicalStorageFileInfo>>(list);
    }

    public string ResolveAndValidatePath(string relativePath)
    {
        _validator.ValidateSafeRelativePath(relativePath);

        var normalized = relativePath.Replace('/', Path.DirectorySeparatorChar).TrimStart(Path.DirectorySeparatorChar);
        var fullPath = Path.GetFullPath(Path.Combine(_rootFullPath, normalized));

        if (!fullPath.StartsWith(_rootFullPath, StringComparison.OrdinalIgnoreCase))
        {
            throw new SecurityException("Access denied: Path escapes storage root boundary.");
        }

        return fullPath;
    }

    private static void EnsureDirectoryExists(string path)
    {
        if (!Directory.Exists(path))
        {
            Directory.CreateDirectory(path);
        }
    }

    private void DeletePhysicalFileQuietly(string physicalPath)
    {
        try
        {
            if (File.Exists(physicalPath))
            {
                File.Delete(physicalPath);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to quietly delete file {Path}", physicalPath);
        }
    }
}

