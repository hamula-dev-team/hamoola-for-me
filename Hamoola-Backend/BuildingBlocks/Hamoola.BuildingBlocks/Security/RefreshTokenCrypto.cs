using System.Security.Cryptography;
using System.Text;

namespace Hamoola.BuildingBlocks.Security;

/// <summary>
/// Cryptographic helpers and platform normalization for opaque refresh tokens.
/// </summary>
public static class RefreshTokenCrypto
{
    public const string ClientPlatformHeader = "X-Client-Platform";
    public const string DeviceIdHeader = "X-Device-Id";
    public const string DeviceNameHeader = "X-Device-Name";
    public const string DeviceModelHeader = "X-Device-Model";
    public const string DeviceOsHeader = "X-Device-Os";
    public const string StaffCookieName = "hamoola_staff_rt";
    public const string IdentityCookieName = "hamoola_identity_rt";

    /// <summary>Generates a 512-bit URL-safe random opaque refresh token.</summary>
    public static string GenerateOpaqueToken()
    {
        Span<byte> bytes = stackalloc byte[64];
        RandomNumberGenerator.Fill(bytes);
        return Convert.ToBase64String(bytes)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }

    /// <summary>Computes the deterministic lowercase SHA-256 hex digest persisted in the database.</summary>
    public static string HashToken(string rawToken)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(rawToken);
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken.Trim()));
        return Convert.ToHexStringLower(hash);
    }

    /// <summary>Normalizes the client platform identifier into a canonical DB-safe value.</summary>
    public static string NormalizeClientPlatform(string? rawPlatform)
    {
        if (string.IsNullOrWhiteSpace(rawPlatform))
        {
            return "WEB";
        }

        return rawPlatform.Trim().ToUpperInvariant() switch
        {
            "WEB" => "WEB",
            "MOBILE" or "FLUTTER" => "MOBILE",
            "MOBILE_ANDROID" or "ANDROID" => "MOBILE_ANDROID",
            "MOBILE_IOS" or "IOS" => "MOBILE_IOS",
            _ => "WEB"
        };
    }

    /// <summary>Returns true when the request targets a non-cookie mobile client transport.</summary>
    public static bool IsMobileClient(string? normalizedPlatform) =>
        normalizedPlatform is "MOBILE" or "MOBILE_ANDROID" or "MOBILE_IOS";

    /// <summary>Sanitizes optional device identifier strings to fit persistence bounds.</summary>
    public static string? NormalizeDeviceId(string? rawDeviceId)
    {
        if (string.IsNullOrWhiteSpace(rawDeviceId))
        {
            return null;
        }

        var trimmed = rawDeviceId.Trim();
        return trimmed.Length <= 128 ? trimmed : trimmed[..128];
    }
}
