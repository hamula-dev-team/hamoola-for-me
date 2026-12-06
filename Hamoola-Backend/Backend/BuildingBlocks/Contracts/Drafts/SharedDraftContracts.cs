namespace Hamoola.BuildingBlocks.Contracts.Drafts;

public sealed record PendingDocumentUploadOperationDto(
    Guid OperationId,
    string DocumentType,
    string OperationKind,
    Guid TargetDocumentId,
    Guid? ReplacedDocumentId,
    string Status,
    bool IsPendingPromotion,
    string? FailureReason,
    bool IsPermanentFailure,
    bool IsExhausted,
    int RetryCount,
    DateTimeOffset? NextRetryAtUtc,
    DateTimeOffset UpdatedAtUtc,
    DateTimeOffset? CompletedAtUtc,
    DateTimeOffset? CompensatedAtUtc);

public sealed record DraftDocumentViewDto(
    Guid DocumentId,
    string DocumentType,
    string FileName,
    string MimeType,
    long FileSizeBytes,
    string DocumentStatus,
    string? DocumentNumber,
    DateOnly? IssueDate,
    DateOnly? ExpiryDate,
    string? RejectionReason,
    DateTimeOffset UploadedAtUtc);

public sealed record DraftRejectionInfoDto(
    DateTimeOffset RejectedAtUtc,
    string? RejectionReasonSummary,
    int SubmissionNumber);

public sealed record DraftReadinessDto(
    bool IsReady,
    string DraftStatus,
    int EditVersion,
    IReadOnlyList<string> MissingFields,
    IReadOnlyList<string> MissingDocuments,
    IReadOnlyList<string> ValidationErrors);

public sealed record SubmitDraftRequest(
    [property: System.Text.Json.Serialization.JsonPropertyName("expectedEditVersion")] int ExpectedEditVersion);

public sealed record SubmitDraftResponse(
    Guid SnapshotId,
    Guid RequestId,
    int SubmissionNumber,
    string Status,
    DateTimeOffset SubmittedAtUtc,
    string? IngestionStatus = null,
    Guid? CaseId = null);

public sealed record DraftOperationResult<T>
{
    public bool Succeeded { get; init; }
    public int StatusCode { get; init; } = 200;
    public string? ErrorCode { get; init; }
    public string? ErrorMessage { get; init; }
    public T? Value { get; init; }

    public static DraftOperationResult<T> Success(T value, int statusCode = 200) =>
        new() { Succeeded = true, StatusCode = statusCode, Value = value };

    public static DraftOperationResult<T> Conflict(string message, string errorCode = "CONCURRENCY_CONFLICT") =>
        new() { Succeeded = false, StatusCode = 409, ErrorCode = errorCode, ErrorMessage = message };

    public static DraftOperationResult<T> BadRequest(string message, string errorCode = "BAD_REQUEST") =>
        new() { Succeeded = false, StatusCode = 400, ErrorCode = errorCode, ErrorMessage = message };

    public static DraftOperationResult<T> NotFound(string message, string errorCode = "NOT_FOUND") =>
        new() { Succeeded = false, StatusCode = 404, ErrorCode = errorCode, ErrorMessage = message };

    public static DraftOperationResult<T> Forbidden(string message, string errorCode = "FORBIDDEN") =>
        new() { Succeeded = false, StatusCode = 403, ErrorCode = errorCode, ErrorMessage = message };

    public static DraftOperationResult<T> InternalError(string message, string errorCode = "INTERNAL_ERROR") =>
        new() { Succeeded = false, StatusCode = 500, ErrorCode = errorCode, ErrorMessage = message };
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
