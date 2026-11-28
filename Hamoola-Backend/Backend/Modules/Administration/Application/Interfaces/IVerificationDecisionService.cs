using Hamoola.Administration.Application.DTOs;

namespace Hamoola.Administration.Application.Interfaces;

public interface IVerificationDecisionService
{
    Task<VerificationDecisionResultDto> ApproveCaseAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        string reviewerName,
        ApproveVerificationCaseRequest request,
        CancellationToken cancellationToken = default);

    Task<VerificationDecisionResultDto> RejectCaseAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        string reviewerName,
        RejectVerificationCaseRequest request,
        CancellationToken cancellationToken = default);
}

