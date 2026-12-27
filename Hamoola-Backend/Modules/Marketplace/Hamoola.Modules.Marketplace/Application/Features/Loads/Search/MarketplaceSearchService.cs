using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Marketplace.Application.Abstractions;

namespace Hamoola.Modules.Marketplace.Application.Features.Loads.Search;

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
    Guid? TrailerTypeId = null);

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
    IReadOnlyList<MarketplacePublicItemSummaryDto>? ItemSummaries = null);

/// <summary>Public route information resolved from verified catalog entries only.</summary>
public sealed record MarketplacePublicStopDto(int SequenceOrder, string LocationType, string DisplayAr, string DisplayEn);

/// <summary>Executes paginated PostgreSQL + PostGIS Marketplace search across regions (L1->L2), cities, hubs, and spatial radius.</summary>
internal sealed class MarketplaceSearchService(
    ICurrentActorContext actor,
    IGeographyReferenceReader geoReader,
    IMarketplaceSearchQuery searchQuery,
    INetworkMembershipReader networkMembershipReader,
    TimeProvider timeProvider)
{
    private static readonly string[] IndependentDriverAudiences = ["AllProviders", "IndependentDriversOnly"];
    private static readonly string[] TransportPartnerAudiences = ["AllProviders", "TransportPartnersOnly"];
    private static readonly decimal[] SupportedRadiusKm = [25m, 50m, 100m, 250m, 500m];

    public async Task<Result<(IReadOnlyList<MarketplaceLoadSummaryDto> Items, PaginationMeta Meta)>> SearchAsync(
        MarketplaceSearchFilters filters,
        CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Marketplace.Search.FleetDriverForbidden", ErrorKind.Forbidden));
        }

        var visibilityResult = await ResolveVisibilityAsync(timeProvider.GetUtcNow(), ct);
        if (!visibilityResult.IsSuccess)
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, PaginationMeta)>.Failure(visibilityResult.Error!);
        }

        if (filters.NearLatitude.HasValue ^ filters.NearLongitude.HasValue)
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Marketplace.Search.CoordinatePairRequired", ErrorKind.Validation));
        }

        if (filters.NearLatitude.HasValue && (filters.NearLatitude.Value is < -90m or > 90m || filters.NearLongitude!.Value is < -180m or > 180m))
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Marketplace.Search.InvalidCoordinates", ErrorKind.Validation));
        }

        if (filters.RadiusKm.HasValue && !SupportedRadiusKm.Contains(filters.RadiusKm.Value))
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Marketplace.Search.InvalidRadiusKm", ErrorKind.Validation));
        }

        var hasRawPoint = filters.NearLatitude.HasValue && filters.NearLongitude.HasValue;
        if (filters.RadiusKm.HasValue && !filters.RadiusCityId.HasValue && !hasRawPoint)
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Marketplace.Search.RadiusCityRequired", ErrorKind.Validation));
        }

        if (filters.RadiusCityId.HasValue && !filters.RadiusKm.HasValue)
        {
            return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, PaginationMeta)>.Failure(
                new DomainError("Marketplace.Search.RadiusCityRequired", ErrorKind.Validation));
        }

        if (filters.RadiusCityId is Guid radiusCityId)
        {
            var radiusCity = await geoReader.GetVerifiedCityAsync(radiusCityId, ct);
            if (radiusCity is null || radiusCity.IsOtherOption)
            {
                return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, PaginationMeta)>.Failure(
                    new DomainError("Marketplace.Search.RadiusCityInvalid", ErrorKind.Validation));
            }

            filters = filters with
            {
                NearLatitude = radiusCity.CenterLatitude,
                NearLongitude = radiusCity.CenterLongitude,
            };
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
        return Result<(IReadOnlyList<MarketplaceLoadSummaryDto>, PaginationMeta)>.Success(result);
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
