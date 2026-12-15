using System.ComponentModel.DataAnnotations;

namespace Hamoola.Modules.Identity.Infrastructure.Options;

internal sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    [Required(AllowEmptyStrings = false)]
    public string Issuer { get; init; } = string.Empty;

    [Required(AllowEmptyStrings = false)]
    public string Audience { get; init; } = string.Empty;

    [Required(AllowEmptyStrings = false), MinLength(32)]
    public string SigningKey { get; init; } = string.Empty;
}

internal sealed class OtpSecurityOptions
{
    public const string SectionName = "Otp";

    [Required(AllowEmptyStrings = false), MinLength(32)]
    public string HashSecret { get; init; } = string.Empty;
}

internal sealed class SmsGatewayOptions
{
    public const string SectionName = "SmsGateway";

    public string? BaseUrl { get; init; }
    public string? Username { get; init; }
    public string? Password { get; init; }

    [Range(2, 60)]
    public int TimeoutSeconds { get; init; } = 10;
}
