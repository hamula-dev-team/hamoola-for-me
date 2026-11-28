using Hamoola.Administration.Application.DTOs;

namespace Hamoola.Administration.Application.Interfaces;

public interface IVerificationClaimService
{
    Task<ClaimCaseResponseDto> ClaimCaseAsync(
        Guid caseId,
        Guid reviewerId,
        string reviewerName,
        CancellationToken cancellationToken = default);

    Task<RenewClaimResponseDto> RenewClaimAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        CancellationToken cancellationToken = default);

    Task<ReleaseClaimResponseDto> ReleaseClaimAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        string? reason,
        CancellationToken cancellationToken = default);
}

