namespace Hamoola.BuildingBlocks.Contracts.Verification;

public interface IDraftActionRequiredCoordinator
{
    Task<DraftReopenExecutionResult> ReopenDraftForActionRequiredAsync(
        DraftReopenExecutionRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record DraftReopenExecutionRequest(
    Guid VerificationCaseId,
    Guid VerificationRequestId,
    Guid UserId,
    Guid ReviewerAdminId,
    IReadOnlyList<RejectionReasonContractItem> RejectionReasons,
    string? ReviewNotes,
    DateTimeOffset RejectedAtUtc);

public sealed record RejectionReasonContractItem(
    string TargetType,
    string? TargetIdentifier,
    string ReasonCode,
    string Description,
    bool RequiresReplacement);

public sealed record DraftReopenExecutionResult(
    bool Succeeded,
    DraftReopenFailureReason FailureReason,
    string? ErrorMessage = null,
    Guid? DraftId = null);

public enum DraftReopenFailureReason
{
    None,
    DraftNotFound,
    InvalidState,
    DatabaseError,
    TransientError
}

