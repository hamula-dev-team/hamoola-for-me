namespace Hamoola.BuildingBlocks.Contracts.Verification;

public interface IVerificationPromotionCoordinator
{
    Task<PromotionExecutionResult> PromoteVerifiedProfileAsync(
        PromotionExecutionRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record PromotionExecutionRequest(
    Guid VerificationCaseId,
    Guid VerificationRequestId,
    Guid UserId,
    Guid ReviewerAdminId,
    string? ReviewNotes,
    DateTimeOffset ApprovedAtUtc);

public sealed record PromotionExecutionResult(
    bool Succeeded,
    PromotionFailureReason FailureReason,
    string? ErrorMessage = null,
    int NewVerifiedVersion = 0,
    Guid? ProfileId = null);

public enum PromotionFailureReason
{
    None,
    RequestNotFound,
    InvalidState,
    VersionConflict,
    DatabaseError,
    TransientError
}

