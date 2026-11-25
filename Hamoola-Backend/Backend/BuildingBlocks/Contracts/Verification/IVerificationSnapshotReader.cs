namespace Hamoola.BuildingBlocks.Contracts.Verification;

public interface IVerificationSnapshotReader
{
    Task<VerificationSnapshotContractDto?> GetSnapshotDetailsAsync(
        Guid snapshotId,
        CancellationToken cancellationToken = default);

    Task<VerificationDocumentStreamContractDto?> OpenSnapshotDocumentStreamAsync(
        Guid snapshotId,
        Guid documentId,
        CancellationToken cancellationToken = default);
}

public sealed record VerificationSnapshotContractDto(
    Guid SnapshotId,
    Guid UserProfileId,
    int SubmissionNumber,
    string AccountType,
    string SnapshotDataPayload,
    string SnapshotSha256,
    DateTimeOffset CapturedAtUtc,
    IReadOnlyList<VerificationSnapshotDocumentContractDto> Documents);

public sealed record VerificationSnapshotDocumentContractDto(
    Guid DocumentId,
    string DocumentType,
    string FileName,
    string MimeType,
    long FileSizeBytes,
    string Sha256Hash,
    DateOnly? ExpiryDate,
    DateTimeOffset CapturedAtUtc);

public sealed record VerificationDocumentStreamContractDto(
    Guid DocumentId,
    string FileName,
    string MimeType,
    long FileSizeBytes,
    string Sha256Hash,
    Stream ContentStream);

