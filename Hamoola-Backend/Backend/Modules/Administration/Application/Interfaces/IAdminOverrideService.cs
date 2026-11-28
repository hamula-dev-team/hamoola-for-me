using Hamoola.Administration.Application.DTOs;

namespace Hamoola.Administration.Application.Interfaces;

public interface IAdminOverrideService
{
    Task<AdminOverrideOperationDto> ReopenCaseAsync(
        Guid caseId,
        Guid superAdminId,
        string superAdminName,
        CaseReopenRequest request,
        CancellationToken cancellationToken = default);

    Task<AdminOverrideOperationDto> ForceReleaseClaimAsync(
        Guid caseId,
        Guid superAdminId,
        string superAdminName,
        ForceReleaseClaimRequest request,
        CancellationToken cancellationToken = default);

    Task<AdminOverrideOperationDto> RecoverStuckDecisionAsync(
        Guid decisionId,
        Guid superAdminId,
        string superAdminName,
        StuckRecoveryRequest request,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<AdminOverrideOperationDto>> GetCaseOverridesAsync(
        Guid caseId,
        CancellationToken cancellationToken = default);
}

