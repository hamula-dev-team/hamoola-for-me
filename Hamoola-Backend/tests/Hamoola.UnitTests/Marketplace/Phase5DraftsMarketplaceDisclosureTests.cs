using System.Text.Json;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Domain.Awarding;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class Phase5DraftsMarketplaceDisclosureTests
{
    private static readonly Guid LoadId = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly Guid CycleId = Guid.Parse("22222222-2222-2222-2222-222222222222");
    private static readonly Guid CargoId = Guid.Parse("33333333-3333-3333-3333-333333333333");
    private static readonly Guid ItemTypeId = Guid.Parse("44444444-4444-4444-4444-444444444444");
    private static readonly Guid TruckId = Guid.Parse("55555555-5555-5555-5555-555555555555");
    private static readonly Guid RegionId = Guid.Parse("66666666-6666-6666-6666-666666666666");
    private static readonly Guid CityId = Guid.Parse("77777777-7777-7777-7777-777777777777");
    private static readonly Guid HandlingId = Guid.Parse("88888888-8888-8888-8888-888888888888");

    private sealed class RestrictedCatalog(bool restrictedCat, bool restrictedItem) : ICatalogDisplayReader
    {
        public Task<CatalogDisplayLabelsDto> GetDisplayLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<PublicCatalogLabels> GetPublicLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => Task.FromResult(new PublicCatalogLabels(
                new Dictionary<Guid, CatalogDisplayName> { [RegionId] = new("صنعاء", "Sana'a") },
                new Dictionary<Guid, CatalogDisplayName> { [CityId] = new("صنعاء", "Sana'a") },
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName> { [CargoId] = new("مواد خاصة", "Special Cargo") },
                new Dictionary<Guid, CatalogDisplayName> { [TruckId] = new("شاحنة", "Truck") },
                CargoItemTypes: new Dictionary<Guid, CatalogDisplayName> { [ItemTypeId] = new("أسمنت", "Cement") },
                RestrictedOrHazardousCargoCategoryIds: restrictedCat ? new HashSet<Guid> { CargoId } : new HashSet<Guid>(),
                RestrictedOrHazardousCargoItemTypeIds: restrictedItem ? new HashSet<Guid> { ItemTypeId } : new HashSet<Guid>()));
    }

    [Fact]
    public void DisclosurePolicyEvaluator_ComputesDeterministicHash_AndBlocksIncompleteInstantBook()
    {
        var hashA = DisclosurePolicyEvaluator.ComputeSnapshotHash(
            LoadId, CycleId, CargoId, [ItemTypeId, HandlingId], true, false, [HandlingId], 2m, 8m);
        var hashB = DisclosurePolicyEvaluator.ComputeSnapshotHash(
            LoadId, CycleId, CargoId, [HandlingId, ItemTypeId], true, false, [HandlingId], 2m, 8m);

        Assert.Equal(hashA, hashB);

        var blocked = DisclosurePolicyEvaluator.Evaluate(
            LoadId, CycleId, CargoId,
            categoryIsRestrictedOrHazardous: true,
            cargoItemTypeIds: [ItemTypeId],
            restrictedCargoItemTypeIds: [],
            requiresSpecialPermit: false,
            handlingRequirementIds: [HandlingId],
            requiredTempMinC: null,
            requiredTempMaxC: null,
            cargoPhotoCount: 0,
            pricingMode: "FixedPriceInstantBook",
            hasAnyItemizedDeclaration: true);

        Assert.True(blocked.RequiresDisclosureAcknowledgement);
        Assert.True(blocked.InstantBookBlockedForReview);
        Assert.Equal("Marketplace.Awards.RestrictedLoadRequiresReview", blocked.InstantBookBlockReasonCode);
        Assert.NotNull(blocked.DisclosureSnapshotHash);

        var eligible = DisclosurePolicyEvaluator.Evaluate(
            LoadId, CycleId, CargoId,
            categoryIsRestrictedOrHazardous: true,
            cargoItemTypeIds: [ItemTypeId],
            restrictedCargoItemTypeIds: [],
            requiresSpecialPermit: false,
            handlingRequirementIds: [HandlingId],
            requiredTempMinC: null,
            requiredTempMaxC: null,
            cargoPhotoCount: 2,
            pricingMode: "FixedPriceInstantBook",
            hasAnyItemizedDeclaration: true);

        Assert.True(eligible.RequiresDisclosureAcknowledgement);
        Assert.False(eligible.InstantBookBlockedForReview);
    }

    [Fact]
    public async Task MarketplacePublicProjection_ProjectsPhase5Fields_AndMasksFreeTextItemDescription()
    {
        var payload = $$"""
            {
              "items": [{
                "itemOrder": 1,
                "itemDescription": "SECRET PRIVATE DESCRIPTION",
                "cargoItemTypeId": "{{ItemTypeId}}",
                "hsCodePrefix": "2523",
                "packagingUnitCode": "BAG",
                "quantity": 100,
                "totalItemWeightKg": 5000,
                "isStackable": false,
                "requiresSpecialHandlingNotice": true
              }],
              "cargoPhotos": [
                {"attachmentId": "{{Guid.NewGuid()}}", "displayOrder": 1, "mimeType": "image/jpeg"},
                {"attachmentId": "{{Guid.NewGuid()}}", "displayOrder": 2, "mimeType": "image/png"}
              ],
              "handlingRequirements": [{"requirementId": "{{HandlingId}}", "isMandatory": true}]
            }
            """;

        var source = new MarketplacePublicSource(
            CycleId, LoadId, "HML-P5", "FixedPriceInstantBook", "AllProviders", "YER", 85000m, 5000m, 12m,
            CargoId, TruckId,
            new PublicStopReference(1, "Pickup", RegionId, CityId, null),
            new PublicStopReference(2, "Dropoff", RegionId, CityId, null),
            2,
            DateTimeOffset.UtcNow.AddHours(5),
            DateTimeOffset.UtcNow.AddHours(8),
            DateTimeOffset.UtcNow,
            null,
            null,
            payload,
            RequiresSpecialPermit: false,
            CycleVersion: 3,
            EstimatedDistanceKm: 245.5m,
            EstimatedDurationMinutes: 210,
            OriginAnchorSource: "VerifiedCity",
            DestinationAnchorSource: "VerifiedCity");

        var projected = Assert.Single(await MarketplacePublicProjection.ProjectAsync(
            [source], new RestrictedCatalog(restrictedCat: false, restrictedItem: true), TestContext.Current.CancellationToken));
        var json = JsonSerializer.Serialize(projected, new JsonSerializerOptions(JsonSerializerDefaults.Web));

        Assert.Equal(3, projected.CycleVersion);
        Assert.Equal(245.5m, projected.EstimatedDistanceKm);
        Assert.Equal(210, projected.EstimatedDurationMinutes);
        Assert.Equal(2, projected.CargoPhotoCount);
        Assert.True(projected.IsRestrictedOrHazardous);
        Assert.True(projected.RequiresDisclosureAcknowledgement);
        Assert.False(projected.InstantBookBlockedForReview);
        Assert.NotNull(projected.DisclosureSnapshotHash);
        Assert.Single(projected.ItemSummaries!);
        Assert.Equal("Cement", projected.ItemSummaries![0].CargoItemTypeNameEn);
        Assert.Equal("2523", projected.ItemSummaries![0].HsCodePrefix);
        Assert.False(projected.ItemSummaries![0].IsStackable);
        Assert.True(projected.ItemSummaries![0].IsRestrictedOrHazardous);
        Assert.DoesNotContain("SECRET PRIVATE DESCRIPTION", json, StringComparison.Ordinal);
    }

    [Fact]
    public void EvaluatePublishReadiness_ReportsLeadTimeStopsCategoryAndHandlingIssues()
    {
        var now = new DateTimeOffset(2026, 12, 27, 12, 0, 0, TimeSpan.Zero);
        var load = Load.CreateDraft(Guid.NewGuid(), "ShipperLoad", "Spot", null, now);
        load.UpdateDraftDetails(
            null, null, null,
            CargoId, null, "EstimatedTotalWeightAllowed", 1000m, null, 1000m, null,
            now.AddMinutes(10), now.AddHours(2), null, 100m,
            "Standard", null, TruckId, null, null, null, null, null, null, false, null,
            null, null, true, null, "YER", now, isInitialCreate: true);

        var pickup = LoadLocation.Create(load.LoadId, "Pickup", 1, RegionId, CityId, null, null, null, null, 15.3m, 44.2m, "ExactPin", null, null, null, null, null, null, null);
        var dropoff = LoadLocation.Create(load.LoadId, "Dropoff", 2, RegionId, CityId, null, null, null, null, 13.5m, 44.0m, "ExactPin", null, null, null, null, null, null, null);
        var item = LoadItem.Create(load.LoadId, 1, null, null, "Bags", 10m, Guid.NewGuid(), null, 50m, null, null, null, null, true, null);

        var result = LoadDraftsService.EvaluatePublishReadiness(
            load,
            [pickup, dropoff],
            [item],
            attachments: [],
            isPhotoRequired: true,
            nowUtc: now,
            minPickupLeadMinutes: 60,
            maxPickupAdvanceDays: 30,
            hasActiveCategory: false,
            missingHandlingCustomDescription: true,
            stopsCountOutOfRange: true);

        Assert.False(result.IsReady);
        Assert.Contains("CargoCategoryInactive", result.Issues);
        Assert.Contains("CargoPhotoRequired", result.Issues);
        Assert.Contains("PickupLeadTimeTooShort", result.Issues);
        Assert.Contains("MissingHandlingCustomDescription", result.Issues);
        Assert.Contains("StopsCountOutOfRange", result.Issues);
    }

    [Fact]
    public void BidAndAward_PersistDisclosureAcknowledgementMetadata()
    {
        var now = DateTimeOffset.UtcNow;
        var hash = "abc123def456";

        var bidRes = Bid.Submit(
            CycleId, LoadId, Guid.NewGuid(), Guid.NewGuid(),
            "TransportPartner", "OpenMarketplace", false, 50000m, "YER",
            null, TruckId, null, null, null, null, "idem-1", now,
            disclosureAcknowledged: true,
            disclosureSnapshotHash: hash);
        Assert.True(bidRes.IsSuccess);
        Assert.True(bidRes.Value!.DisclosureAcknowledged);
        Assert.Equal(now, bidRes.Value.DisclosureAcknowledgedAtUtc);
        Assert.Equal(hash, bidRes.Value.DisclosureSnapshotHash);

        var awardRes = LoadAward.CreateActiveFunded(
            Guid.NewGuid(), LoadId, CycleId, "InstantBook", null,
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "TransportPartner", null,
            50000m, "YER", 1, 0.05m, 0.05m, Guid.NewGuid(), now, "{}", "idem-2", now,
            disclosureAcknowledged: true,
            disclosureSnapshotHash: hash);
        Assert.True(awardRes.IsSuccess);
        Assert.True(awardRes.Value!.DisclosureAcknowledged);
        Assert.Equal(now, awardRes.Value.DisclosureAcknowledgedAtUtc);
        Assert.Equal(hash, awardRes.Value.DisclosureSnapshotHash);
    }

    [Fact]
    public void SecurityDepositStandingDto_FlagsShortfallCorrectly()
    {
        Assert.False(new SecurityDepositStandingDto("YER", 0m, false).HasShortfall);
        Assert.True(new SecurityDepositStandingDto("YER", 2500m, false).HasShortfall);
    }
}
