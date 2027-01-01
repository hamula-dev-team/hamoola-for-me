using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Marketplace.Infrastructure.Persistence.Queries;

/// <summary>
/// Executes paginated PostGIS queries across active <c>load_publishing_cycles</c>, immutable
/// <c>load_publishing_snapshots</c>, and the physically separated <c>load_public_search_index</c>.
/// Never reads private snapshot coordinates or private distances for public search, counts, or details.
/// </summary>
internal sealed class PostGisMarketplaceSearchQuery(
    MarketplaceDbContext db,
    ICatalogDisplayReader catalog,
    IOptions<MarketplaceSearchOptions>? searchOptions = null) : IMarketplaceSearchQuery
{
    public async Task<(IReadOnlyList<MarketplaceLoadSummaryDto> Items, MarketplaceSearchPaginationMeta Meta)> SearchPublishedLoadsAsync(
        MarketplaceSearchFilters filters,
        IReadOnlyList<Guid>? expandedOriginRegionIds,
        IReadOnlyList<Guid>? expandedDestRegionIds,
        MarketplaceSearchVisibilityContext visibility,
        CancellationToken ct)
    {
        var (page, pageSize) = PaginationMeta.Normalize(filters.Page, filters.PageSize);
        var nowUtc = visibility.NowUtc;
        var fallbackTimeZoneId = (searchOptions?.Value ?? new MarketplaceSearchOptions()).ResolveValidatedDefaultTimeZoneId();

        var query =
            from cycle in db.LoadPublishingCycles.AsNoTracking()
            join snap in db.LoadPublishingSnapshots.AsNoTracking()
                on cycle.PublishingCycleId equals snap.PublishingCycleId
            join idxJoin in db.LoadPublicSearchIndices.AsNoTracking()
                on cycle.PublishingCycleId equals idxJoin.PublishingCycleId into idxGroup
            from idx in idxGroup.DefaultIfEmpty()
            where cycle.CycleStatus == "Published"
               && (cycle.BiddingDeadlineUtc == null || cycle.BiddingDeadlineUtc > nowUtc)
            select new { cycle, snap, idx };

        if (visibility.AllowedAudiences is { Count: > 0 } allowedAudiences)
        {
            query = query.Where(x => allowedAudiences.Contains(x.cycle.Audience));
        }

        // Prevent Transport Partners from seeing their own Outbound loads in inbound marketplace search.
        if (visibility.OwnBidderAccountId is Guid ownAccountId)
        {
            query = query.Where(x => x.cycle.OwnerAccountId != ownAccountId);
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
            var validOriginCityCycles = QueryCyclesWithValidOriginCity(cityId);
            query = query.Where(x => validOriginCityCycles.Contains(x.cycle.PublishingCycleId));
        }

        if (filters.OriginHubId.HasValue)
        {
            var hubId = filters.OriginHubId.Value;
            var validOriginHubCycles = QueryCyclesWithValidOriginHub(hubId);
            query = query.Where(x => validOriginHubCycles.Contains(x.cycle.PublishingCycleId));
        }

        if (expandedDestRegionIds is { Count: > 0 })
        {
            query = query.Where(x => x.snap.DestinationRegionId.HasValue && expandedDestRegionIds.Contains(x.snap.DestinationRegionId.Value));
        }

        if (filters.DestinationCityId.HasValue)
        {
            var destCityId = filters.DestinationCityId.Value;
            var validDestCityCycles = QueryCyclesWithValidDestinationCity(destCityId);
            query = query.Where(x => validDestCityCycles.Contains(x.cycle.PublishingCycleId));
        }

        if (filters.DestinationHubId.HasValue)
        {
            var destHubId = filters.DestinationHubId.Value;
            var validDestHubCycles = QueryCyclesWithValidDestinationHub(destHubId);
            query = query.Where(x => validDestHubCycles.Contains(x.cycle.PublishingCycleId));
        }

        if (filters.EitherEndCityId.HasValue)
        {
            var cityId = filters.EitherEndCityId.Value;
            var validOriginCityCycles = QueryCyclesWithValidOriginCity(cityId);
            var validDestCityCycles = QueryCyclesWithValidDestinationCity(cityId);
            query = query.Where(x =>
                validOriginCityCycles.Contains(x.cycle.PublishingCycleId)
                || validDestCityCycles.Contains(x.cycle.PublishingCycleId));
        }

        if (filters.CargoCategoryId.HasValue)
        {
            var categoryId = filters.CargoCategoryId.Value;
            query = query.Where(x => x.snap.PrimaryCargoCategoryId == categoryId);
        }

        if (!string.IsNullOrWhiteSpace(filters.PublicLoadNumber))
        {
            var normalizedLoadNumber = filters.PublicLoadNumber.Trim().ToUpperInvariant();
            if (normalizedLoadNumber.Length > 40)
            {
                normalizedLoadNumber = normalizedLoadNumber[..40];
            }

            query = query.Where(x => x.snap.PublicLoadNumber.ToUpper().Contains(normalizedLoadNumber));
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
            // Timezone precedence: LogisticsHub -> City -> configured market default (e.g. Asia/Aden).
            // Never drops Region-only loads or catalogs whose time_zone_id is NULL.
            var pickupCyclesOnLocalDay = db.Database.SqlQuery<Guid>($"""
                SELECT cycle.publishing_cycle_id AS "Value"
                FROM marketplace.load_publishing_cycles AS cycle
                INNER JOIN marketplace.load_publishing_snapshots AS snap
                    ON cycle.publishing_cycle_id = snap.publishing_cycle_id
                LEFT JOIN administration.logistics_hubs AS hub
                    ON hub.hub_id = snap.origin_logistics_hub_id
                LEFT JOIN administration.cities AS city
                    ON city.city_id = COALESCE(snap.origin_city_id, hub.city_id)
                CROSS JOIN LATERAL (
                    SELECT COALESCE(NULLIF(btrim(hub.time_zone_id), ''), NULLIF(btrim(city.time_zone_id), ''), {fallbackTimeZoneId}) AS tz
                ) AS resolved_tz
                WHERE (snap.pickup_window_start_utc AT TIME ZONE resolved_tz.tz) < ({localDayEnd} AT TIME ZONE 'UTC')
                  AND (
                      (snap.pickup_window_end_utc AT TIME ZONE resolved_tz.tz) > ({localDayStart} AT TIME ZONE 'UTC')
                      OR (
                          snap.pickup_window_end_utc = snap.pickup_window_start_utc
                          AND (snap.pickup_window_start_utc AT TIME ZONE resolved_tz.tz) >= ({localDayStart} AT TIME ZONE 'UTC')
                      )
                  )
                """);
            query = query.Where(x => pickupCyclesOnLocalDay.Contains(x.cycle.PublishingCycleId));
        }

        if (filters.HasPhotos == true)
        {
            var cyclesWithPhotos = db.Database.SqlQuery<Guid>($"""
                SELECT s.publishing_cycle_id AS "Value"
                FROM marketplace.load_publishing_snapshots s
                WHERE jsonb_typeof(s.snapshot_payload->'cargoPhotos') = 'array'
                  AND jsonb_array_length(s.snapshot_payload->'cargoPhotos') > 0
                """);
            query = query.Where(x => cyclesWithPhotos.Contains(x.cycle.PublishingCycleId));
        }

        // Live catalog validity gate (ADR-DB-001 read-only): verifies the indexed anchor (and parent Region/Country)
        // is still active and Verified. Never promotes AnchorNone rows and never reads private coordinates.
        var livePublicOriginCycleIds = QueryCyclesWithLivePublicOrigin();

        // Spatial-independent count of visible private-location loads matching ONLY the non-spatial filters above.
        var privateLocationMatchesCount = await query.CountAsync(
            x => !livePublicOriginCycleIds.Contains(x.cycle.PublishingCycleId),
            ct);

        var locationVisibility = filters.LocationVisibility ?? "All";
        var hasRadiusPoint = filters.NearLatitude.HasValue && filters.NearLongitude.HasValue;
        var hasBbox = filters.MinLat.HasValue && filters.MaxLat.HasValue && filters.MinLng.HasValue && filters.MaxLng.HasValue;

        if (string.Equals(locationVisibility, "PrivateOnly", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(x => !livePublicOriginCycleIds.Contains(x.cycle.PublishingCycleId));
        }
        else
        {
            if (hasBbox)
            {
                // Viewport bbox search uses ONLY live verified public centroids (never private coordinates).
                var minLat = (double)filters.MinLat!.Value;
                var maxLat = (double)filters.MaxLat!.Value;
                var minLng = (double)filters.MinLng!.Value;
                var maxLng = (double)filters.MaxLng!.Value;
                var bboxMatchedCycleIds = QueryCyclesWithinLivePublicBbox(minLat, maxLat, minLng, maxLng);
                query = query.Where(x => bboxMatchedCycleIds.Contains(x.cycle.PublishingCycleId));
            }

            if (hasRadiusPoint)
            {
                // Spatial radius search uses ONLY valid public centroids (never private snap.OriginSearchPoint).
                // If a previously indexed public hub was revoked, safely falls back to its valid declared city centroid.
                var radiusMeters = (double)(filters.RadiusKm ?? 50m) * 1000.0;
                var nearLat = (double)filters.NearLatitude!.Value;
                var nearLng = (double)filters.NearLongitude!.Value;
                var radiusMatchedCycleIds = QueryCyclesWithinLivePublicRadius(nearLat, nearLng, radiusMeters);
                query = query.Where(x => radiusMatchedCycleIds.Contains(x.cycle.PublishingCycleId));
            }
            else if (string.Equals(locationVisibility, "PublicOnly", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(x => livePublicOriginCycleIds.Contains(x.cycle.PublishingCycleId));
            }
        }

        var totalCount = await query.CountAsync(ct);

        var orderedQuery = (filters.SortBy ?? "newest") switch
        {
            "pickupSoon" => query
                .OrderBy(x => x.snap.PickupWindowStartUtc)
                .ThenByDescending(x => x.cycle.PublishedAtUtc)
                .ThenByDescending(x => x.cycle.PublishingCycleId),
            "pricePerKm" => query
                .OrderByDescending(x =>
                    x.snap.FreightPriceAmount.HasValue
                    && x.idx != null
                    && x.idx.PublicOriginAnchorSource != LoadPublicSearchIndex.AnchorNone
                    && x.idx.PublicDestinationAnchorSource != LoadPublicSearchIndex.AnchorNone
                    && x.idx.PublicEstimatedDistanceKm.HasValue
                    && x.idx.PublicEstimatedDistanceKm.Value > 0m)
                .ThenByDescending(x =>
                    x.snap.FreightPriceAmount.HasValue
                    && x.idx != null
                    && x.idx.PublicOriginAnchorSource != LoadPublicSearchIndex.AnchorNone
                    && x.idx.PublicDestinationAnchorSource != LoadPublicSearchIndex.AnchorNone
                    && x.idx.PublicEstimatedDistanceKm.HasValue
                    && x.idx.PublicEstimatedDistanceKm.Value > 0m
                        ? x.snap.FreightPriceAmount.Value / x.idx.PublicEstimatedDistanceKm.Value
                        : 0m)
                .ThenByDescending(x => x.cycle.PublishedAtUtc)
                .ThenByDescending(x => x.cycle.PublishingCycleId),
            _ => query
                .OrderByDescending(x => x.cycle.PublishedAtUtc)
                .ThenByDescending(x => x.cycle.PublishingCycleId),
        };

        var rows = await orderedQuery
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
                PublicEstimatedDistanceKm = x.idx != null ? x.idx.PublicEstimatedDistanceKm : null,
                PublicEstimatedDurationMinutes = x.idx != null ? x.idx.PublicEstimatedDurationMinutes : null,
                OriginAnchorSource = x.idx != null ? x.idx.PublicOriginAnchorSource : LoadPublicSearchIndex.AnchorNone,
                DestinationAnchorSource = x.idx != null ? x.idx.PublicDestinationAnchorSource : LoadPublicSearchIndex.AnchorNone,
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

        var effectiveAnchors = await ResolveEffectiveAnchorsAsync(
            rows.Select(r => r.PublishingCycleId).ToArray(),
            ct);

        var sources = rows.Select(r =>
        {
            var effective = effectiveAnchors.TryGetValue(r.PublishingCycleId, out var a)
                ? a
                : EffectivePublicAnchorRow.None(r.PublishingCycleId);
            return new MarketplacePublicSource(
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
                r.CycleVersion, effective.EffectiveEstimatedDistanceKm, null,
                effective.EffectiveOriginAnchorSource, effective.EffectiveDestinationAnchorSource,
                effective.EffectiveOriginLatitude, effective.EffectiveOriginLongitude,
                effective.EffectiveDestinationLatitude, effective.EffectiveDestinationLongitude);
        }).ToArray();
        var items = await MarketplacePublicProjection.ProjectAsync(sources, catalog, ct);
        var unmappedOnCurrentPageCount = items.Count(item => item.OriginIsPrivateLocation);
        var hasNextPage = page * pageSize < totalCount;
        return (items, new MarketplaceSearchPaginationMeta(
            page,
            pageSize,
            totalCount,
            hasNextPage,
            unmappedOnCurrentPageCount,
            privateLocationMatchesCount));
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
            join idxJoin in db.LoadPublicSearchIndices.AsNoTracking()
                on cycle.PublishingCycleId equals idxJoin.PublishingCycleId into idxGroup
            from idx in idxGroup.DefaultIfEmpty()
            where cycle.PublishingCycleId == publishingCycleId
               && cycle.CycleStatus == "Published"
               && (cycle.BiddingDeadlineUtc == null || cycle.BiddingDeadlineUtc > nowUtc)
            select new { cycle, snap, idx };

        if (visibility.AllowedAudiences is { Count: > 0 } allowedAudiences)
        {
            query = query.Where(x => allowedAudiences.Contains(x.cycle.Audience));
        }

        // Prevent Transport Partners from viewing their own Outbound loads via public marketplace details.
        if (visibility.OwnBidderAccountId is Guid ownAccountId)
        {
            query = query.Where(x => x.cycle.OwnerAccountId != ownAccountId);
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
                PublicEstimatedDistanceKm = x.idx != null ? x.idx.PublicEstimatedDistanceKm : null,
                PublicEstimatedDurationMinutes = x.idx != null ? x.idx.PublicEstimatedDurationMinutes : null,
                OriginAnchorSource = x.idx != null ? x.idx.PublicOriginAnchorSource : LoadPublicSearchIndex.AnchorNone,
                DestinationAnchorSource = x.idx != null ? x.idx.PublicDestinationAnchorSource : LoadPublicSearchIndex.AnchorNone,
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

        var effectiveAnchors = await ResolveEffectiveAnchorsAsync([row.PublishingCycleId], ct);
        var effective = effectiveAnchors.TryGetValue(row.PublishingCycleId, out var a)
            ? a
            : EffectivePublicAnchorRow.None(row.PublishingCycleId);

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
            effective.EffectiveEstimatedDistanceKm,
            null,
            effective.EffectiveOriginAnchorSource,
            effective.EffectiveDestinationAnchorSource,
            effective.EffectiveOriginLatitude,
            effective.EffectiveOriginLongitude,
            effective.EffectiveDestinationLatitude,
            effective.EffectiveDestinationLongitude);

        var projected = await MarketplacePublicProjection.ProjectAsync([source], catalog, ct);
        return projected[0];
    }

    private sealed record EffectivePublicAnchorRow(
        Guid PublishingCycleId,
        string EffectiveOriginAnchorSource,
        string EffectiveDestinationAnchorSource,
        decimal? EffectiveEstimatedDistanceKm,
        decimal? EffectiveOriginLatitude,
        decimal? EffectiveOriginLongitude,
        decimal? EffectiveDestinationLatitude,
        decimal? EffectiveDestinationLongitude)
    {
        public static EffectivePublicAnchorRow None(Guid publishingCycleId) =>
            new(publishingCycleId, LoadPublicSearchIndex.AnchorNone, LoadPublicSearchIndex.AnchorNone, null, null, null, null, null);
    }

    private IQueryable<Guid> QueryCyclesWithValidOriginCity(Guid cityId) =>
        db.Database.SqlQuery<Guid>($"""
            SELECT s.publishing_cycle_id AS "Value"
            FROM marketplace.load_publishing_snapshots s
            INNER JOIN administration.cities c
                ON c.city_id = s.origin_city_id
               AND c.city_id = {cityId}
               AND c.is_active = true
               AND c.is_other_option = false
               AND c.verification_status = 'Verified'
            INNER JOIN administration.regions r
                ON r.region_id = c.region_id
               AND r.is_active = true
               AND r.verification_status = 'Verified'
            INNER JOIN administration.countries co
                ON co.country_id = r.country_id
               AND co.is_active = true
               AND co.verification_status = 'Verified'
            WHERE COALESCE(btrim(s.snapshot_payload->'origin'->>'customCityName'), '') = ''
            """);

    private IQueryable<Guid> QueryCyclesWithValidDestinationCity(Guid cityId) =>
        db.Database.SqlQuery<Guid>($"""
            SELECT s.publishing_cycle_id AS "Value"
            FROM marketplace.load_publishing_snapshots s
            INNER JOIN administration.cities c
                ON c.city_id = s.destination_city_id
               AND c.city_id = {cityId}
               AND c.is_active = true
               AND c.is_other_option = false
               AND c.verification_status = 'Verified'
            INNER JOIN administration.regions r
                ON r.region_id = c.region_id
               AND r.is_active = true
               AND r.verification_status = 'Verified'
            INNER JOIN administration.countries co
                ON co.country_id = r.country_id
               AND co.is_active = true
               AND co.verification_status = 'Verified'
            WHERE COALESCE(btrim(s.snapshot_payload->'destination'->>'customCityName'), '') = ''
            """);

    private IQueryable<Guid> QueryCyclesWithValidOriginHub(Guid hubId) =>
        db.Database.SqlQuery<Guid>($"""
            SELECT s.publishing_cycle_id AS "Value"
            FROM marketplace.load_publishing_snapshots s
            INNER JOIN administration.logistics_hubs h
                ON h.hub_id = s.origin_logistics_hub_id
               AND h.hub_id = {hubId}
               AND h.is_active = true
               AND h.verification_status = 'Verified'
               AND h.hub_kind IN ('Port', 'BorderCrossing', 'IndustrialZone')
            INNER JOIN administration.regions r
                ON r.region_id = h.region_id
               AND r.is_active = true
               AND r.verification_status = 'Verified'
            INNER JOIN administration.countries co
                ON co.country_id = r.country_id
               AND co.is_active = true
               AND co.verification_status = 'Verified'
            WHERE COALESCE(btrim(s.snapshot_payload->'origin'->>'customCityName'), '') = ''
            """);

    private IQueryable<Guid> QueryCyclesWithValidDestinationHub(Guid hubId) =>
        db.Database.SqlQuery<Guid>($"""
            SELECT s.publishing_cycle_id AS "Value"
            FROM marketplace.load_publishing_snapshots s
            INNER JOIN administration.logistics_hubs h
                ON h.hub_id = s.destination_logistics_hub_id
               AND h.hub_id = {hubId}
               AND h.is_active = true
               AND h.verification_status = 'Verified'
               AND h.hub_kind IN ('Port', 'BorderCrossing', 'IndustrialZone')
            INNER JOIN administration.regions r
                ON r.region_id = h.region_id
               AND r.is_active = true
               AND r.verification_status = 'Verified'
            INNER JOIN administration.countries co
                ON co.country_id = r.country_id
               AND co.is_active = true
               AND co.verification_status = 'Verified'
            WHERE COALESCE(btrim(s.snapshot_payload->'destination'->>'customCityName'), '') = ''
            """);

    private IQueryable<Guid> QueryCyclesWithLivePublicOrigin() =>
        db.Database.SqlQuery<Guid>($"""
            SELECT idx.publishing_cycle_id AS "Value"
            FROM marketplace.load_public_search_index idx
            INNER JOIN marketplace.load_publishing_snapshots s
                ON s.publishing_cycle_id = idx.publishing_cycle_id
            LEFT JOIN administration.logistics_hubs oh
                ON oh.hub_id = s.origin_logistics_hub_id
               AND idx.public_origin_anchor_source = 'VerifiedLogisticsHub'
               AND oh.is_active = true
               AND oh.verification_status = 'Verified'
               AND oh.hub_kind IN ('Port', 'BorderCrossing', 'IndustrialZone')
               AND EXISTS (
                   SELECT 1 FROM administration.regions r
                   INNER JOIN administration.countries co ON co.country_id = r.country_id
                   WHERE r.region_id = oh.region_id
                     AND r.is_active = true AND r.verification_status = 'Verified'
                     AND co.is_active = true AND co.verification_status = 'Verified'
               )
            LEFT JOIN administration.cities oc
                ON oc.city_id = s.origin_city_id
               AND idx.public_origin_anchor_source IN ('VerifiedLogisticsHub', 'VerifiedCity')
               AND oc.is_active = true
               AND oc.is_other_option = false
               AND oc.verification_status = 'Verified'
               AND EXISTS (
                   SELECT 1 FROM administration.regions r
                   INNER JOIN administration.countries co ON co.country_id = r.country_id
                   WHERE r.region_id = oc.region_id
                     AND r.is_active = true AND r.verification_status = 'Verified'
                     AND co.is_active = true AND co.verification_status = 'Verified'
               )
            WHERE idx.public_origin_anchor_source <> 'None'
              AND COALESCE(btrim(s.snapshot_payload->'origin'->>'customCityName'), '') = ''
              AND (oh.hub_id IS NOT NULL OR oc.city_id IS NOT NULL)
            """);

    private IQueryable<Guid> QueryCyclesWithinLivePublicBbox(double minLat, double maxLat, double minLng, double maxLng) =>
        db.Database.SqlQuery<Guid>($"""
            SELECT idx.publishing_cycle_id AS "Value"
            FROM marketplace.load_public_search_index idx
            INNER JOIN marketplace.load_publishing_snapshots s
                ON s.publishing_cycle_id = idx.publishing_cycle_id
            LEFT JOIN administration.logistics_hubs oh
                ON oh.hub_id = s.origin_logistics_hub_id
               AND idx.public_origin_anchor_source = 'VerifiedLogisticsHub'
               AND oh.is_active = true
               AND oh.verification_status = 'Verified'
               AND oh.hub_kind IN ('Port', 'BorderCrossing', 'IndustrialZone')
               AND EXISTS (
                   SELECT 1 FROM administration.regions r
                   INNER JOIN administration.countries co ON co.country_id = r.country_id
                   WHERE r.region_id = oh.region_id
                     AND r.is_active = true AND r.verification_status = 'Verified'
                     AND co.is_active = true AND co.verification_status = 'Verified'
               )
            LEFT JOIN administration.cities oc
                ON oc.city_id = s.origin_city_id
               AND idx.public_origin_anchor_source IN ('VerifiedLogisticsHub', 'VerifiedCity')
               AND oc.is_active = true
               AND oc.is_other_option = false
               AND oc.verification_status = 'Verified'
               AND EXISTS (
                   SELECT 1 FROM administration.regions r
                   INNER JOIN administration.countries co ON co.country_id = r.country_id
                   WHERE r.region_id = oc.region_id
                     AND r.is_active = true AND r.verification_status = 'Verified'
                     AND co.is_active = true AND co.verification_status = 'Verified'
               )
            WHERE idx.public_origin_anchor_source <> 'None'
              AND COALESCE(btrim(s.snapshot_payload->'origin'->>'customCityName'), '') = ''
              AND (
                  (oh.hub_id IS NOT NULL
                   AND oh.center_latitude::double precision BETWEEN {minLat} AND {maxLat}
                   AND oh.center_longitude::double precision BETWEEN {minLng} AND {maxLng})
                  OR
                  (oh.hub_id IS NULL
                   AND oc.city_id IS NOT NULL
                   AND oc.center_latitude::double precision BETWEEN {minLat} AND {maxLat}
                   AND oc.center_longitude::double precision BETWEEN {minLng} AND {maxLng})
              )
            """);

    private IQueryable<Guid> QueryCyclesWithinLivePublicRadius(double nearLat, double nearLng, double radiusMeters) =>
        db.Database.SqlQuery<Guid>($"""
            SELECT idx.publishing_cycle_id AS "Value"
            FROM marketplace.load_public_search_index idx
            INNER JOIN marketplace.load_publishing_snapshots s
                ON s.publishing_cycle_id = idx.publishing_cycle_id
            LEFT JOIN administration.logistics_hubs oh
                ON oh.hub_id = s.origin_logistics_hub_id
               AND idx.public_origin_anchor_source = 'VerifiedLogisticsHub'
               AND oh.is_active = true
               AND oh.verification_status = 'Verified'
               AND oh.hub_kind IN ('Port', 'BorderCrossing', 'IndustrialZone')
               AND EXISTS (
                   SELECT 1 FROM administration.regions r
                   INNER JOIN administration.countries co ON co.country_id = r.country_id
                   WHERE r.region_id = oh.region_id
                     AND r.is_active = true AND r.verification_status = 'Verified'
                     AND co.is_active = true AND co.verification_status = 'Verified'
               )
            LEFT JOIN administration.cities oc
                ON oc.city_id = s.origin_city_id
               AND idx.public_origin_anchor_source IN ('VerifiedLogisticsHub', 'VerifiedCity')
               AND oc.is_active = true
               AND oc.is_other_option = false
               AND oc.verification_status = 'Verified'
               AND EXISTS (
                   SELECT 1 FROM administration.regions r
                   INNER JOIN administration.countries co ON co.country_id = r.country_id
                   WHERE r.region_id = oc.region_id
                     AND r.is_active = true AND r.verification_status = 'Verified'
                     AND co.is_active = true AND co.verification_status = 'Verified'
               )
            WHERE idx.public_origin_anchor_source <> 'None'
              AND COALESCE(btrim(s.snapshot_payload->'origin'->>'customCityName'), '') = ''
              AND (
                  (oh.hub_id IS NOT NULL
                   AND idx.public_origin_search_point IS NOT NULL
                   AND ST_DWithin(
                       idx.public_origin_search_point,
                       ST_SetSRID(ST_MakePoint({nearLng}, {nearLat}), 4326)::geography,
                       {radiusMeters}))
                  OR
                  (oh.hub_id IS NULL
                   AND oc.city_id IS NOT NULL
                   AND ST_DWithin(
                       ST_SetSRID(ST_MakePoint(oc.center_longitude::double precision, oc.center_latitude::double precision), 4326)::geography,
                       ST_SetSRID(ST_MakePoint({nearLng}, {nearLat}), 4326)::geography,
                       {radiusMeters}))
              )
            """);

    private async Task<Dictionary<Guid, EffectivePublicAnchorRow>> ResolveEffectiveAnchorsAsync(
        Guid[] cycleIds,
        CancellationToken ct)
    {
        if (cycleIds.Length == 0)
        {
            return new Dictionary<Guid, EffectivePublicAnchorRow>();
        }

        var rows = await db.Database.SqlQuery<EffectivePublicAnchorRow>($"""
            SELECT
                s.publishing_cycle_id AS publishing_cycle_id,
                eff_o.source AS effective_origin_anchor_source,
                eff_d.source AS effective_destination_anchor_source,
                CASE
                    WHEN eff_o.source = 'None' OR eff_d.source = 'None' THEN NULL
                    WHEN idx.publishing_cycle_id IS NOT NULL
                         AND eff_o.source = idx.public_origin_anchor_source
                         AND eff_d.source = idx.public_destination_anchor_source
                    THEN idx.public_estimated_distance_km
                    WHEN eff_o.lat IS NOT NULL AND eff_o.lng IS NOT NULL
                         AND eff_d.lat IS NOT NULL AND eff_d.lng IS NOT NULL
                    THEN round(
                        (ST_Distance(
                            ST_SetSRID(ST_MakePoint(eff_o.lng::double precision, eff_o.lat::double precision), 4326)::geography,
                            ST_SetSRID(ST_MakePoint(eff_d.lng::double precision, eff_d.lat::double precision), 4326)::geography
                        ) / 1000.0)::numeric,
                        2
                    )
                    ELSE NULL
                END AS effective_estimated_distance_km,
                eff_o.lat AS effective_origin_latitude,
                eff_o.lng AS effective_origin_longitude,
                eff_d.lat AS effective_destination_latitude,
                eff_d.lng AS effective_destination_longitude
            FROM marketplace.load_publishing_snapshots s
            LEFT JOIN marketplace.load_public_search_index idx
                ON idx.publishing_cycle_id = s.publishing_cycle_id
            LEFT JOIN administration.logistics_hubs oh
                ON oh.hub_id = s.origin_logistics_hub_id
               AND idx.public_origin_anchor_source = 'VerifiedLogisticsHub'
               AND oh.is_active = true
               AND oh.verification_status = 'Verified'
               AND oh.hub_kind IN ('Port', 'BorderCrossing', 'IndustrialZone')
               AND EXISTS (
                   SELECT 1 FROM administration.regions r
                   INNER JOIN administration.countries co ON co.country_id = r.country_id
                   WHERE r.region_id = oh.region_id
                     AND r.is_active = true AND r.verification_status = 'Verified'
                     AND co.is_active = true AND co.verification_status = 'Verified'
               )
            LEFT JOIN administration.cities oc
                ON oc.city_id = s.origin_city_id
               AND idx.public_origin_anchor_source IN ('VerifiedLogisticsHub', 'VerifiedCity')
               AND oc.is_active = true
               AND oc.is_other_option = false
               AND oc.verification_status = 'Verified'
               AND EXISTS (
                   SELECT 1 FROM administration.regions r
                   INNER JOIN administration.countries co ON co.country_id = r.country_id
                   WHERE r.region_id = oc.region_id
                     AND r.is_active = true AND r.verification_status = 'Verified'
                     AND co.is_active = true AND co.verification_status = 'Verified'
               )
            LEFT JOIN administration.logistics_hubs dh
                ON dh.hub_id = s.destination_logistics_hub_id
               AND idx.public_destination_anchor_source = 'VerifiedLogisticsHub'
               AND dh.is_active = true
               AND dh.verification_status = 'Verified'
               AND dh.hub_kind IN ('Port', 'BorderCrossing', 'IndustrialZone')
               AND EXISTS (
                   SELECT 1 FROM administration.regions r
                   INNER JOIN administration.countries co ON co.country_id = r.country_id
                   WHERE r.region_id = dh.region_id
                     AND r.is_active = true AND r.verification_status = 'Verified'
                     AND co.is_active = true AND co.verification_status = 'Verified'
               )
            LEFT JOIN administration.cities dc
                ON dc.city_id = s.destination_city_id
               AND idx.public_destination_anchor_source IN ('VerifiedLogisticsHub', 'VerifiedCity')
               AND dc.is_active = true
               AND dc.is_other_option = false
               AND dc.verification_status = 'Verified'
               AND EXISTS (
                   SELECT 1 FROM administration.regions r
                   INNER JOIN administration.countries co ON co.country_id = r.country_id
                   WHERE r.region_id = dc.region_id
                     AND r.is_active = true AND r.verification_status = 'Verified'
                     AND co.is_active = true AND co.verification_status = 'Verified'
               )
            CROSS JOIN LATERAL (
                SELECT
                    CASE
                        WHEN idx.publishing_cycle_id IS NULL OR idx.public_origin_anchor_source = 'None' THEN 'None'
                        WHEN COALESCE(btrim(s.snapshot_payload->'origin'->>'customCityName'), '') <> '' THEN 'None'
                        WHEN oh.hub_id IS NOT NULL THEN 'VerifiedLogisticsHub'
                        WHEN oc.city_id IS NOT NULL THEN 'VerifiedCity'
                        ELSE 'None'
                    END AS source,
                    CASE
                        WHEN idx.publishing_cycle_id IS NULL OR idx.public_origin_anchor_source = 'None' THEN NULL
                        WHEN COALESCE(btrim(s.snapshot_payload->'origin'->>'customCityName'), '') <> '' THEN NULL
                        WHEN oh.hub_id IS NOT NULL THEN oh.center_latitude
                        WHEN oc.city_id IS NOT NULL THEN oc.center_latitude
                        ELSE NULL
                    END AS lat,
                    CASE
                        WHEN idx.publishing_cycle_id IS NULL OR idx.public_origin_anchor_source = 'None' THEN NULL
                        WHEN COALESCE(btrim(s.snapshot_payload->'origin'->>'customCityName'), '') <> '' THEN NULL
                        WHEN oh.hub_id IS NOT NULL THEN oh.center_longitude
                        WHEN oc.city_id IS NOT NULL THEN oc.center_longitude
                        ELSE NULL
                    END AS lng
            ) AS eff_o
            CROSS JOIN LATERAL (
                SELECT
                    CASE
                        WHEN idx.publishing_cycle_id IS NULL OR idx.public_destination_anchor_source = 'None' THEN 'None'
                        WHEN COALESCE(btrim(s.snapshot_payload->'destination'->>'customCityName'), '') <> '' THEN 'None'
                        WHEN dh.hub_id IS NOT NULL THEN 'VerifiedLogisticsHub'
                        WHEN dc.city_id IS NOT NULL THEN 'VerifiedCity'
                        ELSE 'None'
                    END AS source,
                    CASE
                        WHEN idx.publishing_cycle_id IS NULL OR idx.public_destination_anchor_source = 'None' THEN NULL
                        WHEN COALESCE(btrim(s.snapshot_payload->'destination'->>'customCityName'), '') <> '' THEN NULL
                        WHEN dh.hub_id IS NOT NULL THEN dh.center_latitude
                        WHEN dc.city_id IS NOT NULL THEN dc.center_latitude
                        ELSE NULL
                    END AS lat,
                    CASE
                        WHEN idx.publishing_cycle_id IS NULL OR idx.public_destination_anchor_source = 'None' THEN NULL
                        WHEN COALESCE(btrim(s.snapshot_payload->'destination'->>'customCityName'), '') <> '' THEN NULL
                        WHEN dh.hub_id IS NOT NULL THEN dh.center_longitude
                        WHEN dc.city_id IS NOT NULL THEN dc.center_longitude
                        ELSE NULL
                    END AS lng
            ) AS eff_d
            WHERE s.publishing_cycle_id = ANY ({cycleIds})
            """).ToListAsync(ct);

        return rows.ToDictionary(x => x.PublishingCycleId);
    }
}
