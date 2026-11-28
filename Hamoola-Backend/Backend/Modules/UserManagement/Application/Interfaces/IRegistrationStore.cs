using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application.Interfaces;

public interface IRegistrationStore
{
    ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken);
    Task<RegistrationOperation?> FindByIdempotencyKeyAsync(Guid key, DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
    Task<RegistrationOperation?> FindOperationByRegistrationBindingIdAsync(Guid registrationBindingId, CancellationToken cancellationToken = default);
    Task<RegistrationProcess?> FindProcessAsync(Guid registrationBindingId, CancellationToken cancellationToken = default);
    Task CreateAsync(RegistrationOperation operation, CancellationToken cancellationToken = default);
    Task SaveAsync(RegistrationOperation operation, CancellationToken cancellationToken = default);
    Task<int> CleanupExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<RegistrationOperation>> GetExpiredPendingRegistrationsAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<RegistrationOperation>> GetPendingRetryOperationsAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
    Task<IReadOnlyCollection<RegistrationOperation>> GetAllOperationsAsync(CancellationToken cancellationToken = default);
    IReadOnlyCollection<RegistrationOperation> GetAllOperations();
}
