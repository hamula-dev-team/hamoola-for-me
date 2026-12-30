namespace Hamoola.BuildingBlocks.Execution;

/// <summary>
/// Neutral, privacy-safe carrier reliability &amp; verified rating summary surfaced to Shippers
/// on Marketplace bid comparison cards and to Carriers on their Dashboard (DEC-PROD-012).
/// Strictly omits raw internal claim/cancellation counts.
/// </summary>
public sealed record CarrierReliabilityBadgeDto(
    Guid ProviderAccountId,
    bool IsSampleSufficient,
    int MinimumTripsRequired,
    int ResolvedTripsCount,
    decimal? CompletionRatePercent,
    decimal? CleanEpodRatePercent,
    string ReliabilityTier,
    int PublishedRatingsCount,
    int MinimumRatingsRequired,
    bool IsRatingSampleSufficient,
    decimal? AverageRating);

/// <summary>
/// Narrow cross-module contract allowing <c>Marketplace</c> to enrich owner bid projections
/// with batched carrier reliability badges from <c>Execution</c> without N+1 queries or coupling.
/// </summary>
public interface ICarrierReliabilityReader
{
    Task<IReadOnlyDictionary<Guid, CarrierReliabilityBadgeDto>> GetReliabilitySummariesAsync(
        IReadOnlyCollection<Guid> providerAccountIds,
        CancellationToken ct = default);
}

/// <summary>Safe default implementation registered via <c>TryAddScoped</c> when Execution module is absent.</summary>
public sealed class NullCarrierReliabilityReader : ICarrierReliabilityReader
{
    public Task<IReadOnlyDictionary<Guid, CarrierReliabilityBadgeDto>> GetReliabilitySummariesAsync(
        IReadOnlyCollection<Guid> providerAccountIds,
        CancellationToken ct = default) =>
        Task.FromResult<IReadOnlyDictionary<Guid, CarrierReliabilityBadgeDto>>(
            new Dictionary<Guid, CarrierReliabilityBadgeDto>());
}
