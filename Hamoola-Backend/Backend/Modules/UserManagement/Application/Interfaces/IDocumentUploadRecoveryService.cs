using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application.Interfaces;

public interface IDocumentUploadRecoveryService
{
    Task<int> ProcessPendingOperationsAsync(CancellationToken cancellationToken = default);
    Task<DocumentUploadOperation?> GetOperationAsync(Guid operationId, CancellationToken cancellationToken = default);
}

