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

public sealed class RegistrationOperation
{
    public Guid IdempotencyKey { get; init; }
    public string RequestFingerprint { get; init; } = string.Empty;
    public string FingerprintKeyVersion { get; init; } = string.Empty;
    public RegistrationProcess Process { get; init; } = null!;
    public byte[] RegistrationAccessTokenHash { get; set; } = [];
    public byte[]? EncryptedRegistrationAccessToken { get; set; }
    public string TokenEncryptionKeyVersion { get; set; } = string.Empty;
    public byte[]? EncryptedVerificationProof { get; set; }
    public string? ProofEncryptionKeyVersion { get; set; }
    public DateTimeOffset? VerificationProofExpiresAtUtc { get; set; }
    public DateTimeOffset RegistrationAccessTokenExpiresAtUtc { get; set; }
    public DateTimeOffset IdempotencyExpiresAtUtc { get; init; }
    public string MaskedPhoneNumber { get; set; } = string.Empty;
    public DateTimeOffset OtpExpiresAtUtc { get; set; }
    public DateTimeOffset ResendAvailableAtUtc { get; set; }
    public bool OtpDispatchSucceeded { get; set; }
}
