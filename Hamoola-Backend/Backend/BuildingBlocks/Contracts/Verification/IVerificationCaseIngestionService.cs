namespace Hamoola.BuildingBlocks.Contracts.Verification;

public interface IVerificationCaseIngestionService
{
    Task<VerificationCaseIngestionResult> IngestCaseAsync(
        VerificationCaseIngestionRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record VerificationCaseIngestionRequest(
    Guid VerificationRequestId,
    Guid UserId,
    Guid UserProfileId,
    Guid SnapshotId,
    string AccountType,
    int SubmissionNumber,
    string FullName,
    string PhoneNumber,
    DateTimeOffset SubmittedAtUtc,
    DraftSubjectType? DraftSubjectType = null,
    Guid? VehicleCombinationId = null);

public sealed record VerificationCaseIngestionResult(
    bool Succeeded,
    Guid? VerificationCaseId,
    string? ErrorMessage);

