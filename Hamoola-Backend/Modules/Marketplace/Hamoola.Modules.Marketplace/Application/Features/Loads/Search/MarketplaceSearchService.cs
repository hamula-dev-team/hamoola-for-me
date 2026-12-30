using System.Text.Json.Serialization;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Marketplace.Application.Features.Loads.Search;

/// <summary>
/// Pagination metadata for Marketplace search separating current-page unmapped items
/// from the spatial-independent count of private-location loads matching non-spatial filters.
/// </summary>
public sealed record MarketplaceSearchPaginationMeta(
    int Page,
    int PageSize,
    int TotalCount,
    bool HasNextPage,
    int UnmappedOnCurrentPageCount = 0,
    int PrivateLocationMatchesCount = 0);

public sealed record MarketplaceSearchFilters(
    Guid? OriginRegionId = null,
    Guid? OriginCityId = null,
    Guid? OriginDistrictId = null,
    Guid? OriginHubId = null,
    Guid? DestinationRegionId = null,
    Guid? DestinationCityId = null,
    Guid? DestinationDistrictId = null,
    Guid? DestinationHubId = null,
    decimal? NearLatitude = null,
    decimal? NearLongitude = null,
    decimal? RadiusKm = null,
    string? Currency = null,
    Guid? TruckTypeId = null,
    string? PricingMode = null,
    int? Page = 1,
    int? PageSize = 20,
    DateOnly? PickupDate = null,
    Guid? RadiusCityId = null,
    Guid? BodyTypeId = null,
    Guid? TrailerTypeId = null,
    string? LocationVisibility = null,
    Guid? CargoCategoryId = null,
    string? PublicLoadNumber = null,
    Guid? EitherEndCityId = null,
    decimal? MinLat = null,
    decimal? MaxLat = null,
    decimal? MinLng = null,
    decimal? MaxLng = null,
    bool? HasPhotos = null,
    string? SortBy = null);

public sealed record MarketplacePublicHandlingRequirementDto(
    Guid RequirementId,
    string DisplayAr,
    string DisplayEn,
    bool IsMandatory);

public sealed record MarketplacePublicCargoItemTypeDto(
    Guid CargoItemTypeId,
    string DisplayAr,
    string DisplayEn,
    string? HsCodePrefix = null,
    bool RequiresSpecialHandlingNotice = false,
    bool IsRestrictedOrHazardous = false);

public sealed record MarketplacePublicItemSummaryDto(
    int ItemOrder,
    string? CargoItemTypeNameAr,
    string? CargoItemTypeNameEn,
    string? HsCodePrefix,
    string? PackagingUnitCode,
    decimal? Quantity,
    decimal? TotalItemWeightKg,
    bool IsStackable,
    bool RequiresSpecialHandlingNotice,
    bool IsRestrictedOrHazardous);

public sealed record MarketplacePublicAnchorDto(
    decimal Lat,
    decimal Lng,
    string Source);

public sealed record MarketplaceLoadSummaryDto(
    Guid PublishingCycleId,
    Guid LoadId,
    string PublicLoadNumber,
    string PricingMode,
    string Audience,
    string LoadCurrency,
    decimal? FreightPriceAmount,
    decimal EstimatedTotalWeightKg,
    decimal? EstimatedTotalVolumeCbm,
    CatalogDisplayName? CargoCategory,
    CatalogDisplayName? TruckType,
    Guid? OriginRegionId,
    Guid? OriginCityId,
    Guid? OriginLogisticsHubId,
    string OriginDisplayAr,
    string OriginDisplayEn,
    Guid? DestinationRegionId,
    Guid? DestinationCityId,
    Guid? DestinationLogisticsHubId,
    string DestinationDisplayAr,
    string DestinationDisplayEn,
    int StopCount,
    DateTimeOffset PickupWindowStartUtc,
    DateTimeOffset PickupWindowEndUtc,
    DateTimeOffset PublishedAtUtc,
    DateTimeOffset? BiddingDeadlineUtc,
    string? OwnBidStatus,
    IReadOnlyList<MarketplacePublicStopDto> RouteStops,
    bool OriginIsExactPinOnly = false,
    bool DestinationIsExactPinOnly = false,
    string? OriginAccessPointNameAr = null,
    string? OriginAccessPointNameEn = null,
    string? OriginAccessPointKind = null,
    string? DestinationAccessPointNameAr = null,
    string? DestinationAccessPointNameEn = null,
    string? DestinationAccessPointKind = null,
    CatalogDisplayName? BodyType = null,
    CatalogDisplayName? TrailerType = null,
    decimal? RequiredTempMinC = null,
    decimal? RequiredTempMaxC = null,
    string? TempControlMode = null,
    bool RequiresSpecialPermit = false,
    IReadOnlyList<MarketplacePublicHandlingRequirementDto>? HandlingRequirements = null,
    IReadOnlyList<MarketplacePublicCargoItemTypeDto>? CargoItemTypes = null,
    int CycleVersion = 1,
    decimal? EstimatedDistanceKm = null,
    int? EstimatedDurationMinutes = null,
    int CargoPhotoCount = 0,
    bool IsRestrictedOrHazardous = false,
    bool RequiresDisclosureAcknowledgement = false,
    string? DisclosureSnapshotHash = null,
    bool InstantBookBlockedForReview = false,
    string? InstantBookBlockReasonCode = null,
    IReadOnlyList<MarketplacePublicItemSummaryDto>? ItemSummaries = null,
    bool OriginIsPrivateLocation = false,
    bool DestinationIsPrivateLocation = false,
    string OriginAnchorSource = "None",
    string DestinationAnchorSource = "None",
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    MarketplacePublicAnchorDto? OriginPublicAnchor = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    MarketplacePublicAnchorDto? DestinationPublicAnchor = null);

/// <summary>Public route information resolved from verified catalog entries only.</summary>
public sealed record MarketplacePublicStopDto(int SequenceOrder, string LocationType, string DisplayAr, string DisplayEn);

/// <summary>Executes paginated PostgreSQL + PostGIS Marketplace search across regions (L1->L2), cities, hubs, and spatial radius.</summary>
internal sealed class MarketplaceSearchService(
    ICurrentActorContext actor,
    IGeographyReferenceReader geoReader,
    IMarketplaceSearchQuery searchQuery,
    INetworkMembershipReader networkMembershipReader,
    TimeProvider timeProvider,
    IOptions<MarketplaceSearchOptions>? searchOptions = null)
{
    private static readonly string[] IndependentDriverAudiences = ["AllProviders", "IndependentDriversOnly"];
    private static readonly string[] TransportPartnerAudiences = ["AllProviders", "TransportPartnersOnly"];
    private static readonly decimal[] SupportedRadiusKm = [25m, 50m, 100m, 250m, 500m];
    private const decimal MinBboxSpanDegrees = 0.05m;

    public async Task<Result<(IReadOnlyList<MarketplaceLoadSummaryDto> Items, MarketplaceSearchPaginationMeta Meta)>> SearchAsync(
        MarketplaceSearchFilters filters,
        CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                new DomainError("Marketplace.Search.FleetDriverForbidden", ErrorKind.Forbidden));
        }

        // R1 privacy policy (F03-BR-021): public marketplace search never allows district/neighborhood probing
        // for any role (including Admin/FinanceAdmin, who use dedicated audited operational endpoints).
        if (filters.OriginDistrictId.HasValue || filters.DestinationDistrictId.HasValue)
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                new DomainError("Marketplace.Search.DistrictFilterDisabled", ErrorKind.Validation));
        }

        var visibilityResult = await ResolveVisibilityAsync(timeProvider.GetUtcNow(), ct);
        if (!visibilityResult.IsSuccess)
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(visibilityResult.Error!);
        }

        var normalizedLocationVisibility = NormalizeLocationVisibility(filters.LocationVisibility);
        if (normalizedLocationVisibility is null)
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                new DomainError("Marketplace.Search.InvalidLocationVisibility", ErrorKind.Validation));
        }

        var normalizedSortBy = NormalizeSortBy(filters.SortBy);
        if (normalizedSortBy is null)
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                new DomainError("Marketplace.Search.InvalidSortBy", ErrorKind.Validation));
        }

        filters = filters with { SortBy = normalizedSortBy };

        var hasAnyBbox = filters.MinLat.HasValue || filters.MaxLat.HasValue || filters.MinLng.HasValue || filters.MaxLng.HasValue;
        if (hasAnyBbox)
        {
            if (string.Equals(normalizedLocationVisibility, "PrivateOnly", StringComparison.Ordinal))
            {
                filters = filters with { MinLat = null, MaxLat = null, MinLng = null, MaxLng = null };
            }
            else
            {
                if (!(searchOptions?.Value.EnableRadiusSearch ?? true))
                {
                    return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                        new DomainError("Marketplace.Search.RadiusSearchDisabled", ErrorKind.ServiceUnavailable));
                }

                if (!filters.MinLat.HasValue || !filters.MaxLat.HasValue || !filters.MinLng.HasValue || !filters.MaxLng.HasValue)
                {
                    return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                        new DomainError("Marketplace.Search.InvalidBoundingBox", ErrorKind.Validation));
                }

                var minLat = filters.MinLat.Value;
                var maxLat = filters.MaxLat.Value;
                var minLng = filters.MinLng.Value;
                var maxLng = filters.MaxLng.Value;
                if (minLat < -90m || maxLat > 90m || minLng < -180m || maxLng > 180m
                    || minLat >= maxLat || minLng >= maxLng
                    || (maxLat - minLat) < MinBboxSpanDegrees
                    || (maxLng - minLng) < MinBboxSpanDegrees)
                {
                    return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                        new DomainError("Marketplace.Search.InvalidBoundingBox", ErrorKind.Validation));
                }

                // Quantize outward to 2 decimal places (~1.1 km) to prevent fine-grained boundary probing.
                filters = filters with
                {
                    MinLat = Math.Max(-90m, Math.Floor(minLat * 100m) / 100m),
                    MaxLat = Math.Min(90m, Math.Ceiling(maxLat * 100m) / 100m),
                    MinLng = Math.Max(-180m, Math.Floor(minLng * 100m) / 100m),
                    MaxLng = Math.Min(180m, Math.Ceiling(maxLng * 100m) / 100m),
                };
            }
        }

        if (string.Equals(normalizedLocationVisibility, "PrivateOnly", StringComparison.Ordinal))
        {
            // Strict independence: PrivateOnly section never reads, validates, or depends on spatial radius parameters.
            filters = filters with
            {
                LocationVisibility = "PrivateOnly",
                NearLatitude = null,
                NearLongitude = null,
                RadiusKm = null,
                RadiusCityId = null,
            };
        }
        else
        {
            filters = filters with { LocationVisibility = normalizedLocationVisibility };

            var hasAnySpatialFilter = filters.NearLatitude.HasValue
                || filters.NearLongitude.HasValue
                || filters.RadiusKm.HasValue
                || filters.RadiusCityId.HasValue;
            if (hasAnySpatialFilter && !(searchOptions?.Value.EnableRadiusSearch ?? true))
            {
                return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                    new DomainError("Marketplace.Search.RadiusSearchDisabled", ErrorKind.ServiceUnavailable));
            }

            if (filters.NearLatitude.HasValue || filters.NearLongitude.HasValue)
            {
                return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                    new DomainError("Marketplace.Search.RawCoordinatesDisabled", ErrorKind.Validation));
            }

            if (filters.RadiusKm.HasValue && !SupportedRadiusKm.Contains(filters.RadiusKm.Value))
            {
                return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                    new DomainError("Marketplace.Search.InvalidRadiusKm", ErrorKind.Validation));
            }

            if (filters.RadiusKm.HasValue && !filters.RadiusCityId.HasValue)
            {
                return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                    new DomainError("Marketplace.Search.RadiusCityRequired", ErrorKind.Validation));
            }

            if (filters.RadiusCityId.HasValue && !filters.RadiusKm.HasValue)
            {
                return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                    new DomainError("Marketplace.Search.RadiusCityRequired", ErrorKind.Validation));
            }

            if (filters.RadiusCityId is Guid radiusCityId)
            {
                var radiusCity = await geoReader.GetVerifiedCityAsync(radiusCityId, ct);
                if (radiusCity is null || radiusCity.IsOtherOption)
                {
                    return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Failure(
                        new DomainError("Marketplace.Search.RadiusCityInvalid", ErrorKind.Validation));
                }

                filters = filters with
                {
                    NearLatitude = radiusCity.CenterLatitude,
                    NearLongitude = radiusCity.CenterLongitude,
                };
            }
        }

        IReadOnlyList<Guid>? expandedOrigin = null;
        if (filters.OriginRegionId.HasValue)
        {
            expandedOrigin = await geoReader.ExpandRegionHierarchyIdsAsync(filters.OriginRegionId.Value, ct);
        }

        IReadOnlyList<Guid>? expandedDest = null;
        if (filters.DestinationRegionId.HasValue)
        {
            expandedDest = await geoReader.ExpandRegionHierarchyIdsAsync(filters.DestinationRegionId.Value, ct);
        }

        var result = await searchQuery.SearchPublishedLoadsAsync(
            filters,
            expandedOrigin,
            expandedDest,
            visibilityResult.Value!,
            ct);
        return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>.Success(result);
    }

    private static string? NormalizeLocationVisibility(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "All";
        var trimmed = raw.Trim();
        if (string.Equals(trimmed, "All", StringComparison.OrdinalIgnoreCase)) return "All";
        if (string.Equals(trimmed, "PublicOnly", StringComparison.OrdinalIgnoreCase)) return "PublicOnly";
        if (string.Equals(trimmed, "PrivateOnly", StringComparison.OrdinalIgnoreCase)) return "PrivateOnly";
        return null;
    }

    private static string? NormalizeSortBy(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "newest";
        var trimmed = raw.Trim();
        if (string.Equals(trimmed, "newest", StringComparison.OrdinalIgnoreCase)) return "newest";
        if (string.Equals(trimmed, "pickupSoon", StringComparison.OrdinalIgnoreCase)) return "pickupSoon";
        if (string.Equals(trimmed, "pricePerKm", StringComparison.OrdinalIgnoreCase)) return "pricePerKm";
        return null;
    }

    public async Task<Result<MarketplaceLoadSummaryDto>> GetPublishedLoadDetailsAsync(
        Guid publishingCycleId,
        CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<MarketplaceLoadSummaryDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
        {
            return Result<MarketplaceLoadSummaryDto>.Failure(
                new DomainError("Marketplace.Search.FleetDriverForbidden", ErrorKind.Forbidden));
        }

        var visibilityResult = await ResolveVisibilityAsync(timeProvider.GetUtcNow(), ct);
        if (!visibilityResult.IsSuccess)
        {
            return Result<MarketplaceLoadSummaryDto>.Failure(visibilityResult.Error!);
        }

        var load = await searchQuery.GetPublishedLoadDetailsAsync(
            publishingCycleId,
            visibilityResult.Value!,
            ct);
        return load is null
            ? Result<MarketplaceLoadSummaryDto>.Failure(
                new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound))
            : Result<MarketplaceLoadSummaryDto>.Success(load);
    }

    private async Task<Result<MarketplaceSearchVisibilityContext>> ResolveVisibilityAsync(
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        if (actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin, HamoolaActorRoles.FinanceAdmin))
        {
            return Result<MarketplaceSearchVisibilityContext>.Success(
                new MarketplaceSearchVisibilityContext(null, IncludeAllDistributionPhases: true, nowUtc));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.IndependentDriver))
        {
            var providerAccountId = actor.AccountId ?? actor.ActorUserId!.Value;
            var memberNetworkOwnerIds = await networkMembershipReader.GetMemberNetworkOwnerIdsAsync(providerAccountId, ct);
            return Result<MarketplaceSearchVisibilityContext>.Success(
                new MarketplaceSearchVisibilityContext(
                    IndependentDriverAudiences,
                    IncludeAllDistributionPhases: false,
                    nowUtc,
                    actor.AccountId,
                    memberNetworkOwnerIds));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.PartnerDispatcher))
        {
            var providerAccountId = actor.AccountId ?? actor.ActorUserId!.Value;
            var memberNetworkOwnerIds = await networkMembershipReader.GetMemberNetworkOwnerIdsAsync(providerAccountId, ct);
            return Result<MarketplaceSearchVisibilityContext>.Success(
                new MarketplaceSearchVisibilityContext(
                    TransportPartnerAudiences,
                    IncludeAllDistributionPhases: false,
                    nowUtc,
                    actor.AccountId,
                    memberNetworkOwnerIds));
        }

        return Result<MarketplaceSearchVisibilityContext>.Failure(
            new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
    }
}
