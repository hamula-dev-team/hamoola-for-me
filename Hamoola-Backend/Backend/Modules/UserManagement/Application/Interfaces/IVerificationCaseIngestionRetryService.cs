using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application.Interfaces;

public interface IVerificationCaseIngestionRetryService
{
    Task<int> ProcessPendingIngestionsAsync(CancellationToken cancellationToken = default);
    Task<CaseIngestionStatus> RetryRequestIngestionAsync(Guid verificationRequestId, CancellationToken cancellationToken = default);
}

