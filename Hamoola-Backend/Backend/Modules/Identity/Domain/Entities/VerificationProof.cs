namespace Hamoola.Identity.Domain.Entities;

public class VerificationProof
{
    public Guid Id { get; set; }

    public Guid RegistrationBindingId { get; set; }

    public string PhoneNumberE164 { get; set; } = string.Empty;

    public byte[]? EncryptedProof { get; set; }

    public string ProofDigest { get; set; } = string.Empty;

    public string KeyVersion { get; set; } = string.Empty;

    public string EncryptionKeyVersion { get; set; } = string.Empty;

    public bool IsConsumed { get; set; }

    public DateTimeOffset ExpiresAtUtc { get; set; }

    public DateTimeOffset? ConsumedAtUtc { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; }
}

