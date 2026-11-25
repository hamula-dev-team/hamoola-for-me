namespace Hamoola.BuildingBlocks.Storage;

public sealed record FileValidationResult
{
    public bool IsValid { get; init; }
    public string? ErrorCode { get; init; }
    public string? ErrorMessage { get; init; }
    public string VerifiedExtension { get; init; } = string.Empty;
    public string VerifiedMimeType { get; init; } = string.Empty;
    public long FileSizeBytes { get; init; }
    public string Sha256Hash { get; init; } = string.Empty;

    public static FileValidationResult Success(
        string verifiedExtension,
        string verifiedMimeType,
        long fileSizeBytes,
        string sha256Hash) =>
        new()
        {
            IsValid = true,
            VerifiedExtension = verifiedExtension,
            VerifiedMimeType = verifiedMimeType,
            FileSizeBytes = fileSizeBytes,
            Sha256Hash = sha256Hash
        };

    public static FileValidationResult Failure(string errorCode, string errorMessage) =>
        new()
        {
            IsValid = false,
            ErrorCode = errorCode,
            ErrorMessage = errorMessage
        };
}

