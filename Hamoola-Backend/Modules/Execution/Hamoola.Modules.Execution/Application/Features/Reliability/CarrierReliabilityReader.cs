using Hamoola.BuildingBlocks.Execution;
using Hamoola.Modules.Execution.Application.Abstractions;
using Hamoola.Modules.Execution.Domain.Ratings;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Execution.Application.Features.Reliability;

/// <summary>
/// Batched implementation of <see cref="ICarrierReliabilityReader"/> computing neutral
/// operational reliability tiers and verified rating summaries for Marketplace bid projections (DEC-PROD-012).
/// </summary>
internal sealed class CarrierReliabilityReader(IExecutionDbContext db) : ICarrierReliabilityReader
{
    public const int MinimumTripsRequired = 5;

    public async Task<IReadOnlyDictionary<Guid, CarrierReliabilityBadgeDto>> GetReliabilitySummariesAsync(
        IReadOnlyCollection<Guid> providerAccountIds,
        CancellationToken ct = default)
    {
        var distinctIds = providerAccountIds
            .Where(id => id != Guid.Empty)
            .Distinct()
            .ToArray();

        if (distinctIds.Length == 0)
        {
            return new Dictionary<Guid, CarrierReliabilityBadgeDto>();
        }

        var assignments = await db.LoadAssignments
            .AsNoTracking()
            .Where(a => distinctIds.Contains(a.ProviderAccountId)
                     && (a.ExecutionStatus == "Completed"
                         || a.ExecutionStatus == "CancelledByReversal"
                         || a.ExecutionStatus == "TerminatedByAdmin")
                     && a.FaultAttribution != "ForceMajeure")
            .Select(a => new { a.AssignmentId, a.ProviderAccountId, a.ExecutionStatus })
            .ToListAsync(ct);

        var completedIds = assignments
            .Where(a => a.ExecutionStatus == "Completed")
            .Select(a => a.AssignmentId)
            .ToArray();

        var cleanProofAssignmentIds = completedIds.Length == 0
            ? new HashSet<Guid>()
            : (await db.DeliveryProofs
                .AsNoTracking()
                .Where(p => completedIds.Contains(p.AssignmentId)
                         && (p.ProofStatus == "VerifiedByOtp"
                             || p.ProofStatus == "ConfirmedByShipper"
                             || p.ProofStatus == "AutoConfirmed"))
                .Select(p => p.AssignmentId)
                .ToListAsync(ct)).ToHashSet();

        var ratings = await db.TripRatings
            .AsNoTracking()
            .Where(r => distinctIds.Contains(r.RatedProviderAccountId)
                     && r.ModerationStatus == "Published")
            .Select(r => new { r.RatedProviderAccountId, r.OverallStars })
            .ToListAsync(ct);

        var assignmentsByProvider = assignments.ToLookup(a => a.ProviderAccountId);
        var ratingsByProvider = ratings.ToLookup(r => r.RatedProviderAccountId);

        var result = new Dictionary<Guid, CarrierReliabilityBadgeDto>(distinctIds.Length);
        foreach (var providerId in distinctIds)
        {
            var providerTrips = assignmentsByProvider[providerId].ToList();
            var resolvedCount = providerTrips.Count;
            var completedTrips = providerTrips.Where(t => t.ExecutionStatus == "Completed").ToList();
            var completedCount = completedTrips.Count;
            var cleanEpodCount = completedTrips.Count(t => cleanProofAssignmentIds.Contains(t.AssignmentId));

            var isSampleSufficient = resolvedCount >= MinimumTripsRequired;
            decimal? completionRate = isSampleSufficient && resolvedCount > 0
                ? decimal.Round((decimal)completedCount / resolvedCount * 100m, 1, MidpointRounding.AwayFromZero)
                : null;
            decimal? cleanEpodRate = isSampleSufficient && completedCount > 0
                ? decimal.Round((decimal)cleanEpodCount / completedCount * 100m, 1, MidpointRounding.AwayFromZero)
                : null;

            var tier = ResolveTier(isSampleSufficient, completionRate, cleanEpodRate);

            var providerRatings = ratingsByProvider[providerId].ToList();
            var publishedRatingsCount = providerRatings.Count;
            var isRatingSufficient = publishedRatingsCount >= TripRating.MinimumRatingsForAverage;
            decimal? avgRating = isRatingSufficient && publishedRatingsCount > 0
                ? decimal.Round((decimal)providerRatings.Average(r => r.OverallStars), 2, MidpointRounding.AwayFromZero)
                : null;

            result[providerId] = new CarrierReliabilityBadgeDto(
                ProviderAccountId: providerId,
                IsSampleSufficient: isSampleSufficient,
                MinimumTripsRequired: MinimumTripsRequired,
                ResolvedTripsCount: resolvedCount,
                CompletionRatePercent: completionRate,
                CleanEpodRatePercent: cleanEpodRate,
                ReliabilityTier: tier,
                PublishedRatingsCount: publishedRatingsCount,
                MinimumRatingsRequired: TripRating.MinimumRatingsForAverage,
                IsRatingSampleSufficient: isRatingSufficient,
                AverageRating: avgRating);
        }

        return result;
    }

    public static string ResolveTier(
        bool isSampleSufficient,
        decimal? completionRate,
        decimal? cleanEpodRate)
    {
        if (!isSampleSufficient || !completionRate.HasValue)
        {
            return "NewVerified";
        }

        if (completionRate.Value >= 92m && (cleanEpodRate ?? 0m) >= 90m)
        {
            return "HighReliability";
        }

        if (completionRate.Value >= 75m)
        {
            return "SteadyPerformance";
        }

        return "UnderMonitoring";
    }
}
