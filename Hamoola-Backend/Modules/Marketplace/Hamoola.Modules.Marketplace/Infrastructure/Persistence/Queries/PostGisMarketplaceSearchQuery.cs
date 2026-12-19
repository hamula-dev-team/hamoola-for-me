using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Queries;

/// <summary>
/// Executes paginated PostGIS queries across active <c>load_publishing_cycles</c> and frozen
/// <c>load_publishing_snapshots</c>, supporting L1->L2 region expansion, city, logistics hub, and ST_DWithin radius.
/// </summary>
internal sealed class PostGisMarketplaceSearchQuery(MarketplaceDbContext db) : IMarketplaceSearchQuery
{
    public async Task<(IReadOnlyList<MarketplaceLoadSummaryDto> Items, PaginationMeta Meta)> SearchPublishedLoadsAsync(
        MarketplaceSearchFilters filters,
        IReadOnlyList<Guid>? expandedOriginRegionIds,
        IReadOnlyList<Guid>? expandedDestRegionIds,
        MarketplaceSearchVisibilityContext visibility,
        CancellationToken ct)
    {
        var (page, pageSize) = PaginationMeta.Normalize(filters.Page, filters.PageSize);
        var nowUtc = visibility.NowUtc;

        var query =
            from cycle in db.LoadPublishingCycles.AsNoTracking()
            join snap in db.LoadPublishingSnapshots.AsNoTracking()
                on cycle.PublishingCycleId equals snap.PublishingCycleId
            where cycle.CycleStatus == "Published"
               && (cycle.BiddingDeadlineUtc == null || cycle.BiddingDeadlineUtc > nowUtc)
            select new { cycle, snap };

        if (visibility.AllowedAudiences is { Count: > 0 } allowedAudiences)
        {
            query = query.Where(x => allowedAudiences.Contains(x.cycle.Audience));
        }

        if (!visibility.IncludeAllDistributionPhases)
        {
            query = query.Where(x =>
                x.cycle.CurrentDistributionPhase == "OpenMarketplace"
                || (x.cycle.DistributionScope == "NetworkThenMarketplace"
                    && x.cycle.NetworkPhaseDeadlineUtc != null
                    && x.cycle.NetworkPhaseDeadlineUtc <= nowUtc));
        }

        if (expandedOriginRegionIds is { Count: > 0 })
        {
            query = query.Where(x => expandedOriginRegionIds.Contains(x.snap.OriginRegionId));
        }

        if (filters.OriginCityId.HasValue)
        {
            var cityId = filters.OriginCityId.Value;
            query = query.Where(x => x.snap.OriginCityId == cityId);
        }

        if (filters.OriginHubId.HasValue)
        {
            var hubId = filters.OriginHubId.Value;
            query = query.Where(x => x.snap.OriginLogisticsHubId == hubId);
        }

        if (expandedDestRegionIds is { Count: > 0 })
        {
            query = query.Where(x => expandedDestRegionIds.Contains(x.snap.DestinationRegionId));
        }

        if (filters.DestinationCityId.HasValue)
        {
            var destCityId = filters.DestinationCityId.Value;
            query = query.Where(x => x.snap.DestinationCityId == destCityId);
        }

        if (filters.DestinationHubId.HasValue)
        {
            var destHubId = filters.DestinationHubId.Value;
            query = query.Where(x => x.snap.DestinationLogisticsHubId == destHubId);
        }

        if (!string.IsNullOrWhiteSpace(filters.Currency))
        {
            var cur = filters.Currency.Trim().ToUpperInvariant();
            query = query.Where(x => x.snap.LoadCurrency == cur);
        }

        if (filters.TruckTypeId.HasValue)
        {
            var truckId = filters.TruckTypeId.Value;
            query = query.Where(x => x.snap.TruckTypeId == truckId);
        }

        if (!string.IsNullOrWhiteSpace(filters.PricingMode))
        {
            var mode = filters.PricingMode.Trim();
            query = query.Where(x => x.cycle.PricingMode == mode);
        }

        if (filters.NearLatitude.HasValue && filters.NearLongitude.HasValue)
        {
            var radiusMeters = (double)(filters.RadiusKm ?? 50m) * 1000.0;
            var searchPoint = new Point((double)filters.NearLongitude.Value, (double)filters.NearLatitude.Value) { SRID = 4326 };
            query = query.Where(x => x.snap.OriginSearchPoint.IsWithinDistance(searchPoint, radiusMeters));
        }

        var totalCount = await query.CountAsync(ct);

        var rows = await query
            .OrderByDescending(x => x.cycle.PublishedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new
            {
                x.cycle.PublishingCycleId,
                x.snap.LoadId,
                x.snap.PublicLoadNumber,
                x.cycle.PricingMode,
                x.cycle.Audience,
                x.snap.LoadCurrency,
                x.snap.FreightPriceAmount,
                x.snap.EstimatedTotalWeightKg,
                x.snap.EstimatedDistanceKm,
                x.snap.OriginRegionId,
                x.snap.OriginCityId,
                x.snap.OriginLogisticsHubId,
                x.snap.DestinationRegionId,
                x.snap.DestinationCityId,
                x.snap.DestinationLogisticsHubId,
                x.snap.StopCount,
                x.snap.PickupWindowStartUtc,
                x.snap.PickupWindowEndUtc,
                x.cycle.PublishedAtUtc,
                x.snap.SnapshotPayload,
            })
            .ToListAsync(ct);

        var items = rows.Select(r =>
        {
            var (originAr, originEn, destAr, destEn) = ParseDisplayNames(r.SnapshotPayload);
            return new MarketplaceLoadSummaryDto(
                r.PublishingCycleId,
                r.LoadId,
                r.PublicLoadNumber,
                r.PricingMode,
                r.Audience,
                r.LoadCurrency,
                r.FreightPriceAmount,
                r.EstimatedTotalWeightKg,
                r.EstimatedDistanceKm,
                r.OriginRegionId,
                r.OriginCityId,
                r.OriginLogisticsHubId,
                originAr,
                originEn,
                r.DestinationRegionId,
                r.DestinationCityId,
                r.DestinationLogisticsHubId,
                destAr,
                destEn,
                r.StopCount,
                r.PickupWindowStartUtc,
                r.PickupWindowEndUtc,
                r.PublishedAtUtc,
                r.SnapshotPayload);
        }).ToList();

        var hasNextPage = page * pageSize < totalCount;
        return (items, new PaginationMeta(page, pageSize, totalCount, hasNextPage));
    }

    private static (string OriginAr, string OriginEn, string DestAr, string DestEn) ParseDisplayNames(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            var originAr = root.TryGetProperty("origin", out var o) && o.TryGetProperty("publicDisplayNameAr", out var oa) ? oa.GetString() ?? string.Empty : string.Empty;
            var originEn = root.TryGetProperty("origin", out o) && o.TryGetProperty("publicDisplayNameEn", out var oe) ? oe.GetString() ?? string.Empty : string.Empty;
            var destAr = root.TryGetProperty("destination", out var d) && d.TryGetProperty("publicDisplayNameAr", out var da) ? da.GetString() ?? string.Empty : string.Empty;
            var destEn = root.TryGetProperty("destination", out d) && d.TryGetProperty("publicDisplayNameEn", out var de) ? de.GetString() ?? string.Empty : string.Empty;
            return (originAr, originEn, destAr, destEn);
        }
        catch
        {
            return (string.Empty, string.Empty, string.Empty, string.Empty);
        }
    }
}
