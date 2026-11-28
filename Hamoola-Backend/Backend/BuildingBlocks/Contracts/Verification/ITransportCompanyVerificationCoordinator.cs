using System.Data.Common;

namespace Hamoola.BuildingBlocks.Contracts.Verification;

/// <summary>
/// Coordinates Administration approval promotion for TransportCompany foundation and activity licenses.
/// </summary>
public interface ITransportCompanyVerificationCoordinator
{
    Task<PromotionExecutionResult> PromoteTransportCompanyAsync(
        TransportCompanyPromotionRequest request,
        CancellationToken cancellationToken = default);
}

public sealed record TransportCompanyPromotionRequest(
    Guid VerificationCaseId,
    Guid VerificationRequestId,
    Guid UserId,
    DraftSubjectType DraftSubjectType,
    Guid ReviewerAdminId,
    string? ReviewNotes,
    DateTimeOffset ApprovedAtUtc,
    string? ActivityKind = null,
    DbTransaction? SharedTransaction = null,
    Guid? TargetDraftId = null);

