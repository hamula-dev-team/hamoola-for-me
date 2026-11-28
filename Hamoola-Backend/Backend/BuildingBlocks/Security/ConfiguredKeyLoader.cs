using System.Security.Cryptography;

namespace Hamoola.BuildingBlocks.Security;

public static class ConfiguredKeyLoader
{
    public static byte[] ResolveRequiredKey(
        string? base64Value,
        string configurationPath,
        int expectedLengthBytes = 32)
    {
        if (string.IsNullOrWhiteSpace(base64Value))
        {
            throw new InvalidOperationException(
                $"Missing required cryptographic key '{configurationPath}'. " +
                $"Configure it via 'dotnet user-secrets' in Development or environment variables. " +
                $"Silent random fallback is disabled.");
        }

        byte[] decoded;
        try
        {
            decoded = Convert.FromBase64String(base64Value.Trim());
        }
        catch (FormatException ex)
        {
            throw new InvalidOperationException(
                $"Configured cryptographic key '{configurationPath}' is not valid Base64.", ex);
        }

        if (decoded.Length != expectedLengthBytes)
        {
            throw new InvalidOperationException(
                $"Configured cryptographic key '{configurationPath}' must be {expectedLengthBytes} bytes.");
        }

        return decoded;
    }

    public static byte[] ResolveConfiguredOrRandomKey(string? base64Value, int expectedLengthBytes = 32)
    {
        if (!string.IsNullOrWhiteSpace(base64Value))
        {
            var decoded = Convert.FromBase64String(base64Value.Trim());
            if (decoded.Length != expectedLengthBytes)
            {
                throw new InvalidOperationException(
                    $"Configured cryptographic key must be {expectedLengthBytes} bytes.");
            }

            return decoded;
        }

        return RandomNumberGenerator.GetBytes(expectedLengthBytes);
    }
}

