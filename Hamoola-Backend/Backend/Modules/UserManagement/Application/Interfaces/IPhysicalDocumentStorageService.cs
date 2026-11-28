using System.Security.Claims;
using Hamoola.BuildingBlocks.Storage;

namespace Hamoola.UserManagement.Application.Interfaces;

public sealed record ProfileDocumentDto(
    Guid Id,
    Guid UserProfileId,
    string DocumentType,
    string FileName,
    string MimeType,
    long FileSizeBytes,
    string StoragePath,
    string Sha256Hash,
    string DocumentStatus,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record DocumentUploadResult
{
    public bool Succeeded { get; init; }
    public string? ErrorCode { get; init; }
    public string? ErrorMessage { get; init; }
    public ProfileDocumentDto? Document { get; init; }

    public static DocumentUploadResult Success(ProfileDocumentDto document) =>
        new() { Succeeded = true, Document = document };

    public static DocumentUploadResult Failed(string errorCode, string errorMessage) =>
        new() { Succeeded = false, ErrorCode = errorCode, ErrorMessage = errorMessage };
}

public sealed record DocumentDownloadResult
{
    public bool Succeeded { get; init; }
    public string? ErrorCode { get; init; }
    public string? ErrorMessage { get; init; }
    public Stream? ContentStream { get; init; }
    public string? FileName { get; init; }
    public string? MimeType { get; init; }
    public long FileSizeBytes { get; init; }
    public string? Sha256Hash { get; init; }

    public static DocumentDownloadResult Success(
        Stream stream,
        string fileName,
        string mimeType,
        long fileSizeBytes,
        string sha256Hash) =>
        new()
        {
            Succeeded = true,
            ContentStream = stream,
            FileName = fileName,
            MimeType = mimeType,
            FileSizeBytes = fileSizeBytes,
            Sha256Hash = sha256Hash
        };

    public static DocumentDownloadResult Failed(string errorCode, string errorMessage) =>
        new() { Succeeded = false, ErrorCode = errorCode, ErrorMessage = errorMessage };
}

public interface IPhysicalDocumentStorageService
{
    Task<DocumentUploadResult> UploadDocumentAsync(
        Guid userId,
        string documentType,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        CancellationToken cancellationToken = default);

    Task<DocumentDownloadResult> GetDocumentStreamAsync(
        Guid documentId,
        ClaimsPrincipal caller,
        CancellationToken cancellationToken = default);

    Task<bool> DeleteDocumentAsync(
        Guid documentId,
        ClaimsPrincipal caller,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ProfileDocumentDto>> GetUserDocumentsAsync(
        Guid userId,
        CancellationToken cancellationToken = default);
}

