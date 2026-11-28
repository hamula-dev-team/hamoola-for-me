using System.Security.Cryptography;
using System.Text;

namespace Hamoola.Identity.Application;

public sealed class VerificationProofService(
    IVerificationProofStore proofStore,
    TimeProvider timeProvider,
    IdentityOtpSecurityKeys securityKeys) : IVerificationProofService
{
    public async Task<string> GenerateProofAsync(
        Guid registrationBindingId,
        string phoneNumberE164,
        CancellationToken cancellationToken)
    {
        await using var lease = await proofStore.AcquireLockAsync(cancellationToken);
        var existing = await proofStore.FindByRegistrationBindingAsync(registrationBindingId, cancellationToken);
        if (existing is not null && existing.ConsumedAtUtc is null && existing.ExpiresAtUtc > timeProvider.GetUtcNow())
        {
            return DecryptProof(existing);
        }

        var now = timeProvider.GetUtcNow();
        var expiresAt = now + IdentityOtpPolicy.VerificationProofLifetime;
        var proof = Base64UrlEncode(RandomNumberGenerator.GetBytes(32));
        var digest = ComputeDigest(proof);
        var context = AdditionalAuthenticatedData(registrationBindingId, phoneNumberE164, expiresAt);
        var encrypted = EncryptProof(proof, context);
        var record = new VerificationProofRecord
        {
            ProofDigest = digest,
            EncryptedProof = encrypted,
            HmacKeyVersion = securityKeys.KeyVersion,
            EncryptionKeyVersion = securityKeys.KeyVersion,
            RegistrationBindingId = registrationBindingId,
            PhoneNumberE164 = phoneNumberE164,
            CreatedAtUtc = now,
            ExpiresAtUtc = expiresAt
        };

        if (existing is null)
        {
            await proofStore.CreateAsync(record, cancellationToken);
        }
        else
        {
            await proofStore.SaveAsync(record, cancellationToken);
        }

        return proof;
    }

    public async Task<VerificationProofValue?> GetCurrentProofAsync(
        Guid registrationBindingId,
        CancellationToken cancellationToken)
    {
        await using var lease = await proofStore.AcquireLockAsync(cancellationToken);
        var record = await proofStore.FindByRegistrationBindingAsync(registrationBindingId, cancellationToken);
        if (record is null || record.ConsumedAtUtc is not null || record.ExpiresAtUtc <= timeProvider.GetUtcNow())
        {
            return null;
        }

        return new VerificationProofValue(DecryptProof(record), record.ExpiresAtUtc);
    }

    public async Task<bool> ValidateProofAsync(
        string proof,
        Guid registrationBindingId,
        string phoneNumberE164,
        CancellationToken cancellationToken)
    {
        await using var lease = await proofStore.AcquireLockAsync(cancellationToken);
        var record = await proofStore.FindByDigestAsync(Convert.ToHexString(ComputeDigest(proof)), cancellationToken);
        return IsValid(record, proof, registrationBindingId, phoneNumberE164, timeProvider.GetUtcNow());
    }

    public async Task<bool> ConsumeProofAsync(
        string proof,
        Guid registrationBindingId,
        string phoneNumberE164,
        CancellationToken cancellationToken)
    {
        await using var lease = await proofStore.AcquireLockAsync(cancellationToken);
        var record = await proofStore.FindByDigestAsync(Convert.ToHexString(ComputeDigest(proof)), cancellationToken);
        if (!IsValid(record, proof, registrationBindingId, phoneNumberE164, timeProvider.GetUtcNow()))
        {
            return false;
        }

        record!.ConsumedAtUtc = timeProvider.GetUtcNow();
        await proofStore.SaveAsync(record, cancellationToken);
        return true;
    }

    public async Task CleanupExpiredProofsAsync(CancellationToken cancellationToken)
    {
        await using var lease = await proofStore.AcquireLockAsync(cancellationToken);
        await proofStore.RemoveExpiredAsync(timeProvider.GetUtcNow(), cancellationToken);
    }

    private bool IsValid(
        VerificationProofRecord? record,
        string proof,
        Guid registrationBindingId,
        string phoneNumberE164,
        DateTimeOffset now)
    {
        if (record is null || record.ConsumedAtUtc is not null || record.ExpiresAtUtc <= now ||
            record.RegistrationBindingId != registrationBindingId ||
            !string.Equals(record.PhoneNumberE164, phoneNumberE164, StringComparison.Ordinal))
        {
            return false;
        }

        return CryptographicOperations.FixedTimeEquals(record.ProofDigest, ComputeDigest(proof));
    }

    private byte[] ComputeDigest(string proof) =>
        HMACSHA256.HashData(securityKeys.HmacKey, Encoding.UTF8.GetBytes($"registration-proof|{proof}"));

    private byte[] EncryptProof(string proof, byte[] associatedData)
    {
        var nonce = RandomNumberGenerator.GetBytes(12);
        var plaintext = Encoding.UTF8.GetBytes(proof);
        var ciphertext = new byte[plaintext.Length];
        var tag = new byte[16];
        using var aes = new AesGcm(securityKeys.EncryptionKey, tag.Length);
        aes.Encrypt(nonce, plaintext, ciphertext, tag, associatedData);
        return [.. nonce, .. tag, .. ciphertext];
    }

    private string DecryptProof(VerificationProofRecord record)
    {
        var payload = record.EncryptedProof;
        var nonce = payload.AsSpan(0, 12);
        var tag = payload.AsSpan(12, 16);
        var ciphertext = payload.AsSpan(28);
        var plaintext = new byte[ciphertext.Length];
        using var aes = new AesGcm(securityKeys.EncryptionKey, tag.Length);
        aes.Decrypt(nonce, ciphertext, tag, plaintext,
            AdditionalAuthenticatedData(record.RegistrationBindingId, record.PhoneNumberE164, record.ExpiresAtUtc));
        return Encoding.UTF8.GetString(plaintext);
    }

    private static byte[] AdditionalAuthenticatedData(
        Guid registrationBindingId,
        string phoneNumberE164,
        DateTimeOffset expiresAtUtc) =>
        Encoding.UTF8.GetBytes($"{registrationBindingId:N}|{phoneNumberE164}|{expiresAtUtc.UtcTicks}");

    private static string Base64UrlEncode(byte[] value) =>
        Convert.ToBase64String(value).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}
