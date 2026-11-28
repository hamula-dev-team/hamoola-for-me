namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Coordinates Administration ActionRequired reopening and FinalRejected closure
/// for TransportOffice foundation and activity license drafts.
/// </summary>
public interface ITransportOfficeActionRequiredCoordinator
{
    Task<DraftReopenExecutionResult> ReopenOrFinalizeTransportOfficeDraftAsync(
        TransportOfficeDraftRejectionRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record TransportOfficeDraftRejectionRequest(
    Guid VerificationCaseId,
    Guid VerificationRequestId,
    Guid UserId,
    DraftSubjectType DraftSubjectType,
    Guid ReviewerAdminId,
    IReadOnlyList<RejectionReasonContractItem> RejectionReasons,
    string? ReviewNotes,
    DateTimeOffset RejectedAtUtc,
    bool IsFinalRejection = false);

