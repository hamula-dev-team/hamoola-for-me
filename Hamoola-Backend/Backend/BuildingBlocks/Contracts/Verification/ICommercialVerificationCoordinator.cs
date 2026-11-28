namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Coordinates Administration approval promotion and action-required reopening
/// for IndividualMerchant and CompanyMerchant commercial verification drafts.
/// </summary>
public interface ICommercialVerificationCoordinator
{
    Task<PromotionExecutionResult> PromoteCommercialAsync(
        CommercialPromotionRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftReopenExecutionResult> ReopenCommercialDraftForActionRequiredAsync(
        CommercialDraftReopenRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record CommercialPromotionRequest(
    Guid VerificationCaseId,
    Guid VerificationRequestId,
    Guid UserId,
    DraftSubjectType DraftSubjectType,
    Guid ReviewerAdminId,
    string? ReviewNotes,
    DateTimeOffset ApprovedAtUtc);

public sealed record CommercialDraftReopenRequest(
    Guid VerificationCaseId,
    Guid VerificationRequestId,
    Guid UserId,
    DraftSubjectType DraftSubjectType,
    Guid ReviewerAdminId,
    IReadOnlyList<RejectionReasonContractItem> RejectionReasons,
    string? ReviewNotes,
    DateTimeOffset RejectedAtUtc);

