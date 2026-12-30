using System.ComponentModel.DataAnnotations;

namespace Hamoola.BuildingBlocks.Options;

/// <summary>
/// Configurable rate-limiting thresholds for authentication endpoints and per-staff SSE streams.
/// </summary>
public sealed class RateLimitingOptions
{
    public const string SectionName = "RateLimiting";

    [Range(1, 100000)]
    public int AuthStrictPermitLimit { get; set; } = 20;

    [Range(1, 3600)]
    public int AuthStrictWindowSeconds { get; set; } = 60;

    [Range(1, 100000)]
    public int AuthRefreshPermitLimit { get; set; } = 30;

    [Range(1, 3600)]
    public int AuthRefreshWindowSeconds { get; set; } = 60;

    [Range(1, 1000)]
    public int SseMaxConcurrentPerStaff { get; set; } = 5;
}
