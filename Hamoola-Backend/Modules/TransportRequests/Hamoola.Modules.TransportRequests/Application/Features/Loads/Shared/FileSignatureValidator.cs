using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;

/// <summary>
/// Validates uploaded file magic bytes, extension parity, and category rules for <c>CargoPhoto</c> and <c>SupportingDocument</c>.
/// </summary>
internal static class FileSignatureValidator
{
    public sealed record ValidatedFileFormat(string MimeType, string FileExtension, string SafeFileName);

    public static Result<ValidatedFileFormat> Validate(
        string attachmentCategory,
        string originalFileName,
        ReadOnlySpan<byte> bytes)
    {
        var safeName = SanitizeFileName(originalFileName);
        if (string.IsNullOrWhiteSpace(safeName) || bytes.Length == 0)
        {
            return Result<ValidatedFileFormat>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentEmptyOrInvalidName", ErrorKind.Validation));
        }

        var ext = Path.GetExtension(safeName).TrimStart('.').ToLowerInvariant();
        var detectedMime = DetectMimeFromMagicBytes(bytes);

        if (detectedMime is null || !ExtensionMatchesMime(ext, detectedMime))
        {
            return Result<ValidatedFileFormat>.Failure(
                new DomainError("TransportRequests.Loads.InvalidFileSignature", ErrorKind.Validation));
        }

        if (attachmentCategory == "CargoPhoto"
            && detectedMime is not ("image/jpeg" or "image/png" or "image/webp"))
        {
            return Result<ValidatedFileFormat>.Failure(
                new DomainError("TransportRequests.Loads.UnsupportedAttachmentFormat", ErrorKind.Validation));
        }

        if (attachmentCategory == "SupportingDocument"
            && detectedMime is not ("application/pdf" or "image/jpeg" or "image/png"))
        {
            return Result<ValidatedFileFormat>.Failure(
                new DomainError("TransportRequests.Loads.UnsupportedAttachmentFormat", ErrorKind.Validation));
        }

        return Result<ValidatedFileFormat>.Success(new ValidatedFileFormat(detectedMime, ext, safeName));
    }

    private static string? DetectMimeFromMagicBytes(ReadOnlySpan<byte> bytes)
    {
        if (bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            return "image/jpeg";
        }

        if (bytes.Length >= 8
            && bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47
            && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A)
        {
            return "image/png";
        }

        if (bytes.Length >= 12
            && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
            && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P')
        {
            return "image/webp";
        }

        if (bytes.Length >= 5
            && bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F' && bytes[4] == '-')
        {
            return "application/pdf";
        }

        return null;
    }

    private static bool ExtensionMatchesMime(string ext, string mime) => (mime, ext) switch
    {
        ("image/jpeg", "jpg" or "jpeg") => true,
        ("image/png", "png") => true,
        ("image/webp", "webp") => true,
        ("application/pdf", "pdf") => true,
        _ => false,
    };

    private static string SanitizeFileName(string originalFileName)
    {
        var baseName = Path.GetFileName(originalFileName).Trim();
        if (baseName.Length > 180)
        {
            var ext = Path.GetExtension(baseName);
            baseName = string.Concat(baseName.AsSpan(0, Math.Max(1, 180 - ext.Length)), ext);
        }
        return baseName;
    }
}
