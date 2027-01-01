using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Geography;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Governance;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Features.Bidding;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;
using Hamoola.Modules.Marketplace.Application.Features.Operations;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Publishing;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Operations;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

/// <summary>
/// L2 PostgreSQL integration tests (with full transaction rollback against hamoola_db_test)
/// covering PH03 Batch 4: Attachment Quarantine (403), Read-only Reversals/Disputes,
/// Shipper Marketplace Overview (masked BidRevisionHistory), CloseBidding (409 CycleVersion),
/// and Active LoadHold blocking Republish.
/// </summary>
public sealed class CycleLifecycleAndQuarantineTests
{
    private const string ConnStr = "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private sealed class MutableActorContext : ICurrentActorContext
    {
        public bool IsAuthenticated { get; set; } = true;
        public Guid? ActorUserId { get; set; }
        public Guid? AccountId { get; set; }
        public string ActorRole { get; set; } = HamoolaActorRoles.ShipperOwner;
        public string? AccountType { get; set; } = "Business";

        public bool IsInAnyRole(params string[] allowedRoles) =>
            IsAuthenticated && allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);

        public void SetAs(Guid userId, Guid accountId, string role, string? accountType = null)
        {
            IsAuthenticated = true;
            ActorUserId = userId;
            AccountId = accountId;
            ActorRole = role;
            AccountType = accountType;
        }
    }

    private sealed class PermissiveShipperGate : IShipperVerificationGate
    {
        public Task<Result> EnsureCanPublishLoadAsync(Guid actorUserId, Guid ownerAccountId, string loadSource = "ShipperLoad", CancellationToken ct = default)
            => Task.FromResult(Result.Success());
    }

    private sealed class StubClearSecurityDepositReader : Hamoola.BuildingBlocks.Finance.ISecurityDepositEligibilityReader
    {
        public Task<Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityDecisionDto> EvaluateEligibilityAsync(
            Guid ownerAccountId, string? actorRoleCode, string currencyCode, DateTimeOffset asOfUtc, CancellationToken ct = default)
            => Task.FromResult(new Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityDecisionDto(
                true,
                Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityStatuses.Eligible,
                Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityBlockReasons.None));

        public Task<Hamoola.BuildingBlocks.Finance.SecurityDepositStandingDto> GetStandingAsync(
            Guid ownerAccountId, string currencyCode, CancellationToken ct = default)
            => Task.FromResult(new Hamoola.BuildingBlocks.Finance.SecurityDepositStandingDto(currencyCode, 0m, false));
    }

    private sealed class PermissiveBidEligibilityGate : IProviderEligibilityGate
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

    private sealed class StubAccountDisplayReader : IAccountDisplayReader
    {
        public Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(
            IReadOnlyCollection<Guid> accountIds,
            CancellationToken ct = default)
        {
            var dict = accountIds.Distinct().ToDictionary(
                id => id,
                id => new AccountDisplaySummary(id, $"Test-{id.ToString("N")[..6]}", null, true));
            return Task.FromResult<IReadOnlyDictionary<Guid, AccountDisplaySummary>>(dict);
        }
    }

    private sealed class InMemoryAttachmentStorage : ILoadAttachmentStorage
    {
        private readonly Dictionary<string, byte[]> _files = new(StringComparer.Ordinal);

        public Task<StoredAttachmentObject> SaveAsync(
            Guid loadId,
            Guid attachmentId,
            string fileExtension,
            byte[] content,
            CancellationToken ct = default)
        {
            var key = $"{loadId:N}/{attachmentId:N}.{fileExtension.TrimStart('.')}";
            _files[key] = content;
            var sha = Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(content));
            return Task.FromResult(new StoredAttachmentObject("test-bucket", key, sha, content.LongLength));
        }

        public Task<Stream?> OpenReadAsync(string bucket, string objectKey, CancellationToken ct = default)
        {
            if (!_files.TryGetValue(objectKey, out var bytes))
            {
                return Task.FromResult<Stream?>(null);
            }
            return Task.FromResult<Stream?>(new MemoryStream(bytes, writable: false));
        }

        public Task DeleteIfExistsAsync(string bucket, string objectKey, CancellationToken ct = default)
        {
            _files.Remove(objectKey);
            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task Batch4_Quarantine_MaskedOverview_CloseBidding_And_HoldBlocksRepublish_PostgreSql()
    {
        var adminOpts = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(ConnStr, npgsql => npgsql.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        var trOpts = new DbContextOptionsBuilder<TransportRequestsDbContext>()
            .UseNpgsql(ConnStr, npgsql => npgsql.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        var mktOpts = new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(ConnStr, npgsql => npgsql.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var adminDb = new AdministrationDbContext(adminOpts);
        await using var trDb = new TransportRequestsDbContext(trOpts);
        await using var mktDb = new MarketplaceDbContext(mktOpts);

        await using var trTx = await trDb.Database.BeginTransactionAsync();
        await using var mktTx = await mktDb.Database.BeginTransactionAsync();

        try
        {
            var cities = await adminDb.Cities
                .AsNoTracking()
                .Where(c => c.IsActive)
                .OrderBy(c => c.CityId)
                .Take(2)
                .ToListAsync();
            Assert.True(cities.Count >= 2, "Expected at least 2 active seeded cities in administration.cities.");

            var cargoCategory = await adminDb.CargoCategories
                .AsNoTracking()
                .Where(c => c.IsActive)
                .OrderBy(c => c.IsPhotoRequired)
                .FirstAsync();
            var truckType = await adminDb.TruckTypes.AsNoTracking().FirstAsync(t => t.IsActive);
            var pkgUnit = await adminDb.PackagingUnits.AsNoTracking().FirstAsync(p => p.IsActive);

            var nowUtc = DateTimeOffset.UtcNow;
            var ownerUserId = Guid.NewGuid();
            var ownerAccountId = Guid.NewGuid();
            var otherShipperId = Guid.NewGuid();
            var carrierUserId = Guid.NewGuid();
            var carrierAccountId = Guid.NewGuid();
            var adminUserId = Guid.NewGuid();
            var financeAdminUserId = Guid.NewGuid();

            var actor = new MutableActorContext();
            actor.SetAs(ownerUserId, ownerAccountId, HamoolaActorRoles.ShipperOwner, "Business");

            var geoReader = new GeographyReferenceReader(adminDb);
            var governanceReader = new GovernancePolicyReader(adminDb);
            var catalogDisplay = new CatalogDisplayReader(adminDb);
            var accountDisplay = new StubAccountDisplayReader();
            var storage = new InMemoryAttachmentStorage();

            var publishService = new PublishLoadService(
                trDb,
                actor,
                new PermissiveShipperGate(),
                geoReader,
                governanceReader,
                new LoadLocationResolver(geoReader),
                new LoadItemsProcessor(geoReader),
                new MarketplacePublishingCoordinator(mktDb, TimeProvider.System),
                new MarketplaceCycleManagementGateway(mktDb, accountDisplay, TimeProvider.System),
                TimeProvider.System);

            var attachmentsService = new LoadAttachmentsService(
                trDb,
                actor,
                geoReader,
                governanceReader,
                storage,
                TimeProvider.System);

            var biddingService = new BiddingService(
                mktDb,
                actor,
                new PermissiveBidEligibilityGate(),
                governanceReader,
                geoReader,
                TimeProvider.System,
                new StubClearSecurityDepositReader());

            var adminOpsService = new AdminMarketplaceOperationsService(
                mktDb,
                new TransportLoadOperationsGateway(trDb, TimeProvider.System),
                catalogDisplay,
                accountDisplay,
                actor,
                TimeProvider.System);

            // 1. Seed Draft Load + 2 Stops + 1 Item + 1 Clean CargoPhoto + 1 CargoDocument
            var load = Load.CreateDraft(ownerAccountId, "ShipperLoad", "Spot", idempotencyKey: null, nowUtc);
            load.UpdateDraftDetails(
                shipperReferenceNumber: "REF-B4-01",
                externalClientName: null,
                externalClientReference: null,
                primaryCargoCategoryId: cargoCategory.CargoCategoryId,
                customCargoCategoryName: null,
                weightInputMode: "EstimatedTotalWeightAllowed",
                enteredWeightValue: 1500m,
                preferredWeightUnitId: null,
                estimatedTotalWeightKg: 1500m,
                estimatedTotalVolumeCbm: 12m,
                pickupWindowStartUtc: nowUtc.AddDays(2),
                pickupWindowEndUtc: nowUtc.AddDays(3),
                deliveryDeadlineUtc: nowUtc.AddDays(5),
                estimatedDistanceKm: 280m,
                truckTypeSelectionMode: "Standard",
                selectedPresetId: null,
                truckTypeId: truckType.TruckTypeId,
                customTruckSpecification: null,
                bodyTypeId: null,
                trailerTypeId: null,
                requiredTempMinC: null,
                requiredTempMaxC: null,
                tempControlMode: null,
                requiresSpecialPermit: false,
                handlingInstructions: "Handle carefully",
                declaredCargoValue: null,
                declaredCargoCurrencyCode: null,
                isNegotiable: true,
                freightPriceAmount: 65000m,
                loadCurrency: "YER",
                nowUtc: nowUtc,
                isInitialCreate: true);
            trDb.Loads.Add(load);
            await trDb.SaveChangesAsync();

            var pickupStop = LoadLocation.Create(
                load.LoadId, "Pickup", 1, cities[0].RegionId, cities[0].CityId, null, null, null, null,
                null, null, null, "Pickup Depot", null, null, nowUtc.AddDays(2), nowUtc.AddDays(3), "Ali", "770000001");
            var dropoffStop = LoadLocation.Create(
                load.LoadId, "Dropoff", 2, cities[1].RegionId, cities[1].CityId, null, null, null, null,
                null, null, null, "Dropoff Depot", null, null, nowUtc.AddDays(4), nowUtc.AddDays(5), "Saeed", "770000002");
            trDb.LoadLocations.AddRange(pickupStop, dropoffStop);
            await trDb.SaveChangesAsync();

            trDb.LoadItems.Add(LoadItem.Create(
                load.LoadId, 1, pickupStop.LoadLocationId, dropoffStop.LoadLocationId,
                "Cement Bags", 30m, pkgUnit.PackagingUnitId, null, 50m,
                null, null, null, 0.4m, true, null));

            var cleanPhotoId = Guid.NewGuid();
            var storedPhoto = await storage.SaveAsync(load.LoadId, cleanPhotoId, "jpg", [0xFF, 0xD8, 0xFF, 0xE0]);
            trDb.LoadAttachments.Add(LoadAttachment.CreateUploadedClean(
                cleanPhotoId, load.LoadId, ownerAccountId, "CargoPhoto", null, null, 1,
                "cargo.jpg", "image/jpeg", "jpg", storedPhoto.SizeBytes, storedPhoto.Sha256Hex,
                storedPhoto.Bucket, storedPhoto.ObjectKey, nowUtc));

            var docAttachmentId = Guid.NewGuid();
            var docBytes = "QUARANTINE-TEST-IMAGE"u8.ToArray();
            var storedDoc = await storage.SaveAsync(load.LoadId, docAttachmentId, "jpg", docBytes);
            trDb.LoadAttachments.Add(LoadAttachment.CreateUploadedClean(
                docAttachmentId, load.LoadId, ownerAccountId, "CargoPhoto", null, null, 2,
                "flagged.jpg", "image/jpeg", "jpg", storedDoc.SizeBytes, storedDoc.Sha256Hex,
                storedDoc.Bucket, storedDoc.ObjectKey, nowUtc));

            await trDb.SaveChangesAsync();

            var publishRes = await publishService.PublishAsync(
                load.LoadId,
                new PublishLoadRequest("OpenBidding", "AllProviders", "OpenMarketplaceOnly", nowUtc.AddHours(12)),
                CancellationToken.None);
            Assert.True(publishRes.IsSuccess, publishRes.Error?.Code);
            var cycle1Id = publishRes.Value!.PublishingCycleId;

            // 2. Empty read-only reversals/disputes & role enforcement
            var shipperReversals = await adminOpsService.ListReversalRequestsAsync();
            Assert.False(shipperReversals.IsSuccess);
            Assert.Equal(ErrorKind.Forbidden, shipperReversals.Error!.Kind);

            actor.SetAs(financeAdminUserId, financeAdminUserId, HamoolaActorRoles.FinanceAdmin);
            var financeReversals = await adminOpsService.ListReversalRequestsAsync();
            var financeDisputes = await adminOpsService.ListDisputesAsync();
            Assert.True(financeReversals.IsSuccess);
            Assert.NotNull(financeReversals.Value);
            Assert.True(financeDisputes.IsSuccess);
            Assert.NotNull(financeDisputes.Value);

            // 3. QuarantineAttachment: FinanceAdmin denied (403), Admin succeeds (200), non-admin GetContent blocked (403)
            var financeQuarantine = await adminOpsService.QuarantineAttachmentAsync(
                load.LoadId, docAttachmentId, new QuarantineAttachmentRequest("Suspicious content"));
            Assert.False(financeQuarantine.IsSuccess);
            Assert.Equal(ErrorKind.Forbidden, financeQuarantine.Error!.Kind);

            actor.SetAs(adminUserId, adminUserId, HamoolaActorRoles.Admin);
            var adminQuarantine = await adminOpsService.QuarantineAttachmentAsync(
                load.LoadId, docAttachmentId, new QuarantineAttachmentRequest("Policy violation scan flag"));
            Assert.True(adminQuarantine.IsSuccess, adminQuarantine.Error?.Code);
            var quarantinedAtt = Assert.Single(adminQuarantine.Value!.Attachments, a => a.AttachmentId == docAttachmentId);
            Assert.Equal("Quarantined", quarantinedAtt.ScanStatus);
            Assert.Equal("Policy violation scan flag", quarantinedAtt.QuarantinedReason);

            // Admin CAN still download quarantined content
            var adminContentRes = await attachmentsService.GetContentAsync(load.LoadId, docAttachmentId, CancellationToken.None);
            Assert.True(adminContentRes.IsSuccess, adminContentRes.Error?.Code);
            await adminContentRes.Value!.Stream.DisposeAsync();

            // Owner (ShipperOwner) CANNOT download quarantined content (403)
            actor.SetAs(ownerUserId, ownerAccountId, HamoolaActorRoles.ShipperOwner, "Business");
            var ownerQuarantinedContent = await attachmentsService.GetContentAsync(load.LoadId, docAttachmentId, CancellationToken.None);
            Assert.False(ownerQuarantinedContent.IsSuccess);
            Assert.Equal(ErrorKind.Forbidden, ownerQuarantinedContent.Error!.Kind);

            // Carrier CANNOT download quarantined content (403)
            actor.SetAs(carrierUserId, carrierAccountId, HamoolaActorRoles.PartnerDispatcher);
            var carrierQuarantinedContent = await attachmentsService.GetContentAsync(load.LoadId, docAttachmentId, CancellationToken.None);
            Assert.False(carrierQuarantinedContent.IsSuccess);
            Assert.Equal(ErrorKind.Forbidden, carrierQuarantinedContent.Error!.Kind);

            // 4. Carrier submits + revises bid; Owner marketplace overview masks BidRevisionHistory
            var submitBid = await biddingService.SubmitBidAsync(
                cycle1Id,
                new SubmitBidRequest(62000m, ProposedTruckTypeId: truckType.TruckTypeId, ProposedVehicleSummary: "20T Flatbed"));
            Assert.True(submitBid.IsSuccess, submitBid.Error?.Code);

            var reviseBid = await biddingService.ReviseBidAsync(
                submitBid.Value!.BidId,
                new ReviseBidRequest(submitBid.Value.BidVersion, 60000m, ChangeReason: "Fuel discount"));
            Assert.True(reviseBid.IsSuccess, reviseBid.Error?.Code);

            // Verify non-owner gets 403 on marketplace-overview
            actor.SetAs(otherShipperId, otherShipperId, HamoolaActorRoles.ShipperOwner, "Business");
            var nonOwnerOverview = await publishService.GetMarketplaceOverviewAsync(load.LoadId);
            Assert.False(nonOwnerOverview.IsSuccess);
            Assert.Equal(ErrorKind.Forbidden, nonOwnerOverview.Error!.Kind);

            // Owner gets masked overview: IsEdited == true, LastRevisedAtUtc != null, zero revision history property
            actor.SetAs(ownerUserId, ownerAccountId, HamoolaActorRoles.ShipperOwner, "Business");
            var ownerOverview = await publishService.GetMarketplaceOverviewAsync(load.LoadId);
            Assert.True(ownerOverview.IsSuccess, ownerOverview.Error?.Code);
            Assert.Single(ownerOverview.Value!.Bids);
            var maskedBid = ownerOverview.Value.Bids[0];
            Assert.True(maskedBid.IsEdited);
            Assert.NotNull(maskedBid.LastRevisedAtUtc);
            Assert.Equal(60000m, maskedBid.OfferedAmount);
            Assert.Null(typeof(OwnerMarketplaceBidDto).GetProperty("Revisions"));
            Assert.Null(typeof(OwnerMarketplaceBidDto).GetProperty("RevisionHistory"));

            // 5. CloseBidding: 409 on stale CycleVersion, then succeeds on CycleVersion == 1
            var staleClose = await publishService.CloseBiddingAsync(
                load.LoadId,
                new CloseLoadBiddingRequest(CycleVersion: 99, ReasonNotes: "Stale attempt"));
            Assert.False(staleClose.IsSuccess);
            Assert.Equal(ErrorKind.Conflict, staleClose.Error!.Kind);

            var validClose = await publishService.CloseBiddingAsync(
                load.LoadId,
                new CloseLoadBiddingRequest(CycleVersion: 1, ReasonNotes: "Enough quotes received"));
            Assert.True(validClose.IsSuccess, validClose.Error?.Code);
            Assert.Equal("BiddingClosed", validClose.Value!.CycleStatus);
            Assert.Equal(2, validClose.Value.CycleVersion);

            var closedBid = await mktDb.Bids.AsNoTracking().FirstAsync(b => b.BidId == submitBid.Value.BidId);
            Assert.Equal("ExpiredOrClosed", closedBid.BidStatus);

            // 6. Active LoadHold blocks Republish; lifting LoadHold allows Republish
            actor.SetAs(adminUserId, adminUserId, HamoolaActorRoles.Admin);
            var loadDetailsBeforeHold = await adminOpsService.GetLoadDetailsAsync(load.LoadId);
            Assert.True(loadDetailsBeforeHold.IsSuccess);
            var placeHold = await adminOpsService.PlaceHoldAsync(
                load.LoadId,
                new PlaceLoadHoldRequest(
                    ConcurrencyVersion: loadDetailsBeforeHold.Value!.DraftVersion,
                    HoldCategory: "Operational",
                    ReasonCode: "DOC_REVIEW",
                    ReasonNotes: "Hold while verifying quarantined doc"));
            Assert.True(placeHold.IsSuccess, placeHold.Error?.Code);
            Assert.Equal("Suspended", placeHold.Value!.LoadStatus);

            actor.SetAs(ownerUserId, ownerAccountId, HamoolaActorRoles.ShipperOwner, "Business");
            var blockedRepublish = await publishService.RepublishAsync(
                load.LoadId,
                new PublishLoadRequest("OpenBidding", "AllProviders", "OpenMarketplaceOnly", nowUtc.AddHours(12)),
                CancellationToken.None);
            Assert.False(blockedRepublish.IsSuccess);
            Assert.Equal(ErrorKind.Conflict, blockedRepublish.Error!.Kind);
            Assert.Equal("TransportRequests.Loads.CannotRepublishWhileSuspended", blockedRepublish.Error.Code);

            // Lift hold -> load returns to Published (cycle1 stays BiddingClosed) -> Republish succeeds as Cycle 2
            actor.SetAs(adminUserId, adminUserId, HamoolaActorRoles.Admin);
            var loadWithHold = await adminOpsService.GetLoadDetailsAsync(load.LoadId);
            var activeHold = Assert.Single(loadWithHold.Value!.Holds, h => h.IsActive);
            var liftRes = await adminOpsService.LiftHoldAsync(
                load.LoadId,
                activeHold.HoldId,
                new LiftLoadHoldRequest(activeHold.ConcurrencyVersion, "Cleared after inspection"));
            Assert.True(liftRes.IsSuccess, liftRes.Error?.Code);
            Assert.Equal("Published", liftRes.Value!.LoadStatus);

            actor.SetAs(ownerUserId, ownerAccountId, HamoolaActorRoles.ShipperOwner, "Business");
            var republishRes = await publishService.RepublishAsync(
                load.LoadId,
                new PublishLoadRequest("OpenBidding", "AllProviders", "OpenMarketplaceOnly", nowUtc.AddHours(18)),
                CancellationToken.None);
            Assert.True(republishRes.IsSuccess, republishRes.Error?.Code);
            Assert.Equal(2, republishRes.Value!.CycleNumber);

            var historyReasons = await trDb.LoadStatusHistory
                .AsNoTracking()
                .Where(h => h.LoadId == load.LoadId)
                .OrderBy(h => h.OccurredAtUtc)
                .Select(h => h.ReasonCode)
                .ToListAsync();
            Assert.Contains("ATTACHMENT_QUARANTINED", historyReasons);
            Assert.Contains("BIDDING_CLOSED_BY_OWNER", historyReasons);
            Assert.Contains("LOAD_REPUBLISHED", historyReasons);
        }
        finally
        {
            await mktTx.RollbackAsync();
            await trTx.RollbackAsync();
        }
    }
}
