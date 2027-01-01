using System.Text.Json;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Bidding;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence.Queries;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.TransportRequests;

/// <summary>
/// L1/L2 tests for Task 1D: LoadSource isolation, BulkLoadCreation cargo integrity + concurrent
/// advisory-locked draft cap, Marketplace self-detail exclusion, and Bidding disclosure validation.
/// </summary>
public sealed class Task1DOutboundBulkAndDisclosureTests
{
    private sealed class ActorStub(
        Guid userId,
        Guid accountId,
        string role,
        string accountType,
        string verificationStatus = "VERIFIED") : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => accountId;
        public string ActorRole => role;
        public string? AccountType => accountType;
        public string? VerificationStatus => verificationStatus;

        public bool IsInAnyRole(params string[] allowedRoles) =>
            IsAuthenticated && allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class NoOpStorage : ILoadAttachmentStorage
    {
        public Task<StoredAttachmentObject> SaveAsync(Guid loadId, Guid attachmentId, string fileExtension, byte[] content, CancellationToken ct = default)
            => throw new NotSupportedException();
        public Task<Stream?> OpenReadAsync(string bucket, string objectKey, CancellationToken ct = default)
            => Task.FromResult<Stream?>(null);
        public Task DeleteIfExistsAsync(string bucket, string objectKey, CancellationToken ct = default)
            => Task.CompletedTask;
    }

    private sealed class StubGeoReader : IGeographyReferenceReader
    {
        public Task<CatalogDocumentTypeSummary?> GetActiveDocumentTypeAsync(Guid documentTypeId, CancellationToken ct = default)
            => Task.FromResult<CatalogDocumentTypeSummary?>(null);
        public Task<IReadOnlyList<CatalogDocumentRequirementRuleSummary>> GetActiveDocumentRequirementRulesAsync(CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<CatalogDocumentRequirementRuleSummary>>([]);
        public Task<CatalogCargoCategorySummary?> GetActiveCargoCategoryAsync(Guid cargoCategoryId, CancellationToken ct = default)
            => Task.FromResult<CatalogCargoCategorySummary?>(null);
        public Task<CatalogCargoItemTypeSummary?> GetActiveCargoItemTypeAsync(Guid cargoItemTypeId, CancellationToken ct = default)
            => Task.FromResult<CatalogCargoItemTypeSummary?>(null);
        public Task<GeoRegionSummary?> GetVerifiedRegionAsync(Guid regionId, CancellationToken ct = default)
            => Task.FromResult<GeoRegionSummary?>(null);
        public Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default)
            => Task.FromResult<GeoCitySummary?>(null);
        public Task<GeoDistrictSummary?> GetVerifiedDistrictAsync(Guid districtId, CancellationToken ct = default)
            => Task.FromResult<GeoDistrictSummary?>(null);
        public Task<GeoLogisticsHubSummary?> GetVerifiedLogisticsHubAsync(Guid hubId, CancellationToken ct = default)
            => Task.FromResult<GeoLogisticsHubSummary?>(null);
        public Task<GeoLogisticsHubAccessPointSummary?> GetVerifiedLogisticsHubAccessPointAsync(Guid accessPointId, CancellationToken ct = default)
            => Task.FromResult<GeoLogisticsHubAccessPointSummary?>(null);
        public Task<IReadOnlyList<Guid>> ExpandRegionHierarchyIdsAsync(Guid regionId, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<Guid>>([]);
        public Task<bool> IsActiveCurrencyAsync(string currencyCode, CancellationToken ct = default)
            => Task.FromResult(true);
        public Task<bool> IsActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default)
            => Task.FromResult(true);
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
            => Task.FromResult<CatalogPackagingUnitSummary?>(null);
        public Task<CatalogSearchMatchIds> FindCatalogIdsBySearchTermAsync(string searchTerm, CancellationToken ct = default)
            => Task.FromResult(CatalogSearchMatchIds.Empty);
    }

    private sealed class StubGovernanceReader(int maxDrafts = 20, int maxBulk = 30) : IGovernancePolicyReader
    {
        public Task<GovernancePublishingContextDto> GetPublishingContextAsync(CancellationToken ct = default)
            => Task.FromResult(new GovernancePublishingContextDto(
                SystemSettings: new GovernanceSystemSettingsDto(
                    SettingsVersion: 1,
                    MinPickupLeadMinutes: 60,
                    DefaultIndividualPickupWindowMinutes: 240,
                    MaxPickupAdvanceDays: 90,
                    PrePickupCutoffMinutes: 60,
                    MaxActiveDraftsPerOwner: maxDrafts,
                    MaxActivePublishedLoadsPerOwner: 50,
                    MaxStopsPerLoad: 10,
                    AllowMultistopForIndividual: true,
                    MaxItemsPerLoad: 20,
                    MaxCargoPhotosPerLoad: 6,
                    MaxSupportingDocsPerLoad: 5,
                    MaxCargoPhotoSizeMb: 10,
                    MaxSupportingDocSizeMb: 25,
                    MinNetworkPhaseMinutes: 15,
                    MaxNetworkPhaseMinutes: 240,
                    DefaultNetworkPhaseMinutes: 60,
                    MinBiddingWindowMinutes: 30,
                    MaxBiddingWindowMinutes: 10080,
                    MaxPublishingCyclesPerLoad: 5,
                    RequirePreHoldOnInstantBookPublish: false,
                    AllowOpenBiddingWithZeroBalance: true,
                    MaxBulkLoadsPerBatch: maxBulk),
                AudiencePolicies:
                [
                    new("AllProviders", true, true, true, true, false, false, true),
                    new("IndependentDriversOnly", true, false, true, false, true, true, true),
                    new("TransportPartnersOnly", true, false, true, false, false, false, true),
                ],
                DistributionPolicies:
                [
                    new("OpenMarketplaceOnly", true, true, true, true, true, true, true),
                ],
                PricingModePolicies:
                [
                    new("OpenBidding", true, true, true, true, true, true, true),
                    new("FixedPriceInstantBook", true, false, true, false, true, false, true),
                ],
                ActorPolicies:
                [
                    new("CommercialShipper", 0m, 0m, true, false, false, false, null, null, true),
                    new("IndividualShipper", 0m, 0m, true, false, false, false, null, null, true),
                    new("TransportPartner", 0m, 0.05m, true, true, true, true, null, null, true),
                    new("IndependentDriver", 0m, 0.05m, false, false, true, true, null, null, true),
                ]));
    }

    private sealed class StubEligibilityGate : IProviderEligibilityGate
    {
        public Task<Result<ProviderBidEligibilityDto>> EnsureCanSubmitBidAsync(
            Guid actorUserId,
            Guid bidderAccountId,
            string bidderType,
            Guid? proposedVehicleId,
            string distributionScope,
            string currentDistributionPhase,
            Guid? networkOwnerAccountId,
            CancellationToken ct = default)
            => Task.FromResult(Result<ProviderBidEligibilityDto>.Success(new ProviderBidEligibilityDto(false)));
    }

    private sealed class StubDepositReader : ISecurityDepositEligibilityReader
    {
        public Task<SecurityDepositEligibilityDecisionDto> EvaluateEligibilityAsync(
            Guid ownerAccountId, string? actorRoleCode, string currencyCode, DateTimeOffset asOfUtc, CancellationToken ct = default)
            => Task.FromResult(new SecurityDepositEligibilityDecisionDto(
                true,
                SecurityDepositEligibilityStatuses.Eligible,
                SecurityDepositEligibilityBlockReasons.None));

        public Task<SecurityDepositStandingDto> GetStandingAsync(
            Guid ownerAccountId, string currencyCode, CancellationToken ct = default)
            => Task.FromResult(new SecurityDepositStandingDto(currencyCode, 0m, false));
    }

    private sealed class StubCatalogDisplay : ICatalogDisplayReader
    {
        public Task<CatalogDisplayLabelsDto> GetDisplayLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => Task.FromResult(new CatalogDisplayLabelsDto(
                new Dictionary<Guid, string>(),
                new Dictionary<Guid, string>(),
                new Dictionary<Guid, string>(),
                new Dictionary<Guid, string>(),
                new Dictionary<Guid, string>(),
                new Dictionary<Guid, string>(),
                new Dictionary<Guid, string>(),
                new Dictionary<Guid, string>()));

        public Task<PublicCatalogLabels> GetPublicLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => Task.FromResult(new PublicCatalogLabels(
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>()));
    }

    private static TransportRequestsDbContext CreateTrDb() =>
        new(new DbContextOptionsBuilder<TransportRequestsDbContext>()
            .UseNpgsql(TestDatabaseGuard.ResolveConnectionString(), n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options);

    private static MarketplaceDbContext CreateMarketDb() =>
        new(new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(TestDatabaseGuard.ResolveConnectionString(), n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options);

    [Fact]
    public void BidSubmit_RejectsAcknowledgedTrueWithoutHash()
    {
        var now = DateTimeOffset.UtcNow;
        var missing = Bid.Submit(
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(),
            "TransportPartner", "OpenMarketplace", false, 150000m, "YER",
            null, Guid.NewGuid(), null, null, null, null, "idem-missing", now,
            disclosureAcknowledged: true,
            disclosureSnapshotHash: "   ");

        Assert.False(missing.IsSuccess);
        Assert.Equal("Marketplace.Disclosure.SnapshotHashRequired", missing.Error!.Code);
        Assert.Equal(ErrorKind.Unprocessable, missing.Error.Kind);

        var ok = Bid.Submit(
            Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(),
            "TransportPartner", "OpenMarketplace", false, 150000m, "YER",
            null, Guid.NewGuid(), null, null, null, null, "idem-ok", now,
            disclosureAcknowledged: true,
            disclosureSnapshotHash: "hash-123");
        Assert.True(ok.IsSuccess);
        Assert.Equal("hash-123", ok.Value!.DisclosureSnapshotHash);
    }

    [Fact]
    public async Task BulkCreate_EnforcesRoleIsolation_AndCargoDistributionIntegrity()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = CreateTrDb();
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var geo = new StubGeoReader();
        var gov = new StubGovernanceReader(maxDrafts: 50, maxBulk: 3);
        var storage = new NoOpStorage();
        var loc = new LoadLocationResolver(geo);
        var items = new LoadItemsProcessor(geo);

        // 1. Individual shipper rejected
        var individualSvc = new BulkLoadCreationService(
            db,
            new ActorStub(Guid.NewGuid(), Guid.NewGuid(), HamoolaActorRoles.ShipperOwner, "SHIPPER_INDIVIDUAL"),
            geo, gov, loc, items, storage, TimeProvider.System);
        var indRes = await individualSvc.BulkCreateDraftsAsync(
            new BulkCreateDraftsRequest([new BulkLoadTripSpecDto(10000m)], IdempotencyKey: $"ind-{Guid.NewGuid():N}"),
            null, ct);
        Assert.False(indRes.IsSuccess);
        Assert.Equal("TransportRequests.Loads.BulkNotAllowedForIndividual", indRes.Error!.Code);

        // 2. Mismatched role vs LoadSource rejected
        var partnerTryingShipper = new BulkLoadCreationService(
            db,
            new ActorStub(Guid.NewGuid(), Guid.NewGuid(), HamoolaActorRoles.PartnerDispatcher, "TRANSPORT_PARTNER"),
            geo, gov, loc, items, storage, TimeProvider.System);
        var roleRes = await partnerTryingShipper.BulkCreateDraftsAsync(
            new BulkCreateDraftsRequest([new BulkLoadTripSpecDto(10000m)], IdempotencyKey: $"role-{Guid.NewGuid():N}", LoadSource: "ShipperLoad"),
            null, ct);
        Assert.False(roleRes.IsSuccess);
        Assert.Equal("Common.Auth.Forbidden", roleRes.Error!.Code);

        // Business shipper validations
        var bizAccountId = Guid.NewGuid();
        var bizSvc = new BulkLoadCreationService(
            db,
            new ActorStub(Guid.NewGuid(), bizAccountId, HamoolaActorRoles.ShipperOwner, "SHIPPER_BUSINESS"),
            geo, gov, loc, items, storage, TimeProvider.System);

        // 3. Exceeds batch limit rejected
        var overRes = await bizSvc.BulkCreateDraftsAsync(
            new BulkCreateDraftsRequest(
                [new(1000m), new(1000m), new(1000m), new(1000m)],
                IdempotencyKey: $"over-{Guid.NewGuid():N}"),
            null, ct);
        Assert.False(overRes.IsSuccess);
        Assert.Equal("TransportRequests.Loads.BulkBatchLimitExceeded", overRes.Error!.Code);

        // 4. Weight total mismatch rejected
        var wtMismatch = await bizSvc.BulkCreateDraftsAsync(
            new BulkCreateDraftsRequest(
                [new(25000m), new(25000m)],
                IdempotencyKey: $"wt-{Guid.NewGuid():N}",
                TotalPlannedWeightKg: 60000m),
            null, ct);
        Assert.False(wtMismatch.IsSuccess);
        Assert.Equal("TransportRequests.Loads.BulkWeightTotalMismatch", wtMismatch.Error!.Code);

        // 5. Batch DeclaredCargoValue without per-trip split rejected (no silent copy!)
        var valNoSplit = await bizSvc.BulkCreateDraftsAsync(
            new BulkCreateDraftsRequest(
                [new(25000m), new(25000m)],
                IdempotencyKey: $"val1-{Guid.NewGuid():N}",
                DeclaredCargoValue: 1000000m),
            null, ct);
        Assert.False(valNoSplit.IsSuccess);
        Assert.Equal("TransportRequests.Loads.BulkCargoValueSplitRequired", valNoSplit.Error!.Code);

        // 6. Batch DeclaredCargoValue sum mismatch rejected
        var valMismatch = await bizSvc.BulkCreateDraftsAsync(
            new BulkCreateDraftsRequest(
                [new(25000m, DeclaredCargoValue: 400000m), new(25000m, DeclaredCargoValue: 500000m)],
                IdempotencyKey: $"val2-{Guid.NewGuid():N}",
                DeclaredCargoValue: 1000000m),
            null, ct);
        Assert.False(valMismatch.IsSuccess);
        Assert.Equal("TransportRequests.Loads.BulkCargoValueMismatch", valMismatch.Error!.Code);

        // 7. Batch Items without per-trip split rejected
        var batchItem = new UpsertLoadItemRequest(
            ItemOrder: 1,
            ItemDescription: "Steel Beam",
            Quantity: 3m,
            CustomPackagingUnitName: "Unit",
            UnitWeightKg: 1000m,
            IsStackable: false);
        var itemsNoSplit = await bizSvc.BulkCreateDraftsAsync(
            new BulkCreateDraftsRequest(
                [new(1500m), new(1500m)],
                IdempotencyKey: $"it1-{Guid.NewGuid():N}",
                Items: [batchItem]),
            null, ct);
        Assert.False(itemsNoSplit.IsSuccess);
        Assert.Equal("TransportRequests.Loads.BulkItemsSplitRequired", itemsNoSplit.Error!.Code);

        // 8. Whole-integer item split fractionally (3 -> 1.5 + 1.5) rejected
        var itemsFrac = await bizSvc.BulkCreateDraftsAsync(
            new BulkCreateDraftsRequest(
                [
                    new(1500m, Items: [batchItem with { Quantity = 1.5m }]),
                    new(1500m, Items: [batchItem with { Quantity = 1.5m }]),
                ],
                IdempotencyKey: $"it2-{Guid.NewGuid():N}",
                Items: [batchItem]),
            null, ct);
        Assert.False(itemsFrac.IsSuccess);
        Assert.Equal("TransportRequests.Loads.BulkItemsSplitMismatch", itemsFrac.Error!.Code);

        // 9. Unequal valid split (33333 + 33333 + 33334 = 100000 kg) with exact DeclaredCargoValue & whole Items succeeds!
        var validSplit = await bizSvc.BulkCreateDraftsAsync(
            new BulkCreateDraftsRequest(
                [
                    new(33333m, DeclaredCargoValue: 300000m, Items: [batchItem with { Quantity = 1m, UnitWeightKg = 33333m }]),
                    new(33333m, DeclaredCargoValue: 300000m, Items: [batchItem with { Quantity = 1m, UnitWeightKg = 33333m }]),
                    new(33334m, DeclaredCargoValue: 400000m, Items: [batchItem with { Quantity = 1m, UnitWeightKg = 33334m }]),
                ],
                IdempotencyKey: $"ok-{Guid.NewGuid():N}",
                DeclaredCargoValue: 1000000m,
                DeclaredCargoCurrencyCode: "YER",
                TotalPlannedWeightKg: 100000m,
                Items: [batchItem with { Quantity = 3m }]),
            null, ct);
        Assert.True(validSplit.IsSuccess);
        Assert.Equal(3, validSplit.Value!.CreatedCount);
        Assert.Equal(100000m, validSplit.Value.TotalPlannedWeightKg);

        await tx.RollbackAsync(ct);
    }

    [Fact]
    public async Task BulkCreate_ConcurrentDraftCap_AndIdempotentRetry_AreAtomicWithAdvisoryLock()
    {
        var ct = TestContext.Current.CancellationToken;
        var ownerAccountId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var geo = new StubGeoReader();
        var gov = new StubGovernanceReader(maxDrafts: 2, maxBulk: 5);
        var storage = new NoOpStorage();
        var loc = new LoadLocationResolver(geo);
        var items = new LoadItemsProcessor(geo);

        try
        {
            // Seed 1 draft so only 1 slot remains under MaxActiveDraftsPerOwner = 2
            await using (var seedDb = CreateTrDb())
            {
                var seedDraft = Load.CreateDraft(ownerAccountId, "ShipperLoad", "Spot", null, DateTimeOffset.UtcNow);
                seedDb.Loads.Add(seedDraft);
                await seedDb.SaveChangesAsync(ct);
            }

            // Fire 2 concurrent bulk creates for 1 trip each on separate DbContexts
            var actor = new ActorStub(userId, ownerAccountId, HamoolaActorRoles.ShipperOwner, "SHIPPER_BUSINESS");
            async Task<Result<BulkCreateDraftsResultDto>> RunOne(string key)
            {
                await using var db = CreateTrDb();
                var svc = new BulkLoadCreationService(db, actor, geo, gov, loc, items, storage, TimeProvider.System);
                return await svc.BulkCreateDraftsAsync(
                    new BulkCreateDraftsRequest([new BulkLoadTripSpecDto(12000m)], IdempotencyKey: key),
                    null, ct);
            }

            var race = await Task.WhenAll(RunOne($"cap-a-{Guid.NewGuid():N}"), RunOne($"cap-b-{Guid.NewGuid():N}"));
            Assert.Equal(1, race.Count(r => r.IsSuccess));
            Assert.Equal(1, race.Count(r => !r.IsSuccess && r.Error!.Code == "TransportRequests.Loads.MaxDraftsReached"));

            // Concurrent idempotent retry returns same batch with 0 duplicate loads
            var sharedKey = $"idem-race-{Guid.NewGuid():N}";
            var winner = race.Single(r => r.IsSuccess).Value!;
            await using (var cleanupCheckDb = CreateTrDb())
            {
                var countAfterCap = await cleanupCheckDb.Loads.CountAsync(x => x.OwnerAccountId == ownerAccountId && !x.IsDeleted, ct);
                Assert.Equal(2, countAfterCap);
                // Free 1 slot for the idempotent retry test
                var extra = await cleanupCheckDb.Loads.FirstAsync(x => x.LoadId == winner.CreatedLoads[0].LoadId, ct);
                cleanupCheckDb.Loads.Remove(extra);
                await cleanupCheckDb.SaveChangesAsync(ct);
            }

            var idemRace = await Task.WhenAll(RunOne(sharedKey), RunOne(sharedKey));
            Assert.All(idemRace, r => Assert.True(r.IsSuccess));
            Assert.Equal(idemRace[0].Value!.CreationBatchId, idemRace[1].Value!.CreationBatchId);

            await using (var verifyDb = CreateTrDb())
            {
                var finalCount = await verifyDb.Loads.CountAsync(x => x.OwnerAccountId == ownerAccountId && !x.IsDeleted, ct);
                Assert.Equal(2, finalCount);
            }
        }
        finally
        {
            await using var cleanDb = CreateTrDb();
            var loads = await cleanDb.Loads.Where(x => x.OwnerAccountId == ownerAccountId).ToListAsync(CancellationToken.None);
            var loadIds = loads.Select(l => l.LoadId).ToList();
            if (loadIds.Count > 0)
            {
                cleanDb.LoadStatusHistory.RemoveRange(cleanDb.LoadStatusHistory.Where(h => loadIds.Contains(h.LoadId)));
                cleanDb.Loads.RemoveRange(loads);
                await cleanDb.SaveChangesAsync(CancellationToken.None);
            }
            var batches = await cleanDb.LoadCreationBatches.Where(b => b.OwnerAccountId == ownerAccountId).ToListAsync(CancellationToken.None);
            if (batches.Count > 0)
            {
                cleanDb.LoadCreationBatches.RemoveRange(batches);
                await cleanDb.SaveChangesAsync(CancellationToken.None);
            }
        }
    }

    [Fact]
    public async Task Marketplace_OwnOutboundLoadExcludedFromDetails_AndDisclosureMatrixReturns422Not500()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = CreateMarketDb();
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var now = DateTimeOffset.UtcNow;
        var ownerAccountId = Guid.NewGuid();
        var otherPartnerId = Guid.NewGuid();
        var otherUserId = Guid.NewGuid();
        var loadId = Guid.CreateVersion7();
        var truckId = await db.Database.SqlQueryRaw<Guid>("SELECT truck_type_id AS \"Value\" FROM administration.truck_types WHERE is_active = true LIMIT 1").FirstAsync(ct);
        var cargoCatId = await db.Database.SqlQueryRaw<Guid>("SELECT cargo_category_id AS \"Value\" FROM administration.cargo_categories WHERE is_active = true LIMIT 1").FirstAsync(ct);
        var originCityId = await db.Database.SqlQueryRaw<Guid>("SELECT city_id AS \"Value\" FROM administration.cities WHERE is_active = true ORDER BY city_id LIMIT 1").FirstAsync(ct);
        var originRegionId = await db.Database.SqlQueryRaw<Guid>($"SELECT region_id AS \"Value\" FROM administration.cities WHERE city_id = '{originCityId}'").FirstAsync(ct);
        var destCityId = await db.Database.SqlQueryRaw<Guid>("SELECT city_id AS \"Value\" FROM administration.cities WHERE is_active = true ORDER BY city_id DESC LIMIT 1").FirstAsync(ct);
        var destRegionId = await db.Database.SqlQueryRaw<Guid>($"SELECT region_id AS \"Value\" FROM administration.cities WHERE city_id = '{destCityId}'").FirstAsync(ct);

        var cycle = LoadPublishingCycle.CreateOpenMarket(
            loadId: loadId,
            ownerAccountId: ownerAccountId,
            publishedByActorUserId: ownerAccountId,
            cycleNumber: 1,
            pricingMode: "OpenBidding",
            audience: "AllProviders",
            distributionScope: "OpenMarketplaceOnly",
            biddingDeadlineUtc: now.AddDays(2),
            preHoldOperationId: null,
            idempotencyKey: $"pub-{Guid.NewGuid():N}",
            nowUtc: now,
            settingsVersionSnapshot: 1,
            ownerCommissionRateSnapshot: 0m,
            providerCommissionRateSnapshot: 0.05m);
        db.LoadPublishingCycles.Add(cycle);

        var payloadJson = JsonSerializer.Serialize(new { items = Array.Empty<object>(), photos = Array.Empty<object>() });
        var snap = LoadPublishingSnapshot.Create(
            publishingCycleId: cycle.PublishingCycleId,
            loadId: loadId,
            publicLoadNumber: $"HML-1D-{Guid.NewGuid():N}"[..16],
            loadSource: "Outbound",
            bookingModel: "Spot",
            primaryCargoCategoryId: cargoCatId,
            customCargoCategoryName: null,
            estimatedTotalWeightKg: 15000m,
            estimatedTotalVolumeCbm: null,
            truckTypeSelectionMode: "Standard",
            truckTypeId: truckId,
            customTruckSpecification: null,
            bodyTypeId: null,
            trailerTypeId: null,
            requiredTempMinC: null,
            requiredTempMaxC: null,
            tempControlMode: null,
            requiresSpecialPermit: true,
            freightPriceAmount: 180000m,
            loadCurrency: "YER",
            originRegionId: originRegionId,
            originCityId: originCityId,
            originLogisticsHubId: null,
            originDistrictId: null,
            originLatitude: 15.3694m,
            originLongitude: 44.1910m,
            destinationRegionId: destRegionId,
            destinationCityId: destCityId,
            destinationLogisticsHubId: null,
            destinationDistrictId: null,
            stopCount: 2,
            pickupWindowStartUtc: now.AddHours(6),
            pickupWindowEndUtc: now.AddHours(10),
            deliveryDeadlineUtc: null,
            estimatedDistanceKm: 350m,
            estimatedDurationMinutes: null,
            snapshotPayloadJson: payloadJson,
            nowUtc: now);
        db.LoadPublishingSnapshots.Add(snap);
        await db.SaveChangesAsync(ct);

        // 1. Self-owner exclusion on GetPublishedLoadDetailsAsync
        var searchQuery = new PostGisMarketplaceSearchQuery(db, new StubCatalogDisplay());
        var ownerView = await searchQuery.GetPublishedLoadDetailsAsync(
            cycle.PublishingCycleId,
            new MarketplaceSearchVisibilityContext(null, true, now, ownerAccountId),
            ct);
        Assert.Null(ownerView);

        var otherView = await searchQuery.GetPublishedLoadDetailsAsync(
            cycle.PublishingCycleId,
            new MarketplaceSearchVisibilityContext(null, true, now, otherPartnerId),
            ct);
        Assert.NotNull(otherView);
        Assert.True(otherView!.RequiresDisclosureAcknowledgement);
        var validHash = otherView.DisclosureSnapshotHash!;
        Assert.False(string.IsNullOrWhiteSpace(validHash));

        // 2. Bidding disclosure matrix (no 500!)
        var bidSvc = new BiddingService(
            db,
            new ActorStub(otherUserId, otherPartnerId, HamoolaActorRoles.PartnerDispatcher, "TRANSPORT_PARTNER"),
            new StubEligibilityGate(),
            new StubGovernanceReader(),
            new StubGeoReader(),
            TimeProvider.System,
            new StubDepositReader(),
            new StubCatalogDisplay());

        var noAck = await bidSvc.SubmitBidAsync(
            cycle.PublishingCycleId,
            new SubmitBidRequest(170000m, ProposedTruckTypeId: truckId, IdempotencyKey: $"b1-{Guid.NewGuid():N}", DisclosureAcknowledged: false, DisclosureSnapshotHash: null),
            ct);
        Assert.False(noAck.IsSuccess);
        Assert.Equal("Marketplace.Disclosure.AcknowledgementRequired", noAck.Error!.Code);

        var missingHash = await bidSvc.SubmitBidAsync(
            cycle.PublishingCycleId,
            new SubmitBidRequest(170000m, ProposedTruckTypeId: truckId, IdempotencyKey: $"b2-{Guid.NewGuid():N}", DisclosureAcknowledged: true, DisclosureSnapshotHash: null),
            ct);
        Assert.False(missingHash.IsSuccess);
        Assert.Equal("Marketplace.Disclosure.SnapshotHashRequired", missingHash.Error!.Code);
        Assert.Equal(ErrorKind.Unprocessable, missingHash.Error.Kind);

        var staleHash = await bidSvc.SubmitBidAsync(
            cycle.PublishingCycleId,
            new SubmitBidRequest(170000m, ProposedTruckTypeId: truckId, IdempotencyKey: $"b3-{Guid.NewGuid():N}", DisclosureAcknowledged: true, DisclosureSnapshotHash: "stale-hash"),
            ct);
        Assert.False(staleHash.IsSuccess);
        Assert.Equal("Marketplace.Disclosure.SnapshotMismatch", staleHash.Error!.Code);
        Assert.Equal(ErrorKind.Conflict, staleHash.Error.Kind);

        var idemKey = $"b4-{Guid.NewGuid():N}";
        var validBid = await bidSvc.SubmitBidAsync(
            cycle.PublishingCycleId,
            new SubmitBidRequest(170000m, ProposedTruckTypeId: truckId, IdempotencyKey: idemKey, DisclosureAcknowledged: true, DisclosureSnapshotHash: validHash),
            ct);
        Assert.True(validBid.IsSuccess);

        var retryBid = await bidSvc.SubmitBidAsync(
            cycle.PublishingCycleId,
            new SubmitBidRequest(170000m, ProposedTruckTypeId: truckId, IdempotencyKey: idemKey, DisclosureAcknowledged: true, DisclosureSnapshotHash: validHash),
            ct);
        Assert.True(retryBid.IsSuccess);
        Assert.Equal(validBid.Value!.BidId, retryBid.Value!.BidId);

        await tx.RollbackAsync(ct);
    }
}
