using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Identity;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence.Queries;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Domain.Outbox;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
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
        public static readonly Guid CartonUnitId = Guid.Parse("52000000-0000-0000-0000-000000000001");
        public static readonly Guid OtherUnitId = Guid.Parse("52000000-0000-0000-0000-000000000099");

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

        public Task<GeoLogisticsHubAccessPointSummary?> GetVerifiedLogisticsHubAccessPointAsync(Guid accessPointId, CancellationToken ct = default)
            => Task.FromResult<GeoLogisticsHubAccessPointSummary?>(null);

        public Task<IReadOnlyList<Guid>> ExpandRegionHierarchyIdsAsync(Guid regionId, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<Guid>>([regionId]);

        public Task<bool> IsActiveCurrencyAsync(string currencyCode, CancellationToken ct = default)
            => Task.FromResult(currencyCode == "YER");

        public Task<bool> IsActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default)
            => Task.FromResult(true);

        public Task<CatalogCargoCategorySummary?> GetActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default)
            => Task.FromResult<CatalogCargoCategorySummary?>(
                new CatalogCargoCategorySummary(categoryId, "FOOD", false, false));
        public Task<CatalogCargoItemTypeSummary?> GetActiveCargoItemTypeAsync(Guid itemTypeId, CancellationToken ct = default)
            => Task.FromResult<CatalogCargoItemTypeSummary?>(null);
        public Task<bool> IsActiveCargoItemTypeForCategoryAsync(Guid itemTypeId, Guid categoryId, bool commercialEligible, CancellationToken ct = default)
            => Task.FromResult(true);
        public Task<bool> IsCargoCategoryEligibleAsync(Guid categoryId, bool commercialEligible, CancellationToken ct = default)
            => Task.FromResult(true);

        public Task<bool> IsActiveTruckSpecAsync(Guid truckTypeId, Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default)
            => Task.FromResult(true);
        public Task<bool> DoesTruckSpecRequireTemperatureAsync(Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default)
            => Task.FromResult(false);
        public Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetActiveHandlingRequirementsAsync(IReadOnlyCollection<Guid> requirementIds, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<CatalogHandlingRequirementSummary>>([]);
        public Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetMandatoryHandlingRequirementsForSpecAsync(Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<CatalogHandlingRequirementSummary>>([]);

        public Task<bool> IsActiveVehiclePresetAsync(Guid presetId, CancellationToken ct = default)
            => Task.FromResult(true);

        public Task<bool> IsActiveWeightUnitAsync(Guid unitId, CancellationToken ct = default)
            => Task.FromResult(true);

        public Task<CatalogPackagingUnitSummary?> GetActivePackagingUnitAsync(Guid packagingUnitId, CancellationToken ct = default)
        {
            if (packagingUnitId == CartonUnitId)
            {
                return Task.FromResult<CatalogPackagingUnitSummary?>(
                    new CatalogPackagingUnitSummary(CartonUnitId, "CARTON", false, true));
            }
            if (packagingUnitId == OtherUnitId)
            {
                return Task.FromResult<CatalogPackagingUnitSummary?>(
                    new CatalogPackagingUnitSummary(OtherUnitId, "OTHER", true, true));
            }
            return Task.FromResult<CatalogPackagingUnitSummary?>(null);
        }

        public Task<CatalogDocumentTypeSummary?> GetActiveDocumentTypeAsync(Guid documentTypeId, CancellationToken ct = default)
            => Task.FromResult<CatalogDocumentTypeSummary?>(
                new CatalogDocumentTypeSummary(documentTypeId, "DISPATCH_ORDER", false, true));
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
        var dto = Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts.LoadDraftsService.ToDto(load, [], []);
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

    [Fact]
    public async Task LoadItemsProcessor_ValidatesPackagingOther_Dimensions_AndAggregatesWeightsAndVolumes()
    {
        var loadId = Guid.CreateVersion7();
        var processor = new LoadItemsProcessor(new StubGeoReader());

        var badOther = await processor.BuildValidatedItemsAsync(
            loadId,
            [new UpsertLoadItemRequest(1, ItemDescription: "Bulk liquid", Quantity: 2m, PackagingUnitId: StubGeoReader.OtherUnitId)],
            [],
            30,
            CancellationToken.None);
        Assert.False(badOther.IsSuccess);
        Assert.Equal("TransportRequests.Loads.CustomPackagingNameRequired", badOther.Error!.Code);

        var partialDims = await processor.BuildValidatedItemsAsync(
            loadId,
            [new UpsertLoadItemRequest(1, ItemDescription: "Box", Quantity: 1m, PackagingUnitId: StubGeoReader.CartonUnitId, LengthCm: 100m, WidthCm: 50m)],
            [],
            30,
            CancellationToken.None);
        Assert.False(partialDims.IsSuccess);
        Assert.Equal("TransportRequests.Loads.InvalidItemDimensions", partialDims.Error!.Code);

        var valid = await processor.BuildValidatedItemsAsync(
            loadId,
            [
                new UpsertLoadItemRequest(1, ItemDescription: "Cartons", Quantity: 10m, PackagingUnitId: StubGeoReader.CartonUnitId, UnitWeightKg: 12.5m, LengthCm: 100m, WidthCm: 50m, HeightCm: 40m, IsStackable: false),
                new UpsertLoadItemRequest(2, ItemDescription: "Drums", Quantity: 2m, PackagingUnitId: StubGeoReader.OtherUnitId, CustomPackagingUnitName: "Plastic Drum 200L", UnitWeightKg: 200m),
            ],
            [],
            30,
            CancellationToken.None);

        Assert.True(valid.IsSuccess);
        var items = valid.Value!;
        Assert.Equal(125.00m, items[0].TotalItemWeightKg);
        Assert.Equal(0.2000m, items[0].UnitVolumeCbm);
        Assert.False(items[0].IsStackable);
        Assert.Equal(400.00m, items[1].TotalItemWeightKg);

        var (totalKg, totalCbm) = LoadItemsProcessor.ComputeAggregates(items);
        Assert.Equal(525.00m, totalKg);
        Assert.Equal(2.000m, totalCbm);
    }

    [Fact]
    public void IsReadyToPublish_RequiresAtLeastOneCompleteItem_AndRespectsItemizedWeightMode()
    {
        var actorId = Guid.CreateVersion7();
        var load = Load.CreateDraft(actorId, "ShipperLoad", "Spot", null, FixedNowUtc);
        load.UpdateDraftDetails(
            null, null, null, Guid.CreateVersion7(), null,
            "ItemizedWeightRequired", 500m, Guid.CreateVersion7(), 500m, null,
            FixedNowUtc.AddHours(2), FixedNowUtc.AddHours(6), null, null,
            "Standard", null, null, null, null, null,
            null, null, null, false, null, null, null, true, null, "YER",
            FixedNowUtc, isInitialCreate: true);

        var stops = new List<LoadLocation>
        {
            LoadLocation.Create(load.LoadId, "Pickup", 1, Guid.CreateVersion7(), Guid.CreateVersion7(), null, null, null, null, 12.78m, 45.01m, "ExactPin", null, null, null, null, null, null, null),
            LoadLocation.Create(load.LoadId, "Dropoff", 2, Guid.CreateVersion7(), Guid.CreateVersion7(), null, null, null, null, 15.36m, 44.19m, "ExactPin", null, null, null, null, null, null, null),
        };

        // Missing items -> NOT ready
        Assert.False(Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts.LoadDraftsService.IsReadyToPublish(load, stops, []));

        // Item without weight under ItemizedWeightRequired -> NOT ready
        var itemNoWeight = LoadItem.Create(load.LoadId, 1, null, null, "Boxes", 5m, StubGeoReader.CartonUnitId, null, null, null, null, null, null, true, null);
        Assert.False(Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts.LoadDraftsService.IsReadyToPublish(load, stops, [itemNoWeight]));

        // Item with weight + ApplyItemAggregates -> ready
        var itemWithWeight = LoadItem.Create(load.LoadId, 1, null, null, "Boxes", 5m, StubGeoReader.CartonUnitId, null, 10m, null, null, null, null, true, null);
        var (kg, vol) = LoadItemsProcessor.ComputeAggregates([itemWithWeight]);
        load.ApplyItemAggregates(kg, vol);
        Assert.Equal(50.00m, load.EstimatedTotalWeightKg);
        Assert.Null(load.EnteredWeightValue);
        Assert.True(Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts.LoadDraftsService.IsReadyToPublish(load, stops, [itemWithWeight]));
    }

    [Fact]
    public void FileSignatureValidator_EnforcesMagicBytes_AndIsReadyToPublishRespectsIsPhotoRequired()
    {
        var fakeExe = "MZ\x90\x00"u8.ToArray();
        var spoofed = FileSignatureValidator.Validate("CargoPhoto", "cargo.jpg", fakeExe);
        Assert.False(spoofed.IsSuccess);
        Assert.Equal("TransportRequests.Loads.InvalidFileSignature", spoofed.Error!.Code);

        var pdfBytes = "%PDF-1.7\n1 0 obj\n"u8.ToArray();
        var pdfAsPhoto = FileSignatureValidator.Validate("CargoPhoto", "doc.pdf", pdfBytes);
        Assert.False(pdfAsPhoto.IsSuccess);
        Assert.Equal("TransportRequests.Loads.UnsupportedAttachmentFormat", pdfAsPhoto.Error!.Code);

        var pdfAsDoc = FileSignatureValidator.Validate("SupportingDocument", "../gate_pass.pdf", pdfBytes);
        Assert.True(pdfAsDoc.IsSuccess);
        Assert.Equal("application/pdf", pdfAsDoc.Value!.MimeType);
        Assert.Equal("gate_pass.pdf", pdfAsDoc.Value.SafeFileName);

        var pngBytes = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00 };
        var pngAsPhoto = FileSignatureValidator.Validate("CargoPhoto", "cargo.png", pngBytes);
        Assert.True(pngAsPhoto.IsSuccess);
        Assert.Equal("image/png", pngAsPhoto.Value!.MimeType);

        var actorId = Guid.CreateVersion7();
        var load = Load.CreateDraft(actorId, "ShipperLoad", "Spot", null, FixedNowUtc);
        load.UpdateDraftDetails(
            null, null, null, Guid.CreateVersion7(), null,
            "EstimatedTotalWeightAllowed", 500m, Guid.CreateVersion7(), 500m, null,
            FixedNowUtc.AddHours(2), FixedNowUtc.AddHours(6), null, null,
            "Standard", null, null, null, null, null,
            null, null, null, false, null, null, null, true, null, "YER",
            FixedNowUtc, isInitialCreate: true);

        var stops = new List<LoadLocation>
        {
            LoadLocation.Create(load.LoadId, "Pickup", 1, Guid.CreateVersion7(), Guid.CreateVersion7(), null, null, null, null, 12.78m, 45.01m, "ExactPin", null, null, null, null, null, null, null),
            LoadLocation.Create(load.LoadId, "Dropoff", 2, Guid.CreateVersion7(), Guid.CreateVersion7(), null, null, null, null, 15.36m, 44.19m, "ExactPin", null, null, null, null, null, null, null),
        };
        var item = LoadItem.Create(load.LoadId, 1, null, null, "Furniture", 2m, StubGeoReader.CartonUnitId, null, null, null, null, null, null, true, null);

        // When IsPhotoRequired = true and no CargoPhoto exists -> NOT ready
        Assert.False(Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts.LoadDraftsService.IsReadyToPublish(load, stops, [item], [], isPhotoRequired: true));

        var photo = LoadAttachment.CreateUploadedClean(
            Guid.CreateVersion7(), load.LoadId, actorId, "CargoPhoto", null, null, 1,
            "cargo.png", "image/png", "png", 1024, new string('a', 64), "local-dev-vault", "k/p.png", FixedNowUtc);
        Assert.True(Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts.LoadDraftsService.IsReadyToPublish(load, stops, [item], [photo], isPhotoRequired: true));

        var initialDraftVersion = load.DraftVersion;
        load.BumpDraftUpdated(FixedNowUtc.AddMinutes(5));
        Assert.Equal(initialDraftVersion + 1, load.DraftVersion);

        var attachmentDto = Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments.LoadAttachmentsService.ToDto(photo, load);
        Assert.Equal(load.DraftVersion, attachmentDto.LoadDraftVersion);
        Assert.Equal(load.RowVersion.ToString(), attachmentDto.LoadRowVersion);

        var deleteDto = new Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared.AttachmentDeletionResultDto(
            true,
            load.RowVersion.ToString(),
            load.DraftVersion);
        Assert.True(deleteDto.Deleted);
        Assert.Equal(load.DraftVersion, deleteDto.LoadDraftVersion);
    }

    private sealed class StubActor(bool isAuth, Guid? userId, string role) : ICurrentActorContext
    {
        public bool IsAuthenticated => isAuth;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => userId;
        public string ActorRole => role;
        public bool IsInAnyRole(params string[] allowedRoles)
            => allowedRoles.Contains(role, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class StubTime(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private sealed class CapturingSearchQuery : IMarketplaceSearchQuery
    {
        public MarketplaceSearchVisibilityContext? LastVisibility { get; private set; }
        public MarketplaceSearchFilters? LastFilters { get; private set; }
        public Guid? LastDetailsCycleId { get; private set; }
        public MarketplaceLoadSummaryDto? LoadDetails { get; set; }

        public Task<(IReadOnlyList<MarketplaceLoadSummaryDto> Items, MarketplaceSearchPaginationMeta Meta)> SearchPublishedLoadsAsync(
            MarketplaceSearchFilters filters,
            IReadOnlyList<Guid>? expandedOriginRegionIds,
            IReadOnlyList<Guid>? expandedDestRegionIds,
            MarketplaceSearchVisibilityContext visibility,
            CancellationToken ct)
        {
            LastVisibility = visibility;
            LastFilters = filters;
            return Task.FromResult<(IReadOnlyList<MarketplaceLoadSummaryDto>, MarketplaceSearchPaginationMeta)>(
                ([], new MarketplaceSearchPaginationMeta(1, 20, 0, false)));
        }

        public Task<MarketplaceLoadSummaryDto?> GetPublishedLoadDetailsAsync(
            Guid publishingCycleId,
            MarketplaceSearchVisibilityContext visibility,
            CancellationToken ct)
        {
            LastDetailsCycleId = publishingCycleId;
            LastVisibility = visibility;
            return Task.FromResult(LoadDetails);
        }
    }

    [Fact]
    public void LoadStatusHistory_NormalizesRoles_AndFallsBackToSystemWithoutIdentity()
    {
        var loadId = Guid.CreateVersion7();
        var userId = Guid.CreateVersion7();

        var draftEntry = LoadStatusHistory.RecordTransition(
            loadId, null, "Draft", userId, userId, HamoolaActorRoles.ShipperOwner, "DRAFT_CREATED", null, FixedNowUtc);
        Assert.Null(draftEntry.FromStatus);
        Assert.Equal("Draft", draftEntry.ToStatus);
        Assert.Equal("ShipperOwner", draftEntry.ActorRole);

        var driverEntry = LoadStatusHistory.RecordTransition(
            loadId, "Published", "Suspended", userId, userId, HamoolaActorRoles.IndependentDriver, "HOLD", "Note", FixedNowUtc);
        Assert.Equal("Driver", driverEntry.ActorRole);

        var systemEntry = LoadStatusHistory.RecordTransition(
            loadId, "Published", "Suspended", null, null, HamoolaActorRoles.Admin, "AUTO", null, FixedNowUtc);
        Assert.Equal("System", systemEntry.ActorRole);
    }

    private sealed class StubNetworkMembershipReader(IReadOnlyList<Guid> memberOwnerIds) : INetworkMembershipReader
    {
        public Task<IReadOnlyList<Guid>> GetMemberNetworkOwnerIdsAsync(Guid providerAccountId, CancellationToken ct = default)
            => Task.FromResult(memberOwnerIds);

        public Task<bool> IsNetworkMemberAsync(Guid providerAccountId, Guid networkOwnerAccountId, CancellationToken ct = default)
            => Task.FromResult(memberOwnerIds.Contains(networkOwnerAccountId));
    }

    [Fact]
    public async Task MarketplaceSearchService_EnforcesAuth_BlocksFleetDriverAndShipper_AndScopesAudienceByRole()
    {
        var geo = new StubGeoReader();
        var time = new StubTime(FixedNowUtc);
        var failClosedNetwork = new FailClosedNetworkMembershipReader();

        var unauthSvc = new MarketplaceSearchService(new StubActor(false, null, string.Empty), geo, new CapturingSearchQuery(), failClosedNetwork, time);
        var unauthRes = await unauthSvc.SearchAsync(new MarketplaceSearchFilters(), CancellationToken.None);
        Assert.False(unauthRes.IsSuccess);
        Assert.Equal(ErrorKind.Unauthorized, unauthRes.Error!.Kind);

        var fleetSvc = new MarketplaceSearchService(new StubActor(true, Guid.CreateVersion7(), HamoolaActorRoles.FleetDriver), geo, new CapturingSearchQuery(), failClosedNetwork, time);
        var fleetRes = await fleetSvc.SearchAsync(new MarketplaceSearchFilters(), CancellationToken.None);
        Assert.False(fleetRes.IsSuccess);
        Assert.Equal(ErrorKind.Forbidden, fleetRes.Error!.Kind);
        Assert.Equal("Marketplace.Search.FleetDriverForbidden", fleetRes.Error.Code);

        var shipperSvc = new MarketplaceSearchService(new StubActor(true, Guid.CreateVersion7(), HamoolaActorRoles.ShipperOwner), geo, new CapturingSearchQuery(), failClosedNetwork, time);
        var shipperRes = await shipperSvc.SearchAsync(new MarketplaceSearchFilters(), CancellationToken.None);
        Assert.False(shipperRes.IsSuccess);
        Assert.Equal(ErrorKind.Forbidden, shipperRes.Error!.Kind);

        var driverQuery = new CapturingSearchQuery();
        var driverAccountId = Guid.CreateVersion7();
        var driverSvc = new MarketplaceSearchService(new StubActor(true, driverAccountId, HamoolaActorRoles.IndependentDriver), geo, driverQuery, failClosedNetwork, time);
        // P0-1A / F03-BR-021: District filtering is blocked in public marketplace search in R1.
        var blockedDistrictRes = await driverSvc.SearchAsync(new MarketplaceSearchFilters(
            OriginDistrictId: Guid.CreateVersion7(),
            DestinationDistrictId: Guid.CreateVersion7()), CancellationToken.None);
        Assert.False(blockedDistrictRes.IsSuccess);
        Assert.Equal(ErrorKind.Validation, blockedDistrictRes.Error!.Kind);
        Assert.Equal("Marketplace.Search.DistrictFilterDisabled", blockedDistrictRes.Error.Code);

        Assert.True((await driverSvc.SearchAsync(new MarketplaceSearchFilters(), CancellationToken.None)).IsSuccess);
        Assert.Equal(["AllProviders", "IndependentDriversOnly"], driverQuery.LastVisibility!.AllowedAudiences);
        Assert.False(driverQuery.LastVisibility.IncludeAllDistributionPhases);
        Assert.Equal(driverAccountId, driverQuery.LastVisibility.OwnBidderAccountId);
        Assert.NotNull(driverQuery.LastVisibility.MemberNetworkOwnerAccountIds);
        Assert.Empty(driverQuery.LastVisibility.MemberNetworkOwnerAccountIds);

        var partnerQuery = new CapturingSearchQuery();
        var partnerAccountId = Guid.CreateVersion7();
        var memberNetworkOwnerId = Guid.CreateVersion7();
        var memberNetworkReader = new StubNetworkMembershipReader([memberNetworkOwnerId]);
        var partnerSvc = new MarketplaceSearchService(new StubActor(true, partnerAccountId, HamoolaActorRoles.PartnerDispatcher), geo, partnerQuery, memberNetworkReader, time);
        Assert.True((await partnerSvc.SearchAsync(new MarketplaceSearchFilters(), CancellationToken.None)).IsSuccess);
        Assert.Equal(["AllProviders", "TransportPartnersOnly"], partnerQuery.LastVisibility!.AllowedAudiences);
        Assert.False(partnerQuery.LastVisibility.IncludeAllDistributionPhases);
        Assert.Equal(partnerAccountId, partnerQuery.LastVisibility.OwnBidderAccountId);
        Assert.Equal([memberNetworkOwnerId], partnerQuery.LastVisibility.MemberNetworkOwnerAccountIds);

        var detailsCycleId = Guid.CreateVersion7();
        var detailsService = new MarketplaceSearchService(
            new StubActor(true, partnerAccountId, HamoolaActorRoles.PartnerDispatcher),
            geo,
            partnerQuery,
            memberNetworkReader,
            time);
        var detailsResult = await detailsService.GetPublishedLoadDetailsAsync(detailsCycleId, CancellationToken.None);
        Assert.False(detailsResult.IsSuccess);
        Assert.Equal(ErrorKind.NotFound, detailsResult.Error!.Kind);
        Assert.Equal(detailsCycleId, partnerQuery.LastDetailsCycleId);
        Assert.Equal(partnerAccountId, partnerQuery.LastVisibility!.OwnBidderAccountId);
        Assert.Equal([memberNetworkOwnerId], partnerQuery.LastVisibility.MemberNetworkOwnerAccountIds);

        var unauthenticatedDetails = await unauthSvc.GetPublishedLoadDetailsAsync(detailsCycleId, CancellationToken.None);
        Assert.False(unauthenticatedDetails.IsSuccess);
        Assert.Equal(ErrorKind.Unauthorized, unauthenticatedDetails.Error!.Kind);

        var forbiddenDetails = await fleetSvc.GetPublishedLoadDetailsAsync(detailsCycleId, CancellationToken.None);
        Assert.False(forbiddenDetails.IsSuccess);
        Assert.Equal(ErrorKind.Forbidden, forbiddenDetails.Error!.Kind);

        var adminQuery = new CapturingSearchQuery();
        var adminSvc = new MarketplaceSearchService(new StubActor(true, Guid.CreateVersion7(), HamoolaActorRoles.Admin), geo, adminQuery, failClosedNetwork, time);
        Assert.True((await adminSvc.SearchAsync(new MarketplaceSearchFilters(), CancellationToken.None)).IsSuccess);
        Assert.Null(adminQuery.LastVisibility!.AllowedAudiences);
        Assert.True(adminQuery.LastVisibility.IncludeAllDistributionPhases);
    }

    [Fact]
    public async Task PostgreSql_LoadStatusHistory_And_MarketplaceSearchVisibility_WorkEndToEndWithRollback()
    {
        var connStr = Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
            ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

        var trOpts = new DbContextOptionsBuilder<TransportRequestsDbContext>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        var mktOpts = new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var mktDb = new MarketplaceDbContext(mktOpts);

        Guid cargoCatId;
        Guid originRegionId;
        Guid originCityId;
        Guid destRegionId;
        Guid destCityId;
        Guid filteredOriginDistrictId;
        Guid filteredDestinationDistrictId;
        await mktDb.Database.OpenConnectionAsync();
        await using (var cmd = mktDb.Database.GetDbConnection().CreateCommand())
        {
            cmd.CommandText = @"
                SELECT
                    (SELECT cargo_category_id FROM administration.cargo_categories WHERE is_active = true LIMIT 1),
                    (SELECT r.region_id FROM administration.regions r JOIN administration.cities c ON c.region_id = r.region_id WHERE c.is_active = true AND c.is_other_option = false LIMIT 1),
                    (SELECT c.city_id FROM administration.cities c WHERE c.is_active = true AND c.is_other_option = false LIMIT 1),
                    (SELECT r.region_id FROM administration.regions r JOIN administration.cities c ON c.region_id = r.region_id WHERE c.is_active = true AND c.is_other_option = false OFFSET 1 LIMIT 1),
                    (SELECT c.city_id FROM administration.cities c WHERE c.is_active = true AND c.is_other_option = false OFFSET 1 LIMIT 1),
                    (SELECT d.district_id FROM administration.districts d WHERE d.is_active = true AND d.is_other_option = false ORDER BY d.district_id LIMIT 1),
                    (SELECT d.district_id FROM administration.districts d WHERE d.is_active = true AND d.is_other_option = false ORDER BY d.district_id OFFSET 1 LIMIT 1)";
            await using var reader = await cmd.ExecuteReaderAsync();
            Assert.True(await reader.ReadAsync());
            cargoCatId = reader.GetGuid(0);
            originRegionId = reader.GetGuid(1);
            originCityId = reader.GetGuid(2);
            destRegionId = reader.GetGuid(3);
            destCityId = reader.GetGuid(4);
            filteredOriginDistrictId = reader.GetGuid(5);
            filteredDestinationDistrictId = reader.GetGuid(6);
        }

        await using var trDb = new TransportRequestsDbContext(trOpts);
        await using var trTx = await trDb.Database.BeginTransactionAsync();

        var ownerId = Guid.CreateVersion7();
        var load = Load.CreateDraft(ownerId, "ShipperLoad", "Spot", null, FixedNowUtc);
        load.UpdateDraftDetails(
            null, null, null, cargoCatId, null,
            "EstimatedTotalWeightAllowed", 5000m, null, 5000m, null,
            FixedNowUtc.AddDays(1), FixedNowUtc.AddDays(2), null, null,
            "Standard", null, null, null, null, null,
            null, null, null, false, null, null, null, true, null, "YER",
            FixedNowUtc, isInitialCreate: true);
        trDb.Loads.Add(load);
        trDb.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
            load.LoadId, null, "Draft", ownerId, ownerId, HamoolaActorRoles.ShipperOwner, "DRAFT_CREATED", null, FixedNowUtc));
        load.MarkPublished(FixedNowUtc.AddMinutes(1));
        trDb.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
            load.LoadId, "Draft", "Published", ownerId, ownerId, HamoolaActorRoles.ShipperOwner, "LOAD_PUBLISHED", null, FixedNowUtc.AddMinutes(1)));
        await trDb.SaveChangesAsync();

        var savedHistory = await trDb.LoadStatusHistory
            .AsNoTracking()
            .Where(h => h.LoadId == load.LoadId)
            .OrderBy(h => h.OccurredAtUtc)
            .ToListAsync();
        Assert.Equal(2, savedHistory.Count);
        Assert.Equal("Draft", savedHistory[0].ToStatus);
        Assert.Equal("Published", savedHistory[1].ToStatus);
        await trTx.RollbackAsync();

        await using var mktTx = await mktDb.Database.BeginTransactionAsync();

        async Task<Guid> SeedCycleAsync(
            string code,
            string audience,
            string scope,
            DateTimeOffset? deadline,
            int networkPhaseMinutes = 60,
            DateTimeOffset? publishedAt = null,
            Guid? originDistrictId = null,
            Guid? destinationDistrictId = null)
        {
            var pubTime = publishedAt ?? FixedNowUtc;
            var cycle = LoadPublishingCycle.CreateOpenMarket(
                Guid.CreateVersion7(),
                ownerId,
                ownerId,
                1,
                "OpenBidding",
                audience,
                scope,
                deadline,
                null,
                null,
                pubTime,
                1,
                0m,
                0m,
                networkPhaseMinutes);
            var snap = LoadPublishingSnapshot.Create(
                cycle.PublishingCycleId, cycle.LoadId, code, "ShipperLoad", "Spot",
                cargoCatId, null, 5000m, null, "Standard", null, null, null, null,
                null, null, null, false, null, "YER",
                originRegionId, originCityId, null, originDistrictId, 12.78m, 45.01m,
                destRegionId, destCityId, null, destinationDistrictId, 2,
                FixedNowUtc.AddDays(1), FixedNowUtc.AddDays(2), null, 300m, null, "{}", pubTime);
            mktDb.LoadPublishingCycles.Add(cycle);
            mktDb.LoadPublishingSnapshots.Add(snap);
            await mktDb.SaveChangesAsync();
            return cycle.LoadId;
        }

        var driverLoadId = await SeedCycleAsync("HML-TST-DRV", "IndependentDriversOnly", "OpenMarketplaceOnly", FixedNowUtc.AddHours(6));
        var partnerLoadId = await SeedCycleAsync("HML-TST-PRT", "TransportPartnersOnly", "OpenMarketplaceOnly", FixedNowUtc.AddHours(6));
        var privateLoadId = await SeedCycleAsync("HML-TST-PRV", "AllProviders", "PrivateNetworkOnly", FixedNowUtc.AddHours(6));
        var phasedNotDueLoadId = await SeedCycleAsync("HML-TST-PH1", "IndependentDriversOnly", "NetworkThenMarketplace", FixedNowUtc.AddHours(6), networkPhaseMinutes: 120, publishedAt: FixedNowUtc.AddMinutes(-30));
        var phasedDueLoadId = await SeedCycleAsync("HML-TST-PH2", "IndependentDriversOnly", "NetworkThenMarketplace", FixedNowUtc.AddHours(6), networkPhaseMinutes: 30, publishedAt: FixedNowUtc.AddMinutes(-45));
        var expiredLoadId = await SeedCycleAsync("HML-TST-EXP", "AllProviders", "OpenMarketplaceOnly", FixedNowUtc.AddMinutes(-5));
        var districtLoadId = await SeedCycleAsync(
            "HML-TST-DST",
            "TransportPartnersOnly",
            "OpenMarketplaceOnly",
            FixedNowUtc.AddHours(6),
            originDistrictId: filteredOriginDistrictId,
            destinationDistrictId: filteredDestinationDistrictId);

        var partnerCycle = await mktDb.LoadPublishingCycles.AsNoTracking()
            .SingleAsync(cycle => cycle.LoadId == partnerLoadId);
        var partnerAccountId = Guid.CreateVersion7();
        var partnerBid = Bid.Submit(
            partnerCycle.PublishingCycleId,
            partnerCycle.LoadId,
            partnerAccountId,
            ownerId,
            "TransportPartner",
            "OpenMarketplace",
            false,
            150m,
            "YER",
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            FixedNowUtc);
        Assert.True(partnerBid.IsSuccess);
        mktDb.Bids.Add(partnerBid.Value!);
        await mktDb.SaveChangesAsync();

        var adminOpts = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention().Options;
        await using var adminDb = new AdministrationDbContext(adminOpts);
        var pgQuery = new PostGisMarketplaceSearchQuery(mktDb, new CatalogDisplayReader(adminDb));

        var (driverItems, _) = await pgQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(PageSize: 100),
            null,
            null,
            new MarketplaceSearchVisibilityContext(["AllProviders", "IndependentDriversOnly"], false, FixedNowUtc),
            CancellationToken.None);

        var driverLoadIds = driverItems.Select(x => x.LoadId).ToHashSet();
        Assert.Contains(driverLoadId, driverLoadIds);
        Assert.Contains(phasedDueLoadId, driverLoadIds);
        Assert.DoesNotContain(partnerLoadId, driverLoadIds);
        Assert.DoesNotContain(privateLoadId, driverLoadIds);
        Assert.DoesNotContain(phasedNotDueLoadId, driverLoadIds);
        Assert.DoesNotContain(expiredLoadId, driverLoadIds);

        var (partnerItems, _) = await pgQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(PageSize: 100),
            null,
            null,
            new MarketplaceSearchVisibilityContext(["AllProviders", "TransportPartnersOnly"], false, FixedNowUtc, partnerAccountId),
            CancellationToken.None);
        var partnerLoadIds = partnerItems.Select(x => x.LoadId).ToHashSet();
        Assert.Contains(partnerLoadId, partnerLoadIds);
        Assert.DoesNotContain(driverLoadId, partnerLoadIds);
        var partnerLoad = Assert.Single(partnerItems, item => item.LoadId == partnerLoadId);
        Assert.Equal("Pending", partnerLoad.OwnBidStatus);
        Assert.Equal(FixedNowUtc.AddHours(6), partnerLoad.BiddingDeadlineUtc);

        var partnerDetails = await pgQuery.GetPublishedLoadDetailsAsync(
            partnerCycle.PublishingCycleId,
            new MarketplaceSearchVisibilityContext(["AllProviders", "TransportPartnersOnly"], false, FixedNowUtc, partnerAccountId),
            CancellationToken.None);
        Assert.NotNull(partnerDetails);
        Assert.Equal(partnerLoadId, partnerDetails.LoadId);
        Assert.Equal("Pending", partnerDetails.OwnBidStatus);
        Assert.Equal(partnerLoad.BiddingDeadlineUtc, partnerDetails.BiddingDeadlineUtc);

        var hiddenPartnerDetails = await pgQuery.GetPublishedLoadDetailsAsync(
            partnerCycle.PublishingCycleId,
            new MarketplaceSearchVisibilityContext(["AllProviders", "IndependentDriversOnly"], false, FixedNowUtc),
            CancellationToken.None);
        Assert.Null(hiddenPartnerDetails);

        var privateCycle = await mktDb.LoadPublishingCycles.AsNoTracking()
            .SingleAsync(cycle => cycle.LoadId == privateLoadId);
        Assert.Null(await pgQuery.GetPublishedLoadDetailsAsync(
            privateCycle.PublishingCycleId,
            new MarketplaceSearchVisibilityContext(["AllProviders", "TransportPartnersOnly"], false, FixedNowUtc),
            CancellationToken.None));

        var privateOwnerId = privateCycle.NetworkOwnerAccountId!.Value;
        var (memberItems, _) = await pgQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(PageSize: 100),
            null,
            null,
            new MarketplaceSearchVisibilityContext(
                ["AllProviders", "IndependentDriversOnly"],
                false,
                FixedNowUtc,
                null,
                [privateOwnerId]),
            CancellationToken.None);
        Assert.Contains(privateLoadId, memberItems.Select(x => x.LoadId));

        var memberDetails = await pgQuery.GetPublishedLoadDetailsAsync(
            privateCycle.PublishingCycleId,
            new MarketplaceSearchVisibilityContext(
                ["AllProviders", "IndependentDriversOnly"],
                false,
                FixedNowUtc,
                null,
                [privateOwnerId]),
            CancellationToken.None);
        Assert.NotNull(memberDetails);
        Assert.Equal(privateLoadId, memberDetails.LoadId);

        var unrelatedOwnerId = Guid.CreateVersion7();
        var (otherNetworkItems, _) = await pgQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(PageSize: 100),
            null,
            null,
            new MarketplaceSearchVisibilityContext(
                ["AllProviders", "IndependentDriversOnly"],
                false,
                FixedNowUtc,
                null,
                [unrelatedOwnerId]),
            CancellationToken.None);
        Assert.DoesNotContain(privateLoadId, otherNetworkItems.Select(x => x.LoadId));

        Assert.Null(await pgQuery.GetPublishedLoadDetailsAsync(
            privateCycle.PublishingCycleId,
            new MarketplaceSearchVisibilityContext(
                ["AllProviders", "IndependentDriversOnly"],
                false,
                FixedNowUtc,
                null,
                [unrelatedOwnerId]),
            CancellationToken.None));

        var (otherPartnerItems, _) = await pgQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(PageSize: 100),
            null,
            null,
            new MarketplaceSearchVisibilityContext(
                ["AllProviders", "TransportPartnersOnly"], false, FixedNowUtc, Guid.CreateVersion7()),
            CancellationToken.None);
        var otherPartnerLoad = Assert.Single(otherPartnerItems, item => item.LoadId == partnerLoadId);
        Assert.Null(otherPartnerLoad.OwnBidStatus);

        // P0-1A / F03-BR-021: District filtering is disabled in public marketplace search (defense-in-depth at query layer too).
        var (districtItems, _) = await pgQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(
                OriginDistrictId: filteredOriginDistrictId,
                DestinationDistrictId: filteredDestinationDistrictId,
                PageSize: 100),
            null,
            null,
            new MarketplaceSearchVisibilityContext(["AllProviders", "TransportPartnersOnly"], false, FixedNowUtc),
            CancellationToken.None);
        var districtLoadIds = districtItems.Select(x => x.LoadId).ToHashSet();
        Assert.Contains(partnerLoadId, districtLoadIds);
        Assert.Contains(districtLoadId, districtLoadIds);

        // P0-1A / K1: With configurable Asia/Aden fallback when catalog time_zone_id is NULL,
        // pickupDate now correctly matches visible partner loads scheduled for FixedNowUtc.AddDays(1).
        var (dateItems, dateMeta) = await pgQuery.SearchPublishedLoadsAsync(
            new MarketplaceSearchFilters(
                PageSize: 100,
                PickupDate: DateOnly.FromDateTime(FixedNowUtc.UtcDateTime.AddDays(1))),
            null,
            null,
            new MarketplaceSearchVisibilityContext(["AllProviders", "TransportPartnersOnly"], false, FixedNowUtc),
            CancellationToken.None);
        var dateLoadIds = dateItems.Select(x => x.LoadId).ToHashSet();
        Assert.Contains(partnerLoadId, dateLoadIds);
        Assert.Contains(districtLoadId, dateLoadIds);
        Assert.DoesNotContain(driverLoadId, dateLoadIds);
        Assert.DoesNotContain(privateLoadId, dateLoadIds);
        // Seeded without load_public_search_index -> Fail-Closed as private location!
        Assert.True(dateMeta.PrivateLocationMatchesCount >= 2);

        await mktTx.RollbackAsync();
    }
}
