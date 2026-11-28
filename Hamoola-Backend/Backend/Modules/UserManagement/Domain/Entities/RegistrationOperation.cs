namespace Hamoola.UserManagement.Domain.Entities;

public sealed class RegistrationOperation
{
    public Guid IdempotencyKey { get; init; } = Guid.NewGuid();
    public string RequestFingerprint { get; init; } = string.Empty;
    public string FingerprintKeyVersion { get; init; } = string.Empty;
    public Guid RegistrationBindingId { get; set; }
    public RegistrationProcess Process { get; set; } = null!;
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

