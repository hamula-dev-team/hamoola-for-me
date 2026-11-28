using Hamoola.Administration.Application.DTOs;
using Hamoola.BuildingBlocks.Contracts.Verification;

namespace Hamoola.Administration.Application.Interfaces;

public interface IVerificationReviewService
{
    Task<VerificationCaseDetailDto> GetCaseDetailsAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        CancellationToken cancellationToken = default);

    Task<VerificationDocumentStreamContractDto> PreviewDocumentStreamAsync(
        Guid caseId,
        Guid documentId,
        Guid claimId,
        Guid reviewerId,
        CancellationToken cancellationToken = default);

    Task<DocumentAuditRecordDto> ReviewDocumentAsync(
        Guid caseId,
        Guid documentId,
        Guid claimId,
        Guid reviewerId,
        ReviewDocumentRequest request,
        CancellationToken cancellationToken = default);
}

