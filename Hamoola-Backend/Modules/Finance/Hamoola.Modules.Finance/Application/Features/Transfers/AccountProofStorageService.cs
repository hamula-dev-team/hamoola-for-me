using Hamoola.BuildingBlocks.Results;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Modules.Finance.Application.Features.Transfers;

/// <summary>
/// Safe local proof-of-ownership document store under <c>App_Data/finance-account-proofs</c>.
/// Validates MIME/extension allowlist, magic-byte file signature, size limit, and prevents path traversal.
/// </summary>
internal sealed class AccountProofStorageService(IHostEnvironment environment)
{
    public const long MaxProofBytes = 5 * 1024 * 1024; // 5 MB

    private static readonly Dictionary<string, string> ExtensionToContentType = new(StringComparer.OrdinalIgnoreCase)
    {
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".webp"] = "image/webp",
        [".pdf"] = "application/pdf",
    };

    private string BaseDirectory =>
        Path.GetFullPath(Path.Combine(environment.ContentRootPath, "App_Data", "finance-account-proofs"));

    public async Task<Result<UploadAccountProofResultDto>> SaveProofAsync(
        Stream content,
        string originalFileName,
        long contentLength,
        CancellationToken ct = default)
    {
        if (contentLength <= 0 || contentLength > MaxProofBytes)
        {
            return Result<UploadAccountProofResultDto>.Failure(
                new DomainError("Finance.Accounts.ProofInvalidSize", ErrorKind.Validation));
        }

        var ext = Path.GetExtension(originalFileName ?? string.Empty).ToLowerInvariant();
        if (!ExtensionToContentType.TryGetValue(ext, out var contentType))
        {
            return Result<UploadAccountProofResultDto>.Failure(
                new DomainError("Finance.Accounts.ProofInvalidFileType", ErrorKind.Validation));
        }

        using var buffer = new MemoryStream((int)Math.Min(contentLength, MaxProofBytes));
        await content.CopyToAsync(buffer, ct);
        var bytes = buffer.ToArray();
        if (bytes.Length <= 0 || bytes.Length > MaxProofBytes)
        {
            return Result<UploadAccountProofResultDto>.Failure(
                new DomainError("Finance.Accounts.ProofInvalidSize", ErrorKind.Validation));
        }

        if (!HasValidMagicBytes(bytes, ext))
        {
            return Result<UploadAccountProofResultDto>.Failure(
                new DomainError("Finance.Accounts.ProofInvalidFileType", ErrorKind.Validation));
        }

        Directory.CreateDirectory(BaseDirectory);
        var key = $"{Guid.CreateVersion7():N}{ext}";
        var fullPath = ResolveSafePath(key);
        if (fullPath is null)
        {
            return Result<UploadAccountProofResultDto>.Failure(
                new DomainError("Finance.Accounts.ProofInvalidFileType", ErrorKind.Validation));
        }

        await File.WriteAllBytesAsync(fullPath, bytes, ct);
        return Result<UploadAccountProofResultDto>.Success(
            new UploadAccountProofResultDto(key, contentType, bytes.Length));
    }

    public Result<(Stream Stream, string ContentType)> OpenProof(string proofAttachmentKey)
    {
        var fullPath = ResolveSafePath(proofAttachmentKey);
        if (fullPath is null || !File.Exists(fullPath))
        {
            return Result<(Stream, string)>.Failure(
                new DomainError("Finance.Accounts.ProofNotFound", ErrorKind.NotFound));
        }

        var ext = Path.GetExtension(fullPath).ToLowerInvariant();
        var contentType = ExtensionToContentType.GetValueOrDefault(ext, "application/octet-stream");
        return Result<(Stream, string)>.Success((File.OpenRead(fullPath), contentType));
    }

    public bool Exists(string? proofAttachmentKey)
    {
        if (string.IsNullOrWhiteSpace(proofAttachmentKey)) return false;
        var fullPath = ResolveSafePath(proofAttachmentKey);
        return fullPath is not null && File.Exists(fullPath);
    }

    private string? ResolveSafePath(string rawKey)
    {
        var trimmed = rawKey.Trim();
        if (string.IsNullOrEmpty(trimmed) || trimmed.Contains('/') || trimmed.Contains('\\') || trimmed.Contains(".."))
        {
            return null;
        }

        var candidate = Path.GetFullPath(Path.Combine(BaseDirectory, trimmed));
        var baseWithSep = BaseDirectory.EndsWith(Path.DirectorySeparatorChar)
            ? BaseDirectory
            : BaseDirectory + Path.DirectorySeparatorChar;
        return candidate.StartsWith(baseWithSep, StringComparison.OrdinalIgnoreCase)
            ? candidate
            : null;
    }

    private static bool HasValidMagicBytes(byte[] bytes, string ext)
    {
        if (bytes.Length < 4) return false;
        return ext switch
        {
            ".png" => bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47,
            ".jpg" or ".jpeg" => bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF,
            ".pdf" => bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44 && bytes[3] == 0x46,
            ".webp" => bytes.Length >= 12
                && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P',
            _ => false,
        };
    }
}
