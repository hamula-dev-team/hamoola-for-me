using System.Security.Cryptography;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Modules.TransportRequests.Infrastructure.Storage;

/// <summary>
/// Local development object vault storing attachments outside <c>wwwroot</c> under <c>App_Data/load-attachments</c>.
/// </summary>
internal sealed class LocalLoadAttachmentStorage(IHostEnvironment hostEnvironment) : ILoadAttachmentStorage
{
    private const string DevBucket = "local-dev-vault";

    private string BaseDirectory =>
        Path.GetFullPath(Path.Combine(hostEnvironment.ContentRootPath, "App_Data", "load-attachments"));

    public async Task<StoredAttachmentObject> SaveAsync(
        Guid loadId,
        Guid attachmentId,
        string fileExtension,
        byte[] content,
        CancellationToken ct = default)
    {
        var safeExt = fileExtension.TrimStart('.').ToLowerInvariant();
        var objectKey = $"{loadId:N}/{attachmentId:N}.{safeExt}";
        var fullPath = ResolveSafePath(objectKey);

        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
        await File.WriteAllBytesAsync(fullPath, content, ct);

        var hashHex = Convert.ToHexStringLower(SHA256.HashData(content));
        return new StoredAttachmentObject(DevBucket, objectKey, hashHex, content.LongLength);
    }

    public Task<Stream?> OpenReadAsync(
        string bucket,
        string objectKey,
        CancellationToken ct = default)
    {
        if (!string.Equals(bucket, DevBucket, StringComparison.Ordinal))
        {
            return Task.FromResult<Stream?>(null);
        }

        var fullPath = ResolveSafePath(objectKey);
        if (!File.Exists(fullPath))
        {
            return Task.FromResult<Stream?>(null);
        }

        Stream stream = new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.Read, 65536, useAsync: true);
        return Task.FromResult<Stream?>(stream);
    }

    public Task DeleteIfExistsAsync(
        string bucket,
        string objectKey,
        CancellationToken ct = default)
    {
        if (string.Equals(bucket, DevBucket, StringComparison.Ordinal))
        {
            var fullPath = ResolveSafePath(objectKey);
            if (File.Exists(fullPath))
            {
                File.Delete(fullPath);
            }
        }
        return Task.CompletedTask;
    }

    private string ResolveSafePath(string objectKey)
    {
        var normalizedKey = objectKey.Replace('/', Path.DirectorySeparatorChar);
        var combined = Path.GetFullPath(Path.Combine(BaseDirectory, normalizedKey));
        var rootWithSep = BaseDirectory.EndsWith(Path.DirectorySeparatorChar)
            ? BaseDirectory
            : BaseDirectory + Path.DirectorySeparatorChar;
        if (!combined.StartsWith(rootWithSep, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Attempted storage path traversal outside vault root.");
        }
        return combined;
    }
}
