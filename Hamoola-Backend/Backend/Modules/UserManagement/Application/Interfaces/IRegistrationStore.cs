using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application.Interfaces;

public interface IRegistrationStore
{
    ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken);
    RegistrationOperation? FindByIdempotencyKey(Guid key, DateTimeOffset nowUtc);
    RegistrationOperation? FindOperationByRegistrationBindingId(Guid registrationBindingId);
    IReadOnlyCollection<RegistrationOperation> GetAllOperations();
    void CleanupExpired(DateTimeOffset nowUtc);
    void Create(RegistrationOperation operation);
    RegistrationProcess? FindProcess(Guid registrationBindingId);
    void Save(RegistrationOperation operation);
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
