using System.Security.Cryptography;
using System.Text;
using Hamoola.UserManagement.Application;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class RegistrationTokenProtector(RegistrationSecurityKeys keys) : IRegistrationTokenProtector
{
    public ProtectedRegistrationToken CreateAccessToken(
        Guid registrationBindingId,
        DateTimeOffset nowUtc,
        TimeSpan lifetime)
    {
        var token = Base64UrlEncode(RandomNumberGenerator.GetBytes(32));
        return new ProtectedRegistrationToken(
            token,
            ComputeTokenHash(registrationBindingId, token),
            Encrypt(token, $"registration-access|{registrationBindingId:N}"),
            keys.KeyVersion,
            nowUtc + lifetime);
    }

    public bool ValidateAccessToken(
        Guid registrationBindingId,
        string token,
        byte[] expectedHash,
        DateTimeOffset expiresAtUtc,
        DateTimeOffset nowUtc)
    {
        if (string.IsNullOrWhiteSpace(token) || token.Length > 128 || expiresAtUtc <= nowUtc || expectedHash.Length != 32)
        {
            return false;
        }

        return CryptographicOperations.FixedTimeEquals(
            expectedHash,
            ComputeTokenHash(registrationBindingId, token));
    }

    public string DecryptAccessToken(Guid registrationBindingId, byte[] encryptedToken) =>
        Decrypt(encryptedToken, $"registration-access|{registrationBindingId:N}");

    public string ComputeRequestFingerprint(string canonicalRequest) =>
        Convert.ToHexString(HMACSHA256.HashData(keys.HmacKey, Encoding.UTF8.GetBytes(canonicalRequest)));

    public byte[] EncryptSensitiveValue(string value, string purpose) =>
        Encrypt(value, purpose);

    public string DecryptSensitiveValue(byte[] ciphertext, string purpose) =>
        Decrypt(ciphertext, purpose);

    private byte[] ComputeTokenHash(Guid registrationBindingId, string token) =>
        HMACSHA256.HashData(
            keys.HmacKey,
            Encoding.UTF8.GetBytes($"registration-access|{registrationBindingId:N}|{token}"));

    private byte[] Encrypt(string value, string purpose)
    {
        var nonce = RandomNumberGenerator.GetBytes(12);
        var plaintext = Encoding.UTF8.GetBytes(value);
        var ciphertext = new byte[plaintext.Length];
        var tag = new byte[16];
        using var aes = new AesGcm(keys.EncryptionKey, tag.Length);
        aes.Encrypt(nonce, plaintext, ciphertext, tag, Encoding.UTF8.GetBytes(purpose));
        return [.. nonce, .. tag, .. ciphertext];
    }

    private string Decrypt(byte[] payload, string purpose)
    {
        if (payload.Length < 28)
        {
            throw new CryptographicException("The protected registration value is invalid.");
        }

        var nonce = payload.AsSpan(0, 12);
        var tag = payload.AsSpan(12, 16);
        var ciphertext = payload.AsSpan(28);
        var plaintext = new byte[ciphertext.Length];
        using var aes = new AesGcm(keys.EncryptionKey, tag.Length);
        aes.Decrypt(nonce, ciphertext, tag, plaintext, Encoding.UTF8.GetBytes(purpose));
        return Encoding.UTF8.GetString(plaintext);
    }

    private static string Base64UrlEncode(byte[] value) =>
        Convert.ToBase64String(value).TrimEnd('=').Replace('+', '-').Replace('/', '_');
}
