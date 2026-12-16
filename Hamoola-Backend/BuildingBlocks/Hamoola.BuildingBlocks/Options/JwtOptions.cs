using System.ComponentModel.DataAnnotations;

namespace Hamoola.BuildingBlocks.Options;

/// <summary>
/// Shared JWT issuer, audience, and HMAC signing options bound once in BuildingBlocks.
/// </summary>
public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    [Required(AllowEmptyStrings = false)]
    public string Issuer { get; init; } = string.Empty;

    [Required(AllowEmptyStrings = false)]
    public string Audience { get; init; } = string.Empty;

    [Required(AllowEmptyStrings = false), MinLength(32)]
    public string SigningKey { get; init; } = string.Empty;
}
