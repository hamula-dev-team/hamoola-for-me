using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks.Options;
using Microsoft.Extensions.Options;

namespace Hamoola.BuildingBlocks.Security;

public sealed record IssuedJwtResult(string Token, DateTimeOffset ExpiresAt);

public interface IHamoolaJwtIssuer
{
    IssuedJwtResult IssueToken(IDictionary<string, object?> claims, int lifetimeMinutes);
}

/// <summary>
/// Produces RFC 7519 HS256 JWT tokens using pure .NET cryptography without module-level JwtBearer duplication.
/// </summary>
internal sealed class HamoolaJwtIssuer(
    IOptions<JwtOptions> jwtOptions,
    TimeProvider timeProvider) : IHamoolaJwtIssuer
{
    private static readonly string EncodedHeader =
        Base64Url.EncodeToString(Encoding.UTF8.GetBytes("""{"alg":"HS256","typ":"JWT"}"""));

    public IssuedJwtResult IssueToken(IDictionary<string, object?> claims, int lifetimeMinutes)
    {
        var opts = jwtOptions.Value;
        var now = timeProvider.GetUtcNow();
        var expires = now.AddMinutes(Math.Max(1, lifetimeMinutes));

        var payload = new Dictionary<string, object?>(claims, StringComparer.Ordinal)
        {
            ["iss"] = opts.Issuer,
            ["aud"] = opts.Audience,
            ["nbf"] = now.ToUnixTimeSeconds(),
            ["iat"] = now.ToUnixTimeSeconds(),
            ["exp"] = expires.ToUnixTimeSeconds(),
            [HamoolaAuthConstants.JwtIdClaim] = claims.TryGetValue(HamoolaAuthConstants.JwtIdClaim, out var existingJti) && existingJti is not null
                ? existingJti
                : Guid.CreateVersion7().ToString("D")
        };

        var payloadJson = JsonSerializer.SerializeToUtf8Bytes(payload);
        var encodedPayload = Base64Url.EncodeToString(payloadJson);
        var signingInput = $"{EncodedHeader}.{encodedPayload}";

        var keyBytes = Encoding.UTF8.GetBytes(opts.SigningKey);
        var signatureBytes = HMACSHA256.HashData(keyBytes, Encoding.UTF8.GetBytes(signingInput));
        var encodedSignature = Base64Url.EncodeToString(signatureBytes);

        return new IssuedJwtResult($"{signingInput}.{encodedSignature}", expires);
    }
}
