namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Coordinates Administration approval promotion for TransportOffice foundation and activity licenses.
/// </summary>
public interface ITransportOfficeVerificationCoordinator
{
    Task<PromotionExecutionResult> PromoteTransportOfficeAsync(
        TransportOfficePromotionRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record TransportOfficePromotionRequest(
    Guid VerificationCaseId,
    Guid VerificationRequestId,
    Guid UserId,
    DraftSubjectType DraftSubjectType,
    Guid ReviewerAdminId,
    string? ReviewNotes,
    DateTimeOffset ApprovedAtUtc,
    bool ConfirmFoundationVersionChange = false);

