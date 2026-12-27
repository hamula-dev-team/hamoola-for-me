using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Queries;

/// <summary>
/// Executes paginated PostGIS queries across active <c>load_publishing_cycles</c> and frozen
/// <c>load_publishing_snapshots</c>, supporting region expansion, city, district, logistics hub, and ST_DWithin radius.
/// </summary>
internal sealed class PostGisMarketplaceSearchQuery(MarketplaceDbContext db, ICatalogDisplayReader catalog) : IMarketplaceSearchQuery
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
            var memberNetworkOwnerIds = visibility.MemberNetworkOwnerAccountIds;
            if (memberNetworkOwnerIds is { Count: > 0 })
            {
                query = query.Where(x =>
                    x.cycle.CurrentDistributionPhase == "OpenMarketplace"
                    || (x.cycle.DistributionScope == "NetworkThenMarketplace"
                        && x.cycle.NetworkPhaseDeadlineUtc != null
                        && x.cycle.NetworkPhaseDeadlineUtc <= nowUtc)
                    || (x.cycle.CurrentDistributionPhase == "PrivateNetwork"
                        && x.cycle.NetworkOwnerAccountId != null
                        && memberNetworkOwnerIds.Contains(x.cycle.NetworkOwnerAccountId.Value)));
            }
            else
            {
                query = query.Where(x =>
                    x.cycle.CurrentDistributionPhase == "OpenMarketplace"
                    || (x.cycle.DistributionScope == "NetworkThenMarketplace"
                        && x.cycle.NetworkPhaseDeadlineUtc != null
                        && x.cycle.NetworkPhaseDeadlineUtc <= nowUtc));
            }
        }

        if (expandedOriginRegionIds is { Count: > 0 })
        {
            query = query.Where(x => x.snap.OriginRegionId.HasValue && expandedOriginRegionIds.Contains(x.snap.OriginRegionId.Value));
        }

        if (filters.OriginCityId.HasValue)
        {
            var cityId = filters.OriginCityId.Value;
            query = query.Where(x => x.snap.OriginCityId == cityId);
        }

        if (filters.OriginDistrictId.HasValue)
        {
            var districtId = filters.OriginDistrictId.Value;
            query = query.Where(x => x.snap.OriginDistrictId == districtId);
        }

        if (filters.OriginHubId.HasValue)
        {
            var hubId = filters.OriginHubId.Value;
            query = query.Where(x => x.snap.OriginLogisticsHubId == hubId);
        }

        if (expandedDestRegionIds is { Count: > 0 })
        {
            query = query.Where(x => x.snap.DestinationRegionId.HasValue && expandedDestRegionIds.Contains(x.snap.DestinationRegionId.Value));
        }

        if (filters.DestinationCityId.HasValue)
        {
            var destCityId = filters.DestinationCityId.Value;
            query = query.Where(x => x.snap.DestinationCityId == destCityId);
        }

        if (filters.DestinationDistrictId.HasValue)
        {
            var destDistrictId = filters.DestinationDistrictId.Value;
            query = query.Where(x => x.snap.DestinationDistrictId == destDistrictId);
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

        if (filters.BodyTypeId.HasValue)
        {
            var bodyId = filters.BodyTypeId.Value;
            query = query.Where(x => x.snap.BodyTypeId == bodyId);
        }

        if (filters.TrailerTypeId.HasValue)
        {
            var trailerId = filters.TrailerTypeId.Value;
            query = query.Where(x => x.snap.TrailerTypeId == trailerId);
        }

        if (!string.IsNullOrWhiteSpace(filters.PricingMode))
        {
            var mode = filters.PricingMode.Trim();
            query = query.Where(x => x.cycle.PricingMode == mode);
        }

        if (filters.PickupDate is DateOnly pickupDate)
        {
            var localDayStart = DateTime.SpecifyKind(pickupDate.ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            var localDayEnd = DateTime.SpecifyKind(pickupDate.AddDays(1).ToDateTime(TimeOnly.MinValue), DateTimeKind.Utc);
            var pickupCyclesOnLocalDay = db.Database.SqlQuery<Guid>($"""
                SELECT cycle.publishing_cycle_id AS "Value"
                FROM marketplace.load_publishing_cycles AS cycle
                INNER JOIN marketplace.load_publishing_snapshots AS snap
                    ON cycle.publishing_cycle_id = snap.publishing_cycle_id
                LEFT JOIN administration.logistics_hubs AS hub
                    ON hub.hub_id = snap.origin_logistics_hub_id
                LEFT JOIN administration.cities AS city
                    ON city.city_id = COALESCE(snap.origin_city_id, hub.city_id)
                WHERE (
                    COALESCE(hub.time_zone_id, city.time_zone_id) IS NOT NULL
                    AND (snap.pickup_window_start_utc AT TIME ZONE COALESCE(hub.time_zone_id, city.time_zone_id)) < ({localDayEnd} AT TIME ZONE 'UTC')
                    AND (snap.pickup_window_end_utc AT TIME ZONE COALESCE(hub.time_zone_id, city.time_zone_id)) > ({localDayStart} AT TIME ZONE 'UTC')
                )
                OR (
                    snap.origin_region_id IS NULL
                    AND snap.origin_city_id IS NULL
                    AND snap.origin_logistics_hub_id IS NULL
                    AND (snap.pickup_window_start_utc AT TIME ZONE 'UTC') < ({localDayEnd} AT TIME ZONE 'UTC')
                    AND (snap.pickup_window_end_utc AT TIME ZONE 'UTC') > ({localDayStart} AT TIME ZONE 'UTC')
                )
                """);
            query = query.Where(x => pickupCyclesOnLocalDay.Contains(x.cycle.PublishingCycleId));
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
                x.cycle.CycleVersion,
                x.snap.LoadId,
                x.snap.PublicLoadNumber,
                x.cycle.PricingMode,
                x.cycle.Audience,
                x.snap.LoadCurrency,
                x.snap.FreightPriceAmount,
                x.snap.EstimatedTotalWeightKg,
                x.snap.EstimatedTotalVolumeCbm,
                x.snap.EstimatedDistanceKm,
                x.snap.EstimatedDurationMinutes,
                x.snap.PrimaryCargoCategoryId,
                x.snap.TruckTypeId,
                x.snap.BodyTypeId,
                x.snap.TrailerTypeId,
                x.snap.RequiredTempMinC,
                x.snap.RequiredTempMaxC,
                x.snap.TempControlMode,
                x.snap.RequiresSpecialPermit,
                x.snap.OriginRegionId,
                x.snap.OriginCityId,
                x.snap.OriginLogisticsHubId,
                x.snap.OriginLogisticsHubAccessPointId,
                x.snap.DestinationRegionId,
                x.snap.DestinationCityId,
                x.snap.DestinationLogisticsHubId,
                x.snap.DestinationLogisticsHubAccessPointId,
                x.snap.StopCount,
                x.snap.PickupWindowStartUtc,
                x.snap.PickupWindowEndUtc,
                x.cycle.PublishedAtUtc,
                x.cycle.BiddingDeadlineUtc,
                x.snap.SnapshotPayload,
            })
            .ToListAsync(ct);

        var ownBidStatuses = new Dictionary<Guid, string>();
        if (visibility.OwnBidderAccountId is Guid ownBidderAccountId && rows.Count > 0)
        {
            var cycleIds = rows.Select(r => r.PublishingCycleId).ToArray();
            var ownBids = await db.Bids
                .AsNoTracking()
                .Where(b => cycleIds.Contains(b.PublishingCycleId) && b.BidderAccountId == ownBidderAccountId)
                .OrderByDescending(b => b.UpdatedAtUtc)
                .ThenByDescending(b => b.CreatedAtUtc)
                .ThenByDescending(b => b.BidId)
                .Select(b => new { b.PublishingCycleId, b.BidStatus })
                .ToListAsync(ct);

            ownBidStatuses = ownBids
                .GroupBy(b => b.PublishingCycleId)
                .ToDictionary(group => group.Key, group => group.First().BidStatus);
        }

        var sources = rows.Select(r => new MarketplacePublicSource(
            r.PublishingCycleId, r.LoadId, r.PublicLoadNumber, r.PricingMode, r.Audience,
            r.LoadCurrency, r.FreightPriceAmount, r.EstimatedTotalWeightKg, r.EstimatedTotalVolumeCbm,
            r.PrimaryCargoCategoryId, r.TruckTypeId,
            new PublicStopReference(1, "Pickup", r.OriginRegionId, r.OriginCityId, r.OriginLogisticsHubId),
            new PublicStopReference(r.StopCount, "Dropoff", r.DestinationRegionId, r.DestinationCityId, r.DestinationLogisticsHubId),
            r.StopCount, r.PickupWindowStartUtc, r.PickupWindowEndUtc, r.PublishedAtUtc,
            r.BiddingDeadlineUtc, ownBidStatuses.GetValueOrDefault(r.PublishingCycleId), r.SnapshotPayload,
            r.OriginLogisticsHubAccessPointId, r.DestinationLogisticsHubAccessPointId,
            r.BodyTypeId, r.TrailerTypeId,
            r.RequiredTempMinC, r.RequiredTempMaxC,
            r.TempControlMode, r.RequiresSpecialPermit,
            r.CycleVersion, r.EstimatedDistanceKm, r.EstimatedDurationMinutes)).ToArray();
        var items = await MarketplacePublicProjection.ProjectAsync(sources, catalog, ct);
        var hasNextPage = page * pageSize < totalCount;
        return (items, new PaginationMeta(page, pageSize, totalCount, hasNextPage));
    }

    public async Task<MarketplaceLoadSummaryDto?> GetPublishedLoadDetailsAsync(
        Guid publishingCycleId,
        MarketplaceSearchVisibilityContext visibility,
        CancellationToken ct)
    {
        var nowUtc = visibility.NowUtc;
        var query =
            from cycle in db.LoadPublishingCycles.AsNoTracking()
            join snap in db.LoadPublishingSnapshots.AsNoTracking()
                on cycle.PublishingCycleId equals snap.PublishingCycleId
            where cycle.PublishingCycleId == publishingCycleId
               && cycle.CycleStatus == "Published"
               && (cycle.BiddingDeadlineUtc == null || cycle.BiddingDeadlineUtc > nowUtc)
            select new { cycle, snap };

        if (visibility.AllowedAudiences is { Count: > 0 } allowedAudiences)
        {
            query = query.Where(x => allowedAudiences.Contains(x.cycle.Audience));
        }

        if (!visibility.IncludeAllDistributionPhases)
        {
            var memberNetworkOwnerIds = visibility.MemberNetworkOwnerAccountIds;
            if (memberNetworkOwnerIds is { Count: > 0 })
            {
                query = query.Where(x =>
                    x.cycle.CurrentDistributionPhase == "OpenMarketplace"
                    || (x.cycle.DistributionScope == "NetworkThenMarketplace"
                        && x.cycle.NetworkPhaseDeadlineUtc != null
                        && x.cycle.NetworkPhaseDeadlineUtc <= nowUtc)
                    || (x.cycle.CurrentDistributionPhase == "PrivateNetwork"
                        && x.cycle.NetworkOwnerAccountId != null
                        && memberNetworkOwnerIds.Contains(x.cycle.NetworkOwnerAccountId.Value)));
            }
            else
            {
                query = query.Where(x =>
                    x.cycle.CurrentDistributionPhase == "OpenMarketplace"
                    || (x.cycle.DistributionScope == "NetworkThenMarketplace"
                        && x.cycle.NetworkPhaseDeadlineUtc != null
                        && x.cycle.NetworkPhaseDeadlineUtc <= nowUtc));
            }
        }

        var row = await query
            .Select(x => new
            {
                x.cycle.PublishingCycleId,
                x.cycle.CycleVersion,
                x.snap.LoadId,
                x.snap.PublicLoadNumber,
                x.cycle.PricingMode,
                x.cycle.Audience,
                x.snap.LoadCurrency,
                x.snap.FreightPriceAmount,
                x.snap.EstimatedTotalWeightKg,
                x.snap.EstimatedTotalVolumeCbm,
                x.snap.EstimatedDistanceKm,
                x.snap.EstimatedDurationMinutes,
                x.snap.PrimaryCargoCategoryId,
                x.snap.TruckTypeId,
                x.snap.BodyTypeId,
                x.snap.TrailerTypeId,
                x.snap.RequiredTempMinC,
                x.snap.RequiredTempMaxC,
                x.snap.TempControlMode,
                x.snap.RequiresSpecialPermit,
                x.snap.OriginRegionId,
                x.snap.OriginCityId,
                x.snap.OriginLogisticsHubId,
                x.snap.OriginLogisticsHubAccessPointId,
                x.snap.DestinationRegionId,
                x.snap.DestinationCityId,
                x.snap.DestinationLogisticsHubId,
                x.snap.DestinationLogisticsHubAccessPointId,
                x.snap.StopCount,
                x.snap.PickupWindowStartUtc,
                x.snap.PickupWindowEndUtc,
                x.cycle.PublishedAtUtc,
                x.cycle.BiddingDeadlineUtc,
                x.snap.SnapshotPayload,
            })
            .SingleOrDefaultAsync(ct);

        if (row is null) return null;

        string? ownBidStatus = null;
        if (visibility.OwnBidderAccountId is Guid ownBidderAccountId)
        {
            ownBidStatus = await db.Bids
                .AsNoTracking()
                .Where(b => b.PublishingCycleId == publishingCycleId && b.BidderAccountId == ownBidderAccountId)
                .OrderByDescending(b => b.UpdatedAtUtc)
                .ThenByDescending(b => b.CreatedAtUtc)
                .ThenByDescending(b => b.BidId)
                .Select(b => b.BidStatus)
                .FirstOrDefaultAsync(ct);
        }

        var source = new MarketplacePublicSource(
            row.PublishingCycleId,
            row.LoadId,
            row.PublicLoadNumber,
            row.PricingMode,
            row.Audience,
            row.LoadCurrency,
            row.FreightPriceAmount,
            row.EstimatedTotalWeightKg,
            row.EstimatedTotalVolumeCbm,
            row.PrimaryCargoCategoryId,
            row.TruckTypeId,
            new PublicStopReference(1, "Pickup", row.OriginRegionId, row.OriginCityId, row.OriginLogisticsHubId),
            new PublicStopReference(row.StopCount, "Dropoff", row.DestinationRegionId, row.DestinationCityId, row.DestinationLogisticsHubId),
            row.StopCount,
            row.PickupWindowStartUtc,
            row.PickupWindowEndUtc,
            row.PublishedAtUtc,
            row.BiddingDeadlineUtc,
            ownBidStatus,
            row.SnapshotPayload,
            row.OriginLogisticsHubAccessPointId,
            row.DestinationLogisticsHubAccessPointId,
            row.BodyTypeId,
            row.TrailerTypeId,
            row.RequiredTempMinC,
            row.RequiredTempMaxC,
            row.TempControlMode,
            row.RequiresSpecialPermit,
            row.CycleVersion,
            row.EstimatedDistanceKm,
            row.EstimatedDurationMinutes);

        var projected = await MarketplacePublicProjection.ProjectAsync([source], catalog, ct);
        return projected[0];
    }
}
