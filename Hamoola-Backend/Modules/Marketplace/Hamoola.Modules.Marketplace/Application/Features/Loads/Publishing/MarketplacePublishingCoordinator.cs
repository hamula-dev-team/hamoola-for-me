using System.Text.Encodings.Web;
using System.Text.Json;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;

/// <summary>
/// Implements <see cref="ILoadPublishingCoordinator"/> to atomically create an active publishing cycle
/// and freeze its immutable geographical snapshot (including Logistics Hubs, Regions, Cities, and Districts)
/// alongside a physically separated Fail-Closed <see cref="LoadPublicSearchIndex"/> row.
/// </summary>
internal sealed class MarketplacePublishingCoordinator(
    IMarketplaceDbContext db,
    TimeProvider timeProvider,
    IGeographyReferenceReader? geoReader = null,
    IFinanceEscrowGateway? escrowGateway = null) : ILoadPublishingCoordinator
{
    private static readonly string[] AllowedPricingModes = ["OpenBidding", "FixedPriceInstantBook"];
    private static readonly string[] AllowedAudiences = ["AllProviders", "IndependentDriversOnly", "TransportPartnersOnly"];
    private static readonly string[] AllowedScopes = ["OpenMarketplaceOnly", "PrivateNetworkOnly", "NetworkThenMarketplace"];

    public async Task<Result<PublishLoadCycleResult>> PublishCycleAsync(
        PublishLoadCycleCommand command,
        CancellationToken ct = default)
    {
        if (!AllowedPricingModes.Contains(command.PricingMode)
            || !AllowedAudiences.Contains(command.Audience)
            || !AllowedScopes.Contains(command.DistributionScope))
        {
            return Result<PublishLoadCycleResult>.Failure(
                new DomainError("Marketplace.Publishing.InvalidPolicyOption", ErrorKind.Validation));
        }

        if (command.PricingMode == "FixedPriceInstantBook" && command.RequirePreHoldOnInstantBookPublish && escrowGateway is null)
        {
            return Result<PublishLoadCycleResult>.Failure(
                new DomainError("Marketplace.Publishing.PreHoldRequired", ErrorKind.Unprocessable));
        }

        var originHasExactPin = command.Origin.Latitude is >= -90m and <= 90m
            && command.Origin.Longitude is >= -180m and <= 180m
            && (string.IsNullOrWhiteSpace(command.Origin.CoordinatePrecision)
                || string.Equals(command.Origin.CoordinatePrecision, "ExactPin", StringComparison.Ordinal));
        if (command.Origin.CityId is null
            && command.Origin.LogisticsHubId is null
            && (command.Origin.RegionId is null || command.Origin.RegionId == Guid.Empty)
            && !originHasExactPin)
        {
            return Result<PublishLoadCycleResult>.Failure(
                new DomainError("Marketplace.Publishing.OriginCityOrHubRequired", ErrorKind.Unprocessable));
        }

        var destHasExactPin = command.Destination.Latitude is >= -90m and <= 90m
            && command.Destination.Longitude is >= -180m and <= 180m
            && (string.IsNullOrWhiteSpace(command.Destination.CoordinatePrecision)
                || string.Equals(command.Destination.CoordinatePrecision, "ExactPin", StringComparison.Ordinal));
        if (command.Destination.CityId is null
            && command.Destination.LogisticsHubId is null
            && (command.Destination.RegionId is null || command.Destination.RegionId == Guid.Empty)
            && !destHasExactPin)
        {
            return Result<PublishLoadCycleResult>.Failure(
                new DomainError("Marketplace.Publishing.DestinationCityOrHubRequired", ErrorKind.Unprocessable));
        }

        if (!string.IsNullOrWhiteSpace(command.IdempotencyKey))
        {
            var idempotent = await db.LoadPublishingCycles
                .AsNoTracking()
                .FirstOrDefaultAsync(
                    c => c.OwnerAccountId == command.OwnerAccountId
                      && c.IdempotencyKey == command.IdempotencyKey.Trim(),
                    ct);
            if (idempotent is not null)
            {
                return Result<PublishLoadCycleResult>.Success(new PublishLoadCycleResult(
                    idempotent.PublishingCycleId,
                    idempotent.CycleNumber,
                    idempotent.PublishedAtUtc));
            }
        }

        var activeExists = await db.LoadPublishingCycles
            .AsNoTracking()
            .AnyAsync(c => c.LoadId == command.LoadId
                        && (c.CycleStatus == "Published" || c.CycleStatus == "Suspended"), ct);
        if (activeExists)
        {
            return Result<PublishLoadCycleResult>.Failure(
                new DomainError("Marketplace.Publishing.ActiveCycleAlreadyExists", ErrorKind.Conflict));
        }

        var maxCycleNumber = await db.LoadPublishingCycles
            .AsNoTracking()
            .Where(c => c.LoadId == command.LoadId)
            .Select(c => (int?)c.CycleNumber)
            .MaxAsync(ct) ?? 0;

        return await CreateAndPersistCycleAsync(command, maxCycleNumber + 1, ct);
    }

    internal async Task<Result<PublishLoadCycleResult>> CreateAndPersistCycleAsync(
        PublishLoadCycleCommand command,
        int cycleNumber,
        CancellationToken ct)
    {
        var nowUtc = timeProvider.GetUtcNow();
        DateTimeOffset? deadline = command.PricingMode == "OpenBidding"
            ? (command.BiddingDeadlineUtc ?? nowUtc.AddDays(3))
            : null;

        var cycle = LoadPublishingCycle.CreateOpenMarket(
            command.LoadId,
            command.OwnerAccountId,
            command.PublishedByActorUserId,
            cycleNumber,
            command.PricingMode,
            command.Audience,
            command.DistributionScope,
            deadline,
            preHoldOperationId: null,
            command.IdempotencyKey,
            nowUtc,
            command.SettingsVersionSnapshot,
            command.OwnerCommissionRateSnapshot,
            command.ProviderCommissionRateSnapshot,
            command.DefaultNetworkPhaseMinutes);

        Guid? createdPreHoldId = null;
        if (command.PricingMode == "FixedPriceInstantBook" && command.RequirePreHoldOnInstantBookPublish)
        {
            if (escrowGateway is null)
            {
                return Result<PublishLoadCycleResult>.Failure(
                    new DomainError("Marketplace.Publishing.PreHoldRequired", ErrorKind.Unprocessable));
            }

            if (command.FreightPriceAmount is null or <= 0m || string.IsNullOrWhiteSpace(command.LoadCurrency))
            {
                return Result<PublishLoadCycleResult>.Failure(
                    new DomainError("Marketplace.Awards.FixedPriceMissing", ErrorKind.Unprocessable));
            }

            var freight = command.FreightPriceAmount.Value;
            var ownerFee = decimal.Round(freight * command.OwnerCommissionRateSnapshot, 2, MidpointRounding.AwayFromZero);
            var providerFee = decimal.Round(freight * command.ProviderCommissionRateSnapshot, 2, MidpointRounding.AwayFromZero);
            var preHoldIdemKey = string.IsNullOrWhiteSpace(command.IdempotencyKey)
                ? $"prehold:{command.LoadId:N}:c{cycleNumber}"
                : $"prehold:{command.IdempotencyKey.Trim()}";

            var preHoldRes = await escrowGateway.CreatePublishPreHoldAsync(new CreatePublishPreHoldCommand(
                LoadId: command.LoadId,
                PublishingCycleId: cycle.PublishingCycleId,
                OwnerAccountId: command.OwnerAccountId,
                ConfirmedByActorUserId: command.PublishedByActorUserId,
                CurrencyCode: command.LoadCurrency,
                FreightAmount: freight,
                OwnerFeeAmount: ownerFee,
                ProviderCommissionAmount: providerFee,
                SettingsSnapshotVersion: command.SettingsVersionSnapshot,
                OwnerCommissionRateSnapshot: command.OwnerCommissionRateSnapshot,
                ProviderCommissionRateSnapshot: command.ProviderCommissionRateSnapshot,
                IdempotencyKey: preHoldIdemKey), ct);

            if (!preHoldRes.IsSuccess)
            {
                return Result<PublishLoadCycleResult>.Failure(preHoldRes.Error!);
            }

            createdPreHoldId = preHoldRes.Value!.EscrowOperationId;
            cycle = LoadPublishingCycle.CreateOpenMarket(
                command.LoadId,
                command.OwnerAccountId,
                command.PublishedByActorUserId,
                cycleNumber,
                command.PricingMode,
                command.Audience,
                command.DistributionScope,
                deadline,
                preHoldOperationId: createdPreHoldId,
                command.IdempotencyKey,
                nowUtc,
                command.SettingsVersionSnapshot,
                command.OwnerCommissionRateSnapshot,
                command.ProviderCommissionRateSnapshot,
                command.DefaultNetworkPhaseMinutes);
        }

        var snapshotPayloadJson = BuildSnapshotPayloadJson(command, cycle.PublishedAtUtc);

        var snapshot = LoadPublishingSnapshot.Create(
            cycle.PublishingCycleId,
            command.LoadId,
            command.PublicLoadNumber,
            command.LoadSource,
            command.BookingModel,
            command.PrimaryCargoCategoryId,
            command.CustomCargoCategoryName,
            command.EstimatedTotalWeightKg,
            command.EstimatedTotalVolumeCbm,
            command.TruckTypeSelectionMode,
            command.TruckTypeId,
            command.CustomTruckSpecification,
            command.BodyTypeId,
            command.TrailerTypeId,
            command.RequiredTempMinC,
            command.RequiredTempMaxC,
            command.TempControlMode,
            command.RequiresSpecialPermit,
            command.FreightPriceAmount,
            command.LoadCurrency,
            command.Origin.RegionId,
            command.Origin.CityId,
            command.Origin.LogisticsHubId,
            command.Origin.DistrictId,
            command.Origin.Latitude,
            command.Origin.Longitude,
            command.Destination.RegionId,
            command.Destination.CityId,
            command.Destination.LogisticsHubId,
            command.Destination.DistrictId,
            command.StopCount,
            command.PickupWindowStartUtc,
            command.PickupWindowEndUtc,
            command.DeliveryDeadlineUtc,
            command.EstimatedDistanceKm,
            command.EstimatedDurationMinutes,
            snapshotPayloadJson,
            nowUtc,
            command.Origin.LogisticsHubAccessPointId,
            command.Destination.LogisticsHubAccessPointId);

        var originAnchor = await ResolvePublicAnchorAsync(command.Origin, ct);
        var destAnchor = await ResolvePublicAnchorAsync(command.Destination, ct);
        var publicSearchIndex = LoadPublicSearchIndex.Create(
            cycle.PublishingCycleId,
            originAnchor.Source,
            originAnchor.Latitude,
            originAnchor.Longitude,
            destAnchor.Source,
            destAnchor.Latitude,
            destAnchor.Longitude,
            nowUtc);

        db.LoadPublishingCycles.Add(cycle);
        db.LoadPublishingSnapshots.Add(snapshot);
        db.LoadPublicSearchIndices.Add(publicSearchIndex);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch
        {
            if (createdPreHoldId.HasValue && escrowGateway is not null)
            {
                await escrowGateway.ReleasePublishPreHoldAsync(new ReleasePublishPreHoldCommand(
                    createdPreHoldId.Value,
                    command.PublishedByActorUserId,
                    "Automatic release after publishing cycle persistence failure."), CancellationToken.None);
            }
            throw;
        }

        return Result<PublishLoadCycleResult>.Success(new PublishLoadCycleResult(
            cycle.PublishingCycleId,
            cycle.CycleNumber,
            cycle.PublishedAtUtc));
    }

    private async Task<(string Source, decimal? Latitude, decimal? Longitude)> ResolvePublicAnchorAsync(
        PublishedStopSnapshot stop,
        CancellationToken ct)
    {
        // Fail-Closed: without an authoritative geography reader or when custom fallback text is present,
        // never promote a stop to a public anchor. Never read stop.Latitude / stop.Longitude here.
        if (geoReader is null || !string.IsNullOrWhiteSpace(stop.CustomCityName))
        {
            return (LoadPublicSearchIndex.AnchorNone, null, null);
        }

        if (stop.LogisticsHubId is Guid hubId)
        {
            var hub = await geoReader.GetVerifiedLogisticsHubAsync(hubId, ct);
            if (hub is not null)
            {
                return (LoadPublicSearchIndex.AnchorVerifiedLogisticsHub, hub.CenterLatitude, hub.CenterLongitude);
            }
        }

        if (stop.CityId is Guid cityId)
        {
            var city = await geoReader.GetVerifiedCityAsync(cityId, ct);
            if (city is not null && !city.IsOtherOption)
            {
                return (LoadPublicSearchIndex.AnchorVerifiedCity, city.CenterLatitude, city.CenterLongitude);
            }
        }

        return (LoadPublicSearchIndex.AnchorNone, null, null);
    }

    private static readonly JsonSerializerOptions SnapshotJsonOptions = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    /// <summary>
    /// Serializes immutable geographic &amp; facility context at publish time while withholding
    /// private shipper facility contact details from the public pre-escrow snapshot.
    /// </summary>
    internal static string BuildSnapshotPayloadJson(PublishLoadCycleCommand cmd, DateTimeOffset publishedAtUtc)
    {
        var payload = new
        {
            version = 1,
            publishedAtUtc,
            origin = SerializeStopForMarket(cmd.Origin),
            destination = SerializeStopForMarket(cmd.Destination),
            stops = cmd.Stops.Select(SerializeStopForMarket),
            items = (cmd.Items ?? []).Select(i => new
            {
                itemOrder = i.ItemOrder,
                itemDescription = i.ItemDescription,
                quantity = i.Quantity,
                packagingUnitCode = i.PackagingUnitCode,
                customPackagingUnitName = i.CustomPackagingUnitName,
                unitWeightKg = i.UnitWeightKg,
                totalItemWeightKg = i.TotalItemWeightKg,
                unitVolumeCbm = i.UnitVolumeCbm,
                isStackable = i.IsStackable,
                cargoItemTypeId = i.CargoItemTypeId,
                cargoItemTypeCode = i.CargoItemTypeCode,
                cargoItemTypeNameAr = i.CargoItemTypeNameAr,
                cargoItemTypeNameEn = i.CargoItemTypeNameEn,
                hsCodePrefix = i.HsCodePrefix,
                requiresSpecialHandlingNotice = i.RequiresSpecialHandlingNotice,
            }),
            cargoPhotos = (cmd.CargoPhotos ?? []).Select(p => new
            {
                attachmentId = p.AttachmentId,
                displayOrder = p.DisplayOrder,
                mimeType = p.MimeType,
            }),
            handlingRequirements = (cmd.HandlingRequirements ?? []).Select(h => new
            {
                requirementId = h.RequirementId,
                code = h.Code,
                nameAr = h.NameAr,
                nameEn = h.NameEn,
                isMandatory = h.IsMandatory,
            }),
        };
        return JsonSerializer.Serialize(payload, SnapshotJsonOptions);
    }

    private static object SerializeStopForMarket(PublishedStopSnapshot s) => new
    {
        locationType = s.LocationType,
        sequenceOrder = s.SequenceOrder,
        countryId = s.CountryId,
        countryNameAr = s.CountryNameAr,
        countryNameEn = s.CountryNameEn,
        regionId = s.RegionId,
        regionNameAr = s.RegionNameAr,
        regionNameEn = s.RegionNameEn,
        parentRegionId = s.ParentRegionId,
        parentRegionNameAr = s.ParentRegionNameAr,
        parentRegionNameEn = s.ParentRegionNameEn,
        cityId = s.CityId,
        cityNameAr = s.CityNameAr,
        cityNameEn = s.CityNameEn,
        logisticsHubId = s.LogisticsHubId,
        hubKind = s.HubKind,
        hubNameAr = s.HubNameAr,
        hubNameEn = s.HubNameEn,
        logisticsHubAccessPointId = s.LogisticsHubAccessPointId,
        accessPointKind = s.AccessPointKind,
        accessPointNameAr = s.AccessPointNameAr,
        accessPointNameEn = s.AccessPointNameEn,
        districtId = s.DistrictId,
        districtNameAr = s.DistrictNameAr,
        districtNameEn = s.DistrictNameEn,
        customCityName = s.CustomCityName,
        customDistrictName = s.CustomDistrictName,
        latitude = s.Latitude,
        longitude = s.Longitude,
        coordinatePrecision = s.CoordinatePrecision,
        // Public shared hub/city/custom-fallback identity is visible in market; private warehouse facility_name only post-escrow
        publicDisplayNameAr = s.HubNameAr ?? s.CustomCityName ?? s.CityNameAr ?? s.RegionNameAr ?? "نقطة محددة على الخريطة",
        publicDisplayNameEn = s.HubNameEn ?? s.CustomCityName ?? s.CityNameEn ?? s.RegionNameEn ?? "Exact Map Pin",
    };
}
