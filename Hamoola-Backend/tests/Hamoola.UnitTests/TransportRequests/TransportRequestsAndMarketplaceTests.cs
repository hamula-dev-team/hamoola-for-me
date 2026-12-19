using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Domain.Outbox;
using Xunit;

namespace Hamoola.UnitTests.TransportRequests;

public sealed class TransportRequestsAndMarketplaceTests
{
    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 18, 1, 0, 0, TimeSpan.Zero);

    private sealed class StubGeoReader : IGeographyReferenceReader
    {
        private static readonly Guid YemenId = Guid.Parse("10000000-0000-0000-0000-000000000001");
        public static readonly Guid HadramautId = Guid.Parse("20000000-0000-0000-0000-000000000003");
        public static readonly Guid WadiahHubId = Guid.Parse("50000000-0000-0000-0000-000000000099");
        public static readonly Guid AdenRegionId = Guid.Parse("20000000-0000-0000-0000-000000000002");
        public static readonly Guid AdenCityId = Guid.Parse("30000000-0000-0000-0000-000000000002");

        public Task<GeoRegionSummary?> GetVerifiedRegionAsync(Guid regionId, CancellationToken ct = default)
        {
            if (regionId == HadramautId)
            {
                return Task.FromResult<GeoRegionSummary?>(new GeoRegionSummary(
                    HadramautId, YemenId, "YE", "اليمن", "Yemen", null, 1, "حضرموت", "Hadramaut", null, null));
            }
            if (regionId == AdenRegionId)
            {
                return Task.FromResult<GeoRegionSummary?>(new GeoRegionSummary(
                    AdenRegionId, YemenId, "YE", "اليمن", "Yemen", null, 1, "عدن", "Aden", null, null));
            }
            return Task.FromResult<GeoRegionSummary?>(null);
        }

        public Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default)
        {
            if (cityId == AdenCityId)
            {
                return Task.FromResult<GeoCitySummary?>(new GeoCitySummary(
                    AdenCityId, AdenRegionId, "City", "عدن", "Aden", 12.785497m, 45.018654m, false));
            }
            return Task.FromResult<GeoCitySummary?>(null);
        }

        public Task<GeoDistrictSummary?> GetVerifiedDistrictAsync(Guid districtId, CancellationToken ct = default)
            => Task.FromResult<GeoDistrictSummary?>(null);

        public Task<GeoLogisticsHubSummary?> GetVerifiedLogisticsHubAsync(Guid hubId, CancellationToken ct = default)
        {
            if (hubId == WadiahHubId)
            {
                return Task.FromResult<GeoLogisticsHubSummary?>(new GeoLogisticsHubSummary(
                    WadiahHubId, HadramautId, null, "BorderCrossing", "منفذ الوديعة", "Al Wadiah Border Crossing", 15.9650m, 47.0650m));
            }
            return Task.FromResult<GeoLogisticsHubSummary?>(null);
        }

        public Task<IReadOnlyList<Guid>> ExpandRegionHierarchyIdsAsync(Guid regionId, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<Guid>>([regionId]);

        public Task<bool> IsActiveCurrencyAsync(string currencyCode, CancellationToken ct = default)
            => Task.FromResult(currencyCode == "YER");

        public Task<bool> IsActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default)
            => Task.FromResult(true);

        public Task<bool> IsActiveTruckSpecAsync(Guid truckTypeId, Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default)
            => Task.FromResult(true);

        public Task<bool> IsActiveVehiclePresetAsync(Guid presetId, CancellationToken ct = default)
            => Task.FromResult(true);

        public Task<bool> IsActiveWeightUnitAsync(Guid unitId, CancellationToken ct = default)
            => Task.FromResult(true);
    }

    [Fact]
    public async Task LoadLocationResolver_AllowsLogisticsHubWithoutCity_AndPreservesSnapshotCoordinates()
    {
        var resolver = new LoadLocationResolver(new StubGeoReader());
        var loadId = Guid.CreateVersion7();

        var result = await resolver.ResolveStopsAsync(
            loadId,
            [
                new UpsertLoadLocationItem(
                    LocationType: "Pickup",
                    SequenceOrder: 1,
                    RegionId: StubGeoReader.AdenRegionId,
                    CityId: StubGeoReader.AdenCityId,
                    FacilityName: "Private Sender Warehouse"),
                new UpsertLoadLocationItem(
                    LocationType: "Dropoff",
                    SequenceOrder: 2,
                    RegionId: StubGeoReader.HadramautId,
                    CityId: null,
                    LogisticsHubId: StubGeoReader.WadiahHubId),
            ],
            CancellationToken.None);

        Assert.True(result.IsSuccess);
        var stops = result.Value!;
        Assert.Equal(2, stops.Count);
        Assert.Null(stops[1].Entity.CityId);
        Assert.Equal(StubGeoReader.WadiahHubId, stops[1].Entity.LogisticsHubId);
        Assert.Equal(15.965000m, stops[1].Entity.Latitude);
        Assert.Equal("منفذ الوديعة", stops[1].Snapshot.HubNameAr);
    }

    [Fact]
    public void MarketplaceSnapshotPayload_ExcludesPrivateFacilityNameAndUsesPublicHubName()
    {
        var cmd = new PublishLoadCycleCommand(
            LoadId: Guid.CreateVersion7(),
            OwnerAccountId: Guid.CreateVersion7(),
            PublishedByActorUserId: Guid.CreateVersion7(),
            PublicLoadNumber: "HML-26-000001",
            LoadSource: "ShipperLoad",
            BookingModel: "Spot",
            PrimaryCargoCategoryId: Guid.CreateVersion7(),
            CustomCargoCategoryName: null,
            EstimatedTotalWeightKg: 15000m,
            EstimatedTotalVolumeCbm: null,
            TruckTypeSelectionMode: "Standard",
            TruckTypeId: Guid.CreateVersion7(),
            CustomTruckSpecification: null,
            BodyTypeId: null,
            TrailerTypeId: null,
            RequiredTempMinC: null,
            RequiredTempMaxC: null,
            TempControlMode: null,
            RequiresSpecialPermit: false,
            PricingMode: "OpenBidding",
            FreightPriceAmount: null,
            LoadCurrency: "YER",
            Audience: "AllProviders",
            DistributionScope: "OpenMarketplaceOnly",
            BiddingDeadlineUtc: FixedNowUtc.AddDays(2),
            PickupWindowStartUtc: FixedNowUtc.AddHours(4),
            PickupWindowEndUtc: FixedNowUtc.AddHours(10),
            DeliveryDeadlineUtc: FixedNowUtc.AddDays(1),
            EstimatedDistanceKm: 420m,
            EstimatedDurationMinutes: null,
            StopCount: 2,
            Origin: new PublishedStopSnapshot(
                "Pickup", 1, Guid.Empty, "اليمن", "Yemen", StubGeoReader.HadramautId, "حضرموت", "Hadramaut",
                null, null, null, null, null, null, StubGeoReader.WadiahHubId, "BorderCrossing",
                "منفذ الوديعة", "Al Wadiah Border Crossing", null, null, null, null, null,
                15.9650m, 47.0650m, "SECRET-PRIVATE-WAREHOUSE", "Secret Alley 12"),
            Destination: new PublishedStopSnapshot(
                "Dropoff", 2, Guid.Empty, "اليمن", "Yemen", StubGeoReader.AdenRegionId, "عدن", "Aden",
                null, null, null, StubGeoReader.AdenCityId, "عدن", "Aden", null, null,
                null, null, null, null, null, null, null,
                12.785497m, 45.018654m, "PRIVATE-RECEIVER-DEPOT", "Depot Rd"),
            Stops: [],
            IdempotencyKey: null);

        var json = MarketplacePublishingCoordinator.BuildSnapshotPayloadJson(cmd, FixedNowUtc);

        Assert.Contains("منفذ الوديعة", json, StringComparison.Ordinal);
        Assert.DoesNotContain("SECRET-PRIVATE-WAREHOUSE", json, StringComparison.Ordinal);
        Assert.DoesNotContain("PRIVATE-RECEIVER-DEPOT", json, StringComparison.Ordinal);
    }

    [Fact]
    public void OutboxMessage_RetriesWithBackoff_ThenTransitionsToDeadLetterAtMaxAttempts()
    {
        var msg = OutboxMessage.CreatePending(
            "CustomLocationSuggestedV1",
            "Administration",
            "LOAD_PUBLISH",
            Guid.CreateVersion7(),
            "{}",
            FixedNowUtc,
            maxAttempts: 2);

        msg.MarkRetryOrDeadLetter("ERR_TEMP", "Transient timeout", FixedNowUtc.AddSeconds(1));
        Assert.Equal("RetryScheduled", msg.MessageStatus);
        Assert.Equal(1, msg.AttemptCount);
        Assert.NotNull(msg.NextRetryAtUtc);
        Assert.Null(msg.DeadLetteredAtUtc);

        msg.MarkRetryOrDeadLetter("ERR_PERM", "Downstream rejected", FixedNowUtc.AddSeconds(20));
        Assert.Equal("DeadLetter", msg.MessageStatus);
        Assert.Equal(2, msg.AttemptCount);
        Assert.Null(msg.NextRetryAtUtc);
        Assert.NotNull(msg.DeadLetteredAtUtc);
    }

    [Fact]
    public void PaginationMetaNormalize_CapsPageSizeAt100()
    {
        var (page, pageSize) = PaginationMeta.Normalize(0, 500);
        Assert.Equal(1, page);
        Assert.Equal(100, pageSize);
    }

    [Fact]
    public void LoadCreateDraft_IsolatesShipperVsOutboundSourceFields()
    {
        var load = Load.CreateDraft(Guid.CreateVersion7(), "ShipperLoad", "Spot", "key-1", FixedNowUtc);
        load.UpdateDraftDetails(
            shipperReferenceNumber: "SHP-100",
            externalClientName: "MustBeClearedForShipperLoad",
            externalClientReference: "MustAlsoClear",
            primaryCargoCategoryId: null,
            customCargoCategoryName: null,
            weightInputMode: "EstimatedTotalWeightAllowed",
            enteredWeightValue: 18m,
            preferredWeightUnitId: null,
            estimatedTotalWeightKg: 18000m,
            estimatedTotalVolumeCbm: null,
            pickupWindowStartUtc: FixedNowUtc.AddHours(2),
            pickupWindowEndUtc: FixedNowUtc.AddHours(6),
            deliveryDeadlineUtc: null,
            estimatedDistanceKm: 120m,
            truckTypeSelectionMode: "Standard",
            selectedPresetId: null,
            truckTypeId: null,
            customTruckSpecification: null,
            bodyTypeId: null,
            trailerTypeId: null,
            requiredTempMinC: null,
            requiredTempMaxC: null,
            tempControlMode: null,
            requiresSpecialPermit: false,
            handlingInstructions: null,
            declaredCargoValue: null,
            declaredCargoCurrencyCode: null,
            isNegotiable: true,
            freightPriceAmount: null,
            loadCurrency: "YER",
            FixedNowUtc.AddMinutes(1));

        Assert.Equal("SHP-100", load.ShipperReferenceNumber);
        Assert.Null(load.ExternalClientName);
        Assert.Null(load.ExternalClientReference);
        Assert.Equal(2, load.DraftVersion);
    }

    [Fact]
    public async Task LoadLocationResolver_AllowsExactPinWithRegionWithoutCity_AndRejectsWithoutCoords()
    {
        var resolver = new LoadLocationResolver(new StubGeoReader());
        var loadId = Guid.CreateVersion7();

        var validPinResult = await resolver.ResolveStopsAsync(
            loadId,
            [
                new UpsertLoadLocationItem(
                    LocationType: "Pickup",
                    SequenceOrder: 1,
                    RegionId: StubGeoReader.HadramautId,
                    CityId: null,
                    CustomCityName: "منطقة صناعية غير مدرجة",
                    Latitude: 15.950123m,
                    Longitude: 48.781234m,
                    CoordinatePrecision: "ExactPin",
                    FacilityName: "مستودع التجربة"),
                new UpsertLoadLocationItem(
                    LocationType: "Dropoff",
                    SequenceOrder: 2,
                    RegionId: StubGeoReader.AdenRegionId,
                    CityId: StubGeoReader.AdenCityId),
            ],
            CancellationToken.None);

        Assert.True(validPinResult.IsSuccess);
        Assert.Null(validPinResult.Value![0].Entity.CityId);
        Assert.Equal("ExactPin", validPinResult.Value![0].Entity.CoordinatePrecision);
        Assert.Equal("منطقة صناعية غير مدرجة", validPinResult.Value![0].Snapshot.CustomCityName);

        var missingPinResult = await resolver.ResolveStopsAsync(
            loadId,
            [
                new UpsertLoadLocationItem(
                    LocationType: "Pickup",
                    SequenceOrder: 1,
                    RegionId: StubGeoReader.HadramautId,
                    CityId: null),
                new UpsertLoadLocationItem(
                    LocationType: "Dropoff",
                    SequenceOrder: 2,
                    RegionId: StubGeoReader.AdenRegionId,
                    CityId: StubGeoReader.AdenCityId),
            ],
            CancellationToken.None);

        Assert.False(missingPinResult.IsSuccess);
        Assert.Equal("TransportRequests.Locations.CityOrHubRequired", missingPinResult.Error!.Code);
    }

    [Fact]
    public void LoadDraft_InitialCreateKeepsDraftVersion1_SoftDeletesCleanly_AndMapsFullDto()
    {
        var actorId = Guid.CreateVersion7();
        var presetId = Guid.CreateVersion7();
        var unitId = Guid.CreateVersion7();
        var cargoId = Guid.CreateVersion7();
        var load = Load.CreateDraft(actorId, "ShipperLoad", "Spot", "key-2", FixedNowUtc);

        load.UpdateDraftDetails(
            shipperReferenceNumber: "REF-99",
            externalClientName: null,
            externalClientReference: null,
            primaryCargoCategoryId: cargoId,
            customCargoCategoryName: null,
            weightInputMode: "EstimatedTotalWeightAllowed",
            enteredWeightValue: 12m,
            preferredWeightUnitId: unitId,
            estimatedTotalWeightKg: 12000m,
            estimatedTotalVolumeCbm: null,
            pickupWindowStartUtc: FixedNowUtc.AddHours(3),
            pickupWindowEndUtc: FixedNowUtc.AddHours(8),
            deliveryDeadlineUtc: FixedNowUtc.AddDays(2),
            estimatedDistanceKm: null,
            truckTypeSelectionMode: "Standard",
            selectedPresetId: presetId,
            truckTypeId: null,
            customTruckSpecification: null,
            bodyTypeId: null,
            trailerTypeId: null,
            requiredTempMinC: 2m,
            requiredTempMaxC: 6m,
            tempControlMode: "Continuous",
            requiresSpecialPermit: true,
            handlingInstructions: "Keep chilled",
            declaredCargoValue: 500000m,
            declaredCargoCurrencyCode: "YER",
            isNegotiable: true,
            freightPriceAmount: null,
            loadCurrency: "YER",
            nowUtc: FixedNowUtc,
            isInitialCreate: true);

        Assert.Equal(1, load.DraftVersion);
        var dto = Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts.LoadDraftsService.ToDto(load, []);
        Assert.Equal(presetId, dto.SelectedPresetId);
        Assert.Equal(unitId, dto.PreferredWeightUnitId);
        Assert.Equal(2m, dto.RequiredTempMinC);
        Assert.Equal("Continuous", dto.TempControlMode);
        Assert.True(dto.RequiresSpecialPermit);
        Assert.Equal("YER", dto.LoadCurrency);
        Assert.False(dto.IsReadyToPublish);

        load.SoftDeleteDraft(actorId, "No longer needed", FixedNowUtc.AddMinutes(5));
        Assert.True(load.IsDeleted);
        Assert.Equal(actorId, load.DeletedByActorUserId);
        Assert.NotNull(load.DeletedAtUtc);
    }
}
