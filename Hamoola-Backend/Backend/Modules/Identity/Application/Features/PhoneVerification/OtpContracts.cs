using Hamoola.BuildingBlocks.Contracts.Identity;

namespace Hamoola.Identity.Application;

public interface IOtpGenerator
{
    string GenerateOtp();
}

public interface IOtpDeliveryProvider
{
    ValueTask DeliverAsync(DeliveredOtp message, CancellationToken cancellationToken);
}

public interface IOtpStore
{
    ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken);
    Task<OtpChallengeRecord?> FindByRegistrationBindingIdAsync(Guid registrationBindingId, CancellationToken cancellationToken = default);
    Task<OtpChallengeRecord?> FindLatestByPhoneNumberAsync(string phoneNumberE164, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DateTimeOffset>> GetSendTimesAsync(string phoneNumberE164, CancellationToken cancellationToken = default);
    Task RecordSendAsync(string phoneNumberE164, DateTimeOffset sentAtUtc, CancellationToken cancellationToken = default);
    Task SaveAsync(OtpChallengeRecord challenge, CancellationToken cancellationToken = default);
    Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
}

public interface IVerificationProofStore
{
    ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken);
    Task<VerificationProofRecord?> FindByDigestAsync(string digest, CancellationToken cancellationToken = default);
    Task<VerificationProofRecord?> FindByRegistrationBindingAsync(Guid registrationBindingId, CancellationToken cancellationToken = default);
    Task CreateAsync(VerificationProofRecord proof, CancellationToken cancellationToken = default);
    Task SaveAsync(VerificationProofRecord proof, CancellationToken cancellationToken = default);
    Task<bool> TryConsumeAsync(
        string digest,
        Guid registrationBindingId,
        string phoneNumberE164,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default);
    Task RemoveExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default);
}

public interface IVerificationProofService
{
    Task<string> GenerateProofAsync(
        Guid registrationBindingId,
        string phoneNumberE164,
        CancellationToken cancellationToken);

    Task<VerificationProofValue?> GetCurrentProofAsync(Guid registrationBindingId, CancellationToken cancellationToken);

    Task<bool> ValidateProofAsync(
        string proof,
        Guid registrationBindingId,
        string phoneNumberE164,
        CancellationToken cancellationToken);

    Task<bool> ConsumeProofAsync(
        string proof,
        Guid registrationBindingId,
        string phoneNumberE164,
        CancellationToken cancellationToken);
}

public sealed record VerificationProofValue(string Proof, DateTimeOffset ExpiresAtUtc);

public sealed record DeliveredOtp(
    string PhoneNumberE164,
    string Code,
    DateTimeOffset ExpiresAtUtc,
    string Purpose = "Registration");

public sealed class OtpChallengeRecord
{
    public Guid ChallengeId { get; init; }
    public Guid RegistrationBindingId { get; init; }
    public string PhoneNumberE164 { get; init; } = string.Empty;
    public byte[] OtpDigest { get; init; } = [];
    public string HmacKeyVersion { get; init; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset ExpiresAtUtc { get; init; }
    public DateTimeOffset ResendAvailableAtUtc { get; init; }
    public int FailedAttempts { get; set; }
    public int ResendCount { get; set; }
    public IdentityOtpChallengeState State { get; set; }
}

public sealed class VerificationProofRecord
{
    public byte[] ProofDigest { get; init; } = [];
    public byte[] EncryptedProof { get; init; } = [];
    public string HmacKeyVersion { get; init; } = string.Empty;
    public string EncryptionKeyVersion { get; init; } = string.Empty;
    public Guid RegistrationBindingId { get; init; }
    public string PhoneNumberE164 { get; init; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset ExpiresAtUtc { get; init; }
    public bool IsConsumed { get; set; }
    public DateTimeOffset? ConsumedAtUtc { get; set; }
}

public sealed record IdentityOtpSecurityKeys(
    byte[] HmacKey,
    byte[] EncryptionKey,
    string KeyVersion);
