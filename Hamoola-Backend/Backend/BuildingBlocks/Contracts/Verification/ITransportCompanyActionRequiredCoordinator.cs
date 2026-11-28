using System.Data.Common;

namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Coordinates Administration ActionRequired reopening and FinalRejected closure
/// for TransportCompany foundation and activity license drafts.
/// </summary>
public interface ITransportCompanyActionRequiredCoordinator
{
    Task<DraftReopenExecutionResult> ReopenOrFinalizeTransportCompanyDraftAsync(
        TransportCompanyDraftRejectionRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record TransportCompanyDraftRejectionRequest(
    Guid VerificationCaseId,
    Guid VerificationRequestId,
    Guid UserId,
    DraftSubjectType DraftSubjectType,
    Guid ReviewerAdminId,
    IReadOnlyList<RejectionReasonContractItem> RejectionReasons,
    string? ReviewNotes,
    DateTimeOffset RejectedAtUtc,
    bool IsFinalRejection = false,
    string? ActivityKind = null,
    DbTransaction? SharedTransaction = null,
    Guid? TargetDraftId = null);

