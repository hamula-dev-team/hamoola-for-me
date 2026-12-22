using System.Security.Cryptography;
using System.Text;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Infrastructure.Options;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Generates CSPRNG numeric OTP codes and verifies them via HMAC-SHA256 in constant time.
/// </summary>
internal sealed class HmacOtpCodeService(IOptions<OtpSecurityOptions> options) : IOtpCodeGenerator
{
    public string GenerateNumericCode(int length)
    {
        var maxExclusive = 1;
        for (var i = 0; i < length; i++)
        {
            maxExclusive *= 10;
        }

        var value = RandomNumberGenerator.GetInt32(0, maxExclusive);
        return value.ToString($"D{length}", System.Globalization.CultureInfo.InvariantCulture);
    }

    public string ComputeHash(Guid otpId, string code)
    {
        var keyBytes = Encoding.UTF8.GetBytes(options.Value.HashSecret);
        var payload = Encoding.UTF8.GetBytes($"{otpId:N}:{code.Trim()}");
        var hash = HMACSHA256.HashData(keyBytes, payload);
        return Convert.ToHexStringLower(hash);
    }

    public bool VerifyHash(Guid otpId, string providedCode, string expectedHash)
    {
        var computedHex = ComputeHash(otpId, providedCode);
        var left = Encoding.ASCII.GetBytes(computedHex);
        var right = Encoding.ASCII.GetBytes(expectedHash.Trim().ToLowerInvariant());

        return left.Length == right.Length && CryptographicOperations.FixedTimeEquals(left, right);
    }
}
