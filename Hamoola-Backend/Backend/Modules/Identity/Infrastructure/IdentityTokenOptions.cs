using System.Security.Cryptography;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace Hamoola.Identity.Infrastructure;

public sealed class IdentityTokenOptions
{
    public const string SectionName = "IdentityTokens";
    public static readonly TimeSpan AccessTokenLifetime = TimeSpan.FromMinutes(15);
    public static readonly TimeSpan RefreshTokenLifetime = TimeSpan.FromDays(30);
    public static readonly TimeSpan ClockSkew = TimeSpan.FromSeconds(30);

    public TimeSpan RotationGracePeriod { get; init; } = TimeSpan.FromSeconds(30);

    public required string Issuer { get; init; }
    public required string Audience { get; init; }
    public required string CurrentKeyId { get; init; }
    public required byte[] CurrentSigningKey { get; init; }
    public required IReadOnlyDictionary<string, byte[]> ValidationKeys { get; init; }

    public static IdentityTokenOptions Create(IConfiguration configuration, IHostEnvironment environment)
    {
        var issuer = configuration[$"{SectionName}:Issuer"] ?? "Hamoola.Identity";
        var audience = configuration[$"{SectionName}:Audience"] ?? "Hamoola.Api";
        var keyId = configuration[$"{SectionName}:SigningKeyId"];
        var encodedKey = configuration[$"{SectionName}:SigningKey"];

        byte[] key;
        if (string.IsNullOrWhiteSpace(encodedKey))
        {
            if (!environment.IsDevelopment() && !environment.IsEnvironment("Testing"))
            {
                throw new InvalidOperationException("IdentityTokens:SigningKey must be configured outside Development/Testing.");
            }

            key = RandomNumberGenerator.GetBytes(32);
            keyId ??= $"ephemeral-{Guid.NewGuid():N}";
        }
        else
        {
            try
            {
                key = Convert.FromBase64String(encodedKey);
            }
            catch (FormatException exception)
            {
                throw new InvalidOperationException("IdentityTokens:SigningKey must be a Base64-encoded secret.", exception);
            }

            keyId ??= "primary";
        }

        EnsureKeyIsStrong(key, keyId);
        var validationKeys = new Dictionary<string, byte[]>(StringComparer.Ordinal)
        {
            [keyId] = key
        };

        foreach (var keyEntry in configuration.GetSection($"{SectionName}:ValidationKeys").GetChildren())
        {
            if (string.IsNullOrWhiteSpace(keyEntry.Key) || string.IsNullOrWhiteSpace(keyEntry.Value))
            {
                continue;
            }

            byte[] previousKey;
            try
            {
                previousKey = Convert.FromBase64String(keyEntry.Value);
            }
            catch (FormatException exception)
            {
                throw new InvalidOperationException($"Identity token validation key '{keyEntry.Key}' must be Base64 encoded.", exception);
            }

            EnsureKeyIsStrong(previousKey, keyEntry.Key);
            validationKeys[keyEntry.Key] = previousKey;
        }

        var gracePeriodSeconds = int.TryParse(configuration[$"{SectionName}:RotationGracePeriodSeconds"], out var parsedGrace) ? parsedGrace : 30;

        return new IdentityTokenOptions
        {
            Issuer = issuer,
            Audience = audience,
            CurrentKeyId = keyId,
            CurrentSigningKey = key,
            ValidationKeys = validationKeys,
            RotationGracePeriod = TimeSpan.FromSeconds(gracePeriodSeconds)
        };
    }

    private static void EnsureKeyIsStrong(byte[] key, string keyId)
    {
        if (key.Length < 32)
        {
            throw new InvalidOperationException($"Identity token signing key '{keyId}' must contain at least 256 bits.");
        }
    }
}
