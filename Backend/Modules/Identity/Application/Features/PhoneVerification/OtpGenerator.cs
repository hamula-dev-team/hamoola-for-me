using System.Security.Cryptography;

namespace Hamoola.Identity.Application;

public sealed class OtpGenerator : IOtpGenerator
{
    public string GenerateOtp() => RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
}
