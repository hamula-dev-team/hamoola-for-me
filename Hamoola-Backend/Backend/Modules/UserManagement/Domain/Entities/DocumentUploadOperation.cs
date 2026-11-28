namespace Hamoola.UserManagement.Domain.Entities;

public enum DocumentUploadStatus
{
    Initiated = 1,
    FilesStaged = 2,
    DatabaseCommitted = 3,
    FilesPromoted = 4,
    Completed = 5,
    Failed = 6,
    Compensated = 7
}

public sealed class DocumentUploadOperation
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid UserProfileId { get; set; }
    public Guid? DraftId { get; set; }
    public string OperationKind { get; set; } = "DraftUpload";
    public string DocumentType { get; set; } = string.Empty;
    public string AccountType { get; set; } = string.Empty;
    public Guid TargetDocumentId { get; set; } = Guid.NewGuid();
    public Guid? ReplacedDocumentId { get; set; }
    public string? ReplacedDocumentPreviousStatus { get; set; }
    public string? ReplacedStoragePath { get; set; }
    public string OriginalFileName { get; set; } = string.Empty;
    public string DeclaredContentType { get; set; } = string.Empty;
    public string? VerifiedMimeType { get; set; }
    public string? VerifiedExtension { get; set; }
    public long FileSizeBytes { get; set; }
    public string? Sha256Hash { get; set; }
    public string? TempRelativePath { get; set; }
    public string? PermanentRelativePath { get; set; }
    public int? ExpectedEditVersion { get; set; }
    public DocumentUploadStatus Status { get; set; } = DocumentUploadStatus.Initiated;
    public string? FailureReason { get; set; }
    public string? ErrorDetails { get; set; }
    public bool IsPermanentFailure { get; set; }
    public bool IsExhausted { get; set; }
    public int RetryCount { get; set; }
    public DateTimeOffset? NextRetryAtUtc { get; set; }
    public string? LeaseOwner { get; set; }
    public DateTimeOffset? LeaseExpiresAtUtc { get; set; }
    public int ConcurrencyVersion { get; set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public DateTimeOffset? CompletedAtUtc { get; set; }
    public DateTimeOffset? CompensatedAtUtc { get; set; }
}

