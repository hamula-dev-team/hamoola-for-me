using System.Security.Cryptography;
using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Governance;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Execution.Application.Abstractions;
using Hamoola.Modules.Execution.Application.Features.Execution;
using Hamoola.Modules.Execution.Application.Features.Outbox;
using Hamoola.Modules.Execution.Domain.Assignments;
using Hamoola.Modules.Execution.Domain.Outbox;
using Hamoola.Modules.Execution.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Operations;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Publishing;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.UnitTests.TransportRequests;

/// <summary>
/// L2 PostgreSQL integration tests for Task 1C.1 (DEC-PROD-026) running inside full rolled-back transactions
/// guarded by <see cref="TestDatabaseGuard"/>.
/// </summary>
public sealed class Task1C1DispatchDocumentsAndRuleArchiveTests
{
    private sealed class ActorStub(Guid userId, Guid accountId, string role, string accountType, string verification = "VERIFIED")
        : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => accountId;
        public string ActorRole => role;
        public string? AccountType => accountType;
        public string? VerificationStatus => verification;

        public bool IsInAnyRole(params string[] allowedRoles) =>
            IsAuthenticated && allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class FakeStorage : ILoadAttachmentStorage
    {
        public Dictionary<string, byte[]> Objects { get; } = new(StringComparer.Ordinal);
        public List<string> DeletedKeys { get; } = [];

        public Task<StoredAttachmentObject> SaveAsync(Guid loadId, Guid attachmentId, string fileExtension, byte[] content, CancellationToken ct = default)
        {
            var key = $"{loadId:N}/{attachmentId:N}.{fileExtension.TrimStart('.')}";
            Objects[key] = content;
            var sha = Convert.ToHexStringLower(SHA256.HashData(content));
            return Task.FromResult(new StoredAttachmentObject("test-bucket", key, sha, content.LongLength));
        }

        public Task<Stream?> OpenReadAsync(string bucket, string objectKey, CancellationToken ct = default) =>
            Task.FromResult<Stream?>(Objects.TryGetValue(objectKey, out var bytes) ? new MemoryStream(bytes) : null);

        public Task DeleteIfExistsAsync(string bucket, string objectKey, CancellationToken ct = default)
        {
            DeletedKeys.Add(objectKey);
            Objects.Remove(objectKey);
            return Task.CompletedTask;
        }
    }

    private sealed class StubGovernanceReader : IGovernancePolicyReader
    {
        public Task<GovernancePublishingContextDto> GetPublishingContextAsync(CancellationToken ct = default) =>
            Task.FromResult(new GovernancePublishingContextDto(
                SystemSettings: new GovernanceSystemSettingsDto(
                    SettingsVersion: 1,
                    MinPickupLeadMinutes: 60,
                    DefaultIndividualPickupWindowMinutes: 240,
                    MaxPickupAdvanceDays: 90,
                    PrePickupCutoffMinutes: 60,
                    MaxActiveDraftsPerOwner: 50,
                    MaxActivePublishedLoadsPerOwner: 50,
                    MaxStopsPerLoad: 10,
                    AllowMultistopForIndividual: true,
                    MaxItemsPerLoad: 20,
                    MaxCargoPhotosPerLoad: 6,
                    MaxSupportingDocsPerLoad: 10,
                    MaxCargoPhotoSizeMb: 10,
                    MaxSupportingDocSizeMb: 25,
                    MinNetworkPhaseMinutes: 15,
                    MaxNetworkPhaseMinutes: 240,
                    DefaultNetworkPhaseMinutes: 60,
                    MinBiddingWindowMinutes: 30,
                    MaxBiddingWindowMinutes: 10080,
                    MaxPublishingCyclesPerLoad: 5,
                    RequirePreHoldOnInstantBookPublish: false,
                    AllowOpenBiddingWithZeroBalance: true),
                AudiencePolicies: [],
                DistributionPolicies: [],
                PricingModePolicies: [],
                ActorPolicies: []));
    }

    private sealed class MutableGeoReader : IGeographyReferenceReader
    {
        public List<CatalogDocumentRequirementRuleSummary> Rules { get; set; } = [];
        public Dictionary<Guid, CatalogDocumentTypeSummary> DocTypes { get; } = new();

        public Task<CatalogDocumentTypeSummary?> GetActiveDocumentTypeAsync(Guid documentTypeId, CancellationToken ct = default) =>
            Task.FromResult(DocTypes.TryGetValue(documentTypeId, out var d) && d.IsActive ? d : null);

        public Task<CatalogDocumentTypeSummary?> GetDocumentTypeByIdAsync(Guid documentTypeId, CancellationToken ct = default) =>
            Task.FromResult(DocTypes.TryGetValue(documentTypeId, out var d) ? d : null);

        public Task<IReadOnlyList<CatalogDocumentRequirementRuleSummary>> GetActiveDocumentRequirementRulesAsync(CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<CatalogDocumentRequirementRuleSummary>>(Rules);

        public Task<CatalogCargoCategorySummary?> GetActiveCargoCategoryAsync(Guid cargoCategoryId, CancellationToken ct = default) =>
            Task.FromResult<CatalogCargoCategorySummary?>(null);

        public Task<CatalogCargoItemTypeSummary?> GetActiveCargoItemTypeAsync(Guid cargoItemTypeId, CancellationToken ct = default) =>
            Task.FromResult<CatalogCargoItemTypeSummary?>(null);

        public Task<GeoRegionSummary?> GetVerifiedRegionAsync(Guid regionId, CancellationToken ct = default) =>
            Task.FromResult<GeoRegionSummary?>(null);

        public Task<GeoCitySummary?> GetVerifiedCityAsync(Guid cityId, CancellationToken ct = default) =>
            Task.FromResult<GeoCitySummary?>(null);

        public Task<GeoDistrictSummary?> GetVerifiedDistrictAsync(Guid districtId, CancellationToken ct = default) =>
            Task.FromResult<GeoDistrictSummary?>(null);

        public Task<GeoLogisticsHubSummary?> GetVerifiedLogisticsHubAsync(Guid hubId, CancellationToken ct = default) =>
            Task.FromResult<GeoLogisticsHubSummary?>(null);

        public Task<GeoLogisticsHubAccessPointSummary?> GetVerifiedLogisticsHubAccessPointAsync(Guid accessPointId, CancellationToken ct = default) =>
            Task.FromResult<GeoLogisticsHubAccessPointSummary?>(null);

        public Task<IReadOnlyList<Guid>> ExpandRegionHierarchyIdsAsync(Guid regionId, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<Guid>>([]);

        public Task<bool> IsActiveCurrencyAsync(string currencyCode, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsActiveCargoCategoryAsync(Guid categoryId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsActiveCargoItemTypeForCategoryAsync(Guid itemTypeId, Guid categoryId, bool commercialEligible, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsCargoCategoryEligibleAsync(Guid categoryId, bool commercialEligible, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsActiveTruckSpecAsync(Guid truckTypeId, Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> DoesTruckSpecRequireTemperatureAsync(Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default) => Task.FromResult(false);
        public Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetActiveHandlingRequirementsAsync(IReadOnlyCollection<Guid> requirementIds, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<CatalogHandlingRequirementSummary>>([]);
        public Task<IReadOnlyList<CatalogHandlingRequirementSummary>> GetMandatoryHandlingRequirementsForSpecAsync(Guid? bodyTypeId, Guid? trailerTypeId, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<CatalogHandlingRequirementSummary>>([]);
        public Task<bool> IsActiveVehiclePresetAsync(Guid presetId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<bool> IsActiveWeightUnitAsync(Guid unitId, CancellationToken ct = default) => Task.FromResult(true);
        public Task<CatalogPackagingUnitSummary?> GetActivePackagingUnitAsync(Guid packagingUnitId, CancellationToken ct = default) =>
            Task.FromResult<CatalogPackagingUnitSummary?>(null);
        public Task<CatalogSearchMatchIds> FindCatalogIdsBySearchTermAsync(string searchTerm, CancellationToken ct = default) =>
            Task.FromResult(CatalogSearchMatchIds.Empty);
    }

    private static byte[] BuildPdfBytes(string tag)
    {
        var text = $"%PDF-1.4\n% Task1C1 {tag}\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n";
        return System.Text.Encoding.ASCII.GetBytes(text);
    }

    private static DbContextOptions<T> BuildOptions<T>(string connStr) where T : DbContext =>
        new DbContextOptionsBuilder<T>()
            .UseNpgsql(connStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

    private static Load CreatePublishedLoad(
        Guid ownerAccountId,
        Guid cargoCategoryId,
        string loadSource,
        DateTimeOffset nowUtc,
        bool withSnapshot,
        int cycle = 1)
    {
        var load = Load.CreateDraft(ownerAccountId, loadSource, "Spot", null, nowUtc);
        load.UpdateDraftDetails(
            shipperReferenceNumber: null,
            externalClientName: loadSource == "Outbound" ? "عميل اختبار" : null,
            externalClientReference: null,
            primaryCargoCategoryId: cargoCategoryId,
            customCargoCategoryName: null,
            weightInputMode: "EstimatedTotalWeightAllowed",
            enteredWeightValue: 10000m,
            preferredWeightUnitId: null,
            estimatedTotalWeightKg: 10000m,
            estimatedTotalVolumeCbm: null,
            pickupWindowStartUtc: nowUtc.AddHours(4),
            pickupWindowEndUtc: nowUtc.AddHours(8),
            deliveryDeadlineUtc: nowUtc.AddDays(2),
            estimatedDistanceKm: 100m,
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
            nowUtc: nowUtc,
            isInitialCreate: true);
        load.MarkPublished(nowUtc);
        if (withSnapshot)
        {
            load.MarkDocRulesSnapshotCaptured(cycle);
        }
        return load;
    }

    private static async Task<Guid> FetchAnyCargoCategoryIdAsync(TransportRequestsDbContext trDb)
    {
        var conn = trDb.Database.GetDbConnection();
        var shouldClose = conn.State != System.Data.ConnectionState.Open;
        if (shouldClose) await conn.OpenAsync();
        try
        {
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = "SELECT cargo_category_id FROM administration.cargo_categories WHERE is_active = true LIMIT 1";
            var obj = await cmd.ExecuteScalarAsync();
            Assert.NotNull(obj);
            return (Guid)obj!;
        }
        finally
        {
            if (shouldClose) await conn.CloseAsync();
        }
    }

    [Fact]
    public async Task Snapshot_PostPublishUpload_CarrierForbidden_InTransitGate_AndSafeReplace_WorkAtomically()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var trDb = new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr));
        await using var tx = await trDb.Database.BeginTransactionAsync();

        var nowUtc = DateTimeOffset.UtcNow;
        var ownerUserId = Guid.CreateVersion7();
        var ownerAccountId = Guid.CreateVersion7();
        var carrierUserId = Guid.CreateVersion7();
        var carrierAccountId = Guid.CreateVersion7();

        var gatePassId = Guid.Empty;
        var packingListId = Guid.Empty;
        await using (var cmd = trDb.Database.GetDbConnection().CreateCommand())
        {
            cmd.CommandText = "SELECT code, document_type_id FROM administration.document_types WHERE code IN ('GATE_PASS', 'PACKING_LIST')";
            await using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                var code = reader.GetString(0);
                var id = reader.GetGuid(1);
                if (code == "GATE_PASS") gatePassId = id;
                if (code == "PACKING_LIST") packingListId = id;
            }
        }
        Assert.NotEqual(Guid.Empty, gatePassId);
        Assert.NotEqual(Guid.Empty, packingListId);

        var geo = new MutableGeoReader();
        geo.DocTypes[gatePassId] = new CatalogDocumentTypeSummary(gatePassId, "GATE_PASS", false, true);
        geo.DocTypes[packingListId] = new CatalogDocumentTypeSummary(packingListId, "PACKING_LIST", false, true);

        var cargoCatId = await FetchAnyCargoCategoryIdAsync(trDb);
        var load = CreatePublishedLoad(ownerAccountId, cargoCatId, "ShipperLoad", nowUtc, withSnapshot: true, cycle: 1);
        load.SetOperationalStatus("EscrowFunded", nowUtc);
        trDb.Loads.Add(load);

        trDb.LoadDocumentRequirementSnapshots.Add(LoadDocumentRequirementSnapshot.Capture(
            load.LoadId, Guid.CreateVersion7(), 1, Guid.CreateVersion7(),
            gatePassId, "GATE_PASS", "تصريح دخول الميناء", "Port Gate Pass",
            "PortPickup", null, "RequiredBeforeDispatch", "مطلوب قبل الانطلاق", "Required before dispatch",
            true, nowUtc));
        trDb.LoadDocumentRequirementSnapshots.Add(LoadDocumentRequirementSnapshot.Capture(
            load.LoadId, Guid.CreateVersion7(), 1, Guid.CreateVersion7(),
            packingListId, "PACKING_LIST", "قائمة التعبئة", "Packing List",
            "CargoCategory", null, "Recommended", null, null,
            true, nowUtc));
        await trDb.SaveChangesAsync();

        var storage = new FakeStorage();
        var gov = new StubGovernanceReader();
        var ownerActor = new ActorStub(ownerUserId, ownerAccountId, HamoolaActorRoles.ShipperOwner, "SHIPPER_BUSINESS");
        var carrierActor = new ActorStub(carrierUserId, carrierAccountId, HamoolaActorRoles.PartnerDispatcher, "TRANSPORT_PARTNER");
        var ownerAttachments = new LoadAttachmentsService(trDb, ownerActor, geo, gov, storage, TimeProvider.System);
        var carrierAttachments = new LoadAttachmentsService(trDb, carrierActor, geo, gov, storage, TimeProvider.System);
        var gateway = new TransportLoadOperationsGateway(trDb, TimeProvider.System, geo);

        // 1. Admin changes live rules later — snapshot load MUST NOT be affected
        geo.Rules = [new CatalogDocumentRequirementRuleSummary(Guid.CreateVersion7(), packingListId, "PACKING_LIST", "PortPickup", null, "RequiredBeforeDispatch", true, "قائمة التعبئة", "Packing List")];

        // 2. Missing GATE_PASS blocks InTransit even if client says RouteDocumentsReady=true; PACKING_LIST Recommended stays non-blocking
        var readyBefore = await gateway.VerifyDispatchDocumentsReadinessAsync(load.LoadId);
        Assert.True(readyBefore.IsSuccess);
        Assert.False(readyBefore.Value!.IsReadyForDispatch);
        Assert.Single(readyBefore.Value.MissingMandatoryBeforeDispatch);
        Assert.Equal("GATE_PASS", readyBefore.Value.MissingMandatoryBeforeDispatch[0].DocumentTypeCode);

        var blockedSync = await gateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
            load.LoadId, "InTransit", null, carrierUserId, "PartnerDispatcher", "EXECUTION_IN_TRANSIT", "attempt"));
        Assert.False(blockedSync.IsSuccess);
        Assert.Equal("TransportRequests.Loads.DispatchDocumentsIncomplete", blockedSync.Error!.Code);

        // 3. Executing carrier cannot upload RequiredBeforeDispatch doc (403)
        var carrierUpload = await carrierAttachments.UploadAsync(
            load.LoadId,
            new UploadLoadAttachmentCommand("SupportingDocument", gatePassId, null, "gate.pdf", BuildPdfBytes("carrier")),
            CancellationToken.None);
        Assert.False(carrierUpload.IsSuccess);
        Assert.Equal(ErrorKind.Forbidden, carrierUpload.Error!.Kind);

        // 4. Owner uploads GATE_PASS after EscrowFunded -> succeeds & satisfies readiness
        var uploadRes = await ownerAttachments.UploadAsync(
            load.LoadId,
            new UploadLoadAttachmentCommand("SupportingDocument", gatePassId, null, "gate-pass-v1.pdf", BuildPdfBytes("v1")),
            CancellationToken.None);
        Assert.True(uploadRes.IsSuccess, uploadRes.Error?.Code);
        var v1Id = uploadRes.Value!.AttachmentId;

        var readyAfterUpload = await gateway.VerifyDispatchDocumentsReadinessAsync(load.LoadId);
        Assert.True(readyAfterUpload.IsSuccess);
        Assert.True(readyAfterUpload.Value!.IsReadyForDispatch);

        // 5. Post-publish DELETE is forbidden (must use safe Replace)
        var delRes = await ownerAttachments.DeleteAsync(load.LoadId, v1Id, CancellationToken.None);
        Assert.False(delRes.IsSuccess);
        Assert.Equal("TransportRequests.Loads.PostPublishUseReplaceInstead", delRes.Error!.Code);

        // 6. Failed replace (corrupt JPEG) preserves v1 untouched
        var badReplace = await ownerAttachments.ReplaceAsync(
            load.LoadId,
            v1Id,
            new UploadLoadAttachmentCommand("SupportingDocument", null, null, "bad.jpg", [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x01]),
            null,
            CancellationToken.None);
        Assert.False(badReplace.IsSuccess);
        Assert.True(await trDb.LoadAttachments.AsNoTracking().AnyAsync(a => a.AttachmentId == v1Id && !a.IsDeleted));

        // 7. LegalHold blocks replace (409)
        var v1Entity = await trDb.LoadAttachments.FirstAsync(a => a.AttachmentId == v1Id);
        v1Entity.SetLegalHold(true, Guid.CreateVersion7(), ownerUserId, "Active dispute evidence", nowUtc);
        await trDb.SaveChangesAsync();
        var heldReplace = await ownerAttachments.ReplaceAsync(
            load.LoadId,
            v1Id,
            new UploadLoadAttachmentCommand("SupportingDocument", null, null, "gate-pass-v2.pdf", BuildPdfBytes("v2")),
            null,
            CancellationToken.None);
        Assert.False(heldReplace.IsSuccess);
        Assert.Equal("TransportRequests.Loads.AttachmentUnderLegalHold", heldReplace.Error!.Code);
        v1Entity.SetLegalHold(false, null, ownerUserId, null, nowUtc);
        await trDb.SaveChangesAsync();

        // 8. Safe replace succeeds and preserves old record audit link
        var okReplace = await ownerAttachments.ReplaceAsync(
            load.LoadId,
            v1Id,
            new UploadLoadAttachmentCommand("SupportingDocument", null, null, "gate-pass-v2.pdf", BuildPdfBytes("v2")),
            null,
            CancellationToken.None);
        Assert.True(okReplace.IsSuccess, okReplace.Error?.Code);
        var v2Id = okReplace.Value!.AttachmentId;
        var oldAfter = await trDb.LoadAttachments.AsNoTracking().FirstAsync(a => a.AttachmentId == v1Id);
        Assert.True(oldAfter.IsDeleted);
        Assert.Equal(v2Id, oldAfter.ReplacedByAttachmentId);

        // 9. Quarantined replacement doc MUST block InTransit again
        var qRes = await gateway.QuarantineAttachmentAsync(load.LoadId, v2Id, Guid.CreateVersion7(), "Admin", "Suspicious file");
        Assert.True(qRes.IsSuccess);
        var readyWhileQuarantined = await gateway.VerifyDispatchDocumentsReadinessAsync(load.LoadId, includeOwnerInternalDetails: true);
        Assert.False(readyWhileQuarantined.Value!.IsReadyForDispatch);
        Assert.Equal("Quarantined", readyWhileQuarantined.Value.MissingMandatoryBeforeDispatch[0].Status);

        // 10. Replace quarantined doc with clean v3 -> InTransit succeeds and locks further mutations
        var v3Res = await ownerAttachments.ReplaceAsync(
            load.LoadId,
            v2Id,
            new UploadLoadAttachmentCommand("SupportingDocument", null, null, "gate-pass-v3.pdf", BuildPdfBytes("v3")),
            null,
            CancellationToken.None);
        Assert.True(v3Res.IsSuccess, v3Res.Error?.Code);

        var okSync = await gateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
            load.LoadId, "InTransit", null, carrierUserId, "PartnerDispatcher", "EXECUTION_IN_TRANSIT", "departed"));
        Assert.True(okSync.IsSuccess, okSync.Error?.Code);

        var postTransitReplace = await ownerAttachments.ReplaceAsync(
            load.LoadId,
            v3Res.Value!.AttachmentId,
            new UploadLoadAttachmentCommand("SupportingDocument", null, null, "gate-pass-v4.pdf", BuildPdfBytes("v4")),
            null,
            CancellationToken.None);
        Assert.False(postTransitReplace.IsSuccess);
        Assert.Equal("TransportRequests.Loads.DraftNotAvailable", postTransitReplace.Error!.Code);

        await tx.RollbackAsync();
    }

    [Fact]
    public async Task LegacyLoadWithoutSnapshot_AndDryLoadWithEmptySnapshot_DoNotBlockInTransit()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var trDb = new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr));
        await using var tx = await trDb.Database.BeginTransactionAsync();

        var nowUtc = DateTimeOffset.UtcNow;
        var ownerAccountId = Guid.CreateVersion7();
        var docId = Guid.CreateVersion7();

        var geo = new MutableGeoReader
        {
            Rules = [new CatalogDocumentRequirementRuleSummary(Guid.CreateVersion7(), docId, "GATE_PASS", "SpecialPermit", null, "RequiredBeforeDispatch", true, "تصريح", "Permit")]
        };

        var cargoCatId = await FetchAnyCargoCategoryIdAsync(trDb);
        var legacyLoad = CreatePublishedLoad(ownerAccountId, cargoCatId, "ShipperLoad", nowUtc, withSnapshot: false);
        legacyLoad.SetOperationalStatus("EscrowFunded", nowUtc);
        var drySnapshotLoad = CreatePublishedLoad(ownerAccountId, cargoCatId, "Outbound", nowUtc, withSnapshot: true, cycle: 1);
        drySnapshotLoad.SetOperationalStatus("EscrowFunded", nowUtc);
        trDb.Loads.AddRange(legacyLoad, drySnapshotLoad);
        await trDb.SaveChangesAsync();

        var gateway = new TransportLoadOperationsGateway(trDb, TimeProvider.System, geo);

        var legacyReady = await gateway.VerifyDispatchDocumentsReadinessAsync(legacyLoad.LoadId);
        Assert.True(legacyReady.Value!.IsReadyForDispatch);
        Assert.Equal("LegacyNoSnapshot", legacyReady.Value.EvaluationSource);

        var dryReady = await gateway.VerifyDispatchDocumentsReadinessAsync(drySnapshotLoad.LoadId);
        Assert.True(dryReady.Value!.IsReadyForDispatch);
        Assert.Equal("PublishSnapshot", dryReady.Value.EvaluationSource);
        Assert.Empty(dryReady.Value.Items);

        await tx.RollbackAsync();
    }

    [Fact]
    public async Task DocumentRequirementRule_ArchivePreservesRowAndOldValuesAudit_AndReportsDocTypeImpact()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var adminDb = new AdministrationDbContext(BuildOptions<AdministrationDbContext>(connStr));
        await using var tx = await adminDb.Database.BeginTransactionAsync();

        var adminActor = new ActorStub(Guid.CreateVersion7(), Guid.CreateVersion7(), HamoolaActorRoles.SuperAdmin, "STAFF");
        var guard = new GeographyAccessGuard(adminActor);
        var mutation = new CatalogMutationSupport(adminDb, adminActor);
        var rulesSvc = new DocumentRequirementRulesService(adminDb, guard, mutation, adminActor, TimeProvider.System);
        var docTypesSvc = new DocumentTypesService(adminDb, guard, mutation, TimeProvider.System);

        var docType = await adminDb.DocumentTypes.AsNoTracking().FirstAsync(d => d.IsActive && !d.RequiresCustomDescription);
        var nowUtc = DateTimeOffset.UtcNow;
        var existingTemp = await adminDb.DocumentRequirementRules
            .FirstOrDefaultAsync(r => r.IsActive && !r.IsArchived && r.DocumentTypeId == docType.DocumentTypeId && r.TriggerKind == "TemperatureControl");
        DocumentRequirementRule targetRule;
        if (existingTemp is not null)
        {
            targetRule = existingTemp;
        }
        else
        {
            var rule = DocumentRequirementRule.Create(
                docType.DocumentTypeId,
                "TemperatureControl",
                null,
                "RequiredBeforeDispatch",
                "ملاحظة قديمة",
                "Old note",
                999,
                nowUtc);
            adminDb.DocumentRequirementRules.Add(rule);
            await adminDb.SaveChangesAsync();
            targetRule = rule;
        }

        var impactBefore = await docTypesSvc.GetRuleImpactAsync(docType.DocumentTypeId, CancellationToken.None);
        Assert.True(impactBefore.IsSuccess);
        Assert.True(impactBefore.Value!.ActiveRulesCount >= 1);

        var archiveRes = await rulesSvc.ArchiveAsync(
            targetRule.RuleId,
            new ArchiveDocumentRequirementRuleRequest("Policy retired in 1C.1 test"),
            CancellationToken.None);
        Assert.True(archiveRes.IsSuccess, archiveRes.Error?.Code);

        var archivedRow = await adminDb.DocumentRequirementRules.AsNoTracking().FirstAsync(r => r.RuleId == targetRule.RuleId);
        Assert.True(archivedRow.IsArchived);
        Assert.False(archivedRow.IsActive);
        Assert.NotNull(archivedRow.ArchivedAtUtc);
        Assert.Equal("Policy retired in 1C.1 test", archivedRow.ArchiveReason);

        var audit = await adminDb.AdminAuditLogs.AsNoTracking()
            .FirstOrDefaultAsync(a => a.TargetEntityId == targetRule.RuleId && a.ActionCode == "DOCUMENT_REQUIREMENT_RULE_ARCHIVED");
        Assert.NotNull(audit);
        Assert.False(string.IsNullOrWhiteSpace(audit!.PreviousStateJson));
        Assert.Contains(targetRule.RequirementStage, audit.PreviousStateJson);

        var reactivateRes = await rulesSvc.ToggleActiveAsync(targetRule.RuleId, new CatalogToggleActiveRequest(true, null), CancellationToken.None);
        Assert.False(reactivateRes.IsSuccess);
        Assert.Equal("Administration.CargoCatalogs.RuleArchived", reactivateRes.Error!.Code);

        await tx.RollbackAsync();
    }

    private sealed class PermissiveShipperGate : IShipperVerificationGate
    {
        public Task<Result> EnsureCanPublishLoadAsync(Guid actorUserId, Guid ownerAccountId, string loadSource = "ShipperLoad", CancellationToken ct = default)
            => Task.FromResult(Result.Success());
    }

    private sealed class StubAccountDisplayReader : IAccountDisplayReader
    {
        public Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(
            IReadOnlyCollection<Guid> accountIds, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, AccountDisplaySummary>>(
                accountIds.Distinct().ToDictionary(id => id, id => new AccountDisplaySummary(id, $"Test-{id:N}"[..11], null, true)));
    }

    private sealed class StubMarketplaceExecutionGateway : IMarketplaceExecutionGateway
    {
        public Task<AwardExecutionContextDto?> GetAwardContextByLoadAsync(Guid loadId, CancellationToken ct = default)
            => Task.FromResult<AwardExecutionContextDto?>(null);

        public Task<AwardExecutionContextDto?> GetAwardContextByAwardIdAsync(Guid awardId, CancellationToken ct = default)
            => Task.FromResult<AwardExecutionContextDto?>(null);

        public Task<IReadOnlyList<AwardExecutionContextDto>> ListActiveFundedAwardsForProviderAsync(Guid providerAccountId, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<AwardExecutionContextDto>>([]);

        public Task<Result> MarkAwardCompletedAsync(Guid awardId, DateTimeOffset completedAtUtc, CancellationToken ct = default)
            => Task.FromResult(Result.Success());
    }

    private sealed class StubFinanceEscrowGateway : IFinanceEscrowGateway
    {
        public Task<Result<AwardEscrowHoldResult>> ExecuteAwardEscrowHoldAsync(ExecuteAwardEscrowHoldCommand command, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<Result<EscrowDispositionResult>> CreateEscrowDispositionAsync(CreateEscrowDispositionCommand command, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<Result> TriggerEscrowCompensationAsync(TriggerEscrowCompensationCommand command, CancellationToken ct = default)
            => throw new NotSupportedException();
    }

    private sealed class StubFleetReader : IFleetResourceReader
    {
        public Task<ProviderFleetSnapshotDto> GetProviderFleetSnapshotAsync(Guid providerAccountId, CancellationToken ct = default)
            => Task.FromResult(new ProviderFleetSnapshotDto(providerAccountId, "Carrier", false, [], []));
    }

    private sealed class StubFileStorage : IFileStorageService
    {
        public int MaxFileSizeBytes => 10_000_000;
        public bool IsAllowedDocumentPayload(ReadOnlySpan<byte> content, string declaredMimeType, out string normalizedMimeType, out string extension)
        {
            normalizedMimeType = declaredMimeType;
            extension = ".pdf";
            return true;
        }
        public Task<StoredFileDescriptor> SaveVerificationDocumentAsync(Guid userId, Guid requestId, string documentType, string declaredMimeType, ReadOnlyMemory<byte> content, CancellationToken ct)
            => throw new NotSupportedException();
        public Task<RetrievedFileStream?> OpenReadAsync(string storageKey, CancellationToken ct)
            => Task.FromResult<RetrievedFileStream?>(null);
        public Task DeleteIfExistsAsync(string storageKey, CancellationToken ct) => Task.CompletedTask;
    }

    private sealed class StubOtpProtector : IOtpSecretProtector
    {
        public string ProtectOtp(string plainOtp) => plainOtp;
        public string? TryUnprotectOtp(string? protectedPayload) => protectedPayload;
    }

    private sealed class FailingSaveExecutionDbContext(IExecutionDbContext inner, Func<Exception?> faultFactory)
        : IExecutionDbContext
    {
        public DbSet<LoadAssignment> LoadAssignments => inner.LoadAssignments;
        public DbSet<CapacityCommitment> CapacityCommitments => inner.CapacityCommitments;
        public DbSet<LoadExecutionEvent> LoadExecutionEvents => inner.LoadExecutionEvents;
        public DbSet<Hamoola.Modules.Execution.Domain.Delivery.DeliveryProof> DeliveryProofs => inner.DeliveryProofs;
        public DbSet<Hamoola.Modules.Execution.Domain.Claims.PostClosureClaim> PostClosureClaims => inner.PostClosureClaims;
        public DbSet<Hamoola.Modules.Execution.Domain.Ratings.TripRating> TripRatings => inner.TripRatings;
        public DbSet<ExecutionOutboxMessage> OutboxMessages => inner.OutboxMessages;
        public void ClearTrackedChanges() => inner.ClearTrackedChanges();
        public Task<T> ExecuteWithAdvisoryLockAsync<T>(string lockKey, Func<CancellationToken, Task<T>> action, Func<T, bool> shouldCommit, CancellationToken cancellationToken = default)
            => inner.ExecuteWithAdvisoryLockAsync(lockKey, action, shouldCommit, cancellationToken);
        public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            if (faultFactory() is { } ex) throw ex;
            return inner.SaveChangesAsync(cancellationToken);
        }
    }

    private sealed class InterceptingTransportGateway(
        ITransportLoadOperationsGateway inner,
        Func<AdminLoadStatusSyncCommand, Result<AdminLoadStatusSyncResult>?>? intercept = null)
        : ITransportLoadOperationsGateway
    {
        public Task<IReadOnlyList<AdminLoadOperationSourceDto>> ListOperationalLoadsAsync(CancellationToken ct = default)
            => inner.ListOperationalLoadsAsync(ct);
        public Task<AdminLoadOperationSourceDto?> GetOperationalLoadByIdAsync(Guid loadId, CancellationToken ct = default)
            => inner.GetOperationalLoadByIdAsync(loadId, ct);
        public Task<Result> QuarantineAttachmentAsync(Guid loadId, Guid attachmentId, Guid adminUserId, string actorRole, string reason, CancellationToken ct = default)
            => inner.QuarantineAttachmentAsync(loadId, attachmentId, adminUserId, actorRole, reason, ct);
        public Task<Result<DispatchDocumentsReadinessDto>> VerifyDispatchDocumentsReadinessAsync(Guid loadId, bool includeOwnerInternalDetails = false, CancellationToken ct = default)
            => inner.VerifyDispatchDocumentsReadinessAsync(loadId, includeOwnerInternalDetails, ct);
        public Task<Result<AdminLoadStatusSyncResult>> SyncLoadStatusAsync(AdminLoadStatusSyncCommand command, CancellationToken ct = default)
            => intercept?.Invoke(command) is { } res ? Task.FromResult(res) : inner.SyncLoadStatusAsync(command, ct);
    }

    private static async Task<(Guid LoadId, Guid PublishingCycleId, Guid GatePassId, Guid DeliveryOrderId)> SeedPublishableLoadAsync(
        AdministrationDbContext adminDb,
        TransportRequestsDbContext trDb,
        MarketplaceDbContext mktDb,
        ICurrentActorContext actor,
        bool requiresSpecialPermit,
        bool usePortPickup,
        bool publish)
    {
        var cities = await (
            from ci in adminDb.Cities.AsNoTracking()
            join r in adminDb.Regions.AsNoTracking() on ci.RegionId equals r.RegionId
            join co in adminDb.Countries.AsNoTracking() on r.CountryId equals co.CountryId
            where ci.IsActive && !ci.IsOtherOption && r.IsActive && r.AdminLevel == 1 && co.IsoAlpha2 == "YE"
            orderby ci.CityId
            select new { ci.CityId, ci.RegionId }).Take(2).ToListAsync();
        Assert.Equal(2, cities.Count);

        Guid? portHubId = null;
        Guid? portRegionId = null;
        Guid? portCityId = null;
        if (usePortPickup)
        {
            var hub = await (
                from h in adminDb.LogisticsHubs.AsNoTracking()
                join ci in adminDb.Cities.AsNoTracking() on h.CityId equals ci.CityId
                where h.IsActive && h.HubKind == "Port" && ci.IsActive && !ci.IsOtherOption && ci.RegionId == h.RegionId
                select new { h.HubId, h.RegionId, ci.CityId }
            ).FirstAsync();
            portHubId = hub.HubId;
            portRegionId = hub.RegionId;
            portCityId = hub.CityId;
        }

        var docIds = await adminDb.DocumentTypes.AsNoTracking()
            .Where(d => d.Code == "GATE_PASS" || d.Code == "DELIVERY_ORDER")
            .ToDictionaryAsync(d => d.Code, d => d.DocumentTypeId);

        var cargoCat = await adminDb.CargoCategories.AsNoTracking()
            .Where(c => c.IsActive && !c.IsPhotoRequired && !c.IsRestrictedOrHazardous && c.VisibleToIndividualShipper)
            .OrderBy(c => c.CargoCategoryId)
            .FirstAsync();
        var truckType = await adminDb.TruckTypes.AsNoTracking().Where(t => t.IsActive).OrderBy(t => t.TruckTypeId).FirstAsync();
        var pkgUnit = await adminDb.PackagingUnits.AsNoTracking().Where(p => p.IsActive && !p.RequiresCustomDescription).OrderBy(p => p.PackagingUnitId).FirstAsync();

        var geoReader = new GeographyReferenceReader(adminDb);
        var govReader = new GovernancePolicyReader(adminDb);
        var locResolver = new LoadLocationResolver(geoReader);
        var itemsProc = new LoadItemsProcessor(geoReader);
        var draftsSvc = new LoadDraftsService(trDb, actor, geoReader, govReader, locResolver, itemsProc, new FakeStorage(), TimeProvider.System);
        var nowUtc = DateTimeOffset.UtcNow;

        var createRes = await draftsSvc.CreateDraftAsync(new UpsertLoadDraftRequest(
            LoadSource: "ShipperLoad",
            BookingModel: "Spot",
            PrimaryCargoCategoryId: cargoCat.CargoCategoryId,
            EstimatedTotalWeightKg: 5000m,
            PickupWindowStartUtc: nowUtc.AddDays(2),
            PickupWindowEndUtc: nowUtc.AddDays(2).AddHours(6),
            DeliveryDeadlineUtc: nowUtc.AddDays(4),
            TruckTypeSelectionMode: "Standard",
            TruckTypeId: truckType.TruckTypeId,
            RequiresSpecialPermit: requiresSpecialPermit,
            IsNegotiable: true,
            LoadCurrency: "YER",
            Locations:
            [
                new UpsertLoadLocationItem("Pickup", 1, portRegionId ?? cities[0].RegionId, portCityId ?? cities[0].CityId, portHubId),
                new UpsertLoadLocationItem("Dropoff", 2, cities[1].RegionId, cities[1].CityId),
            ],
            Items:
            [
                new UpsertLoadItemRequest(1, ItemDescription: "Test dry pallet", Quantity: 5, PackagingUnitId: pkgUnit.PackagingUnitId, UnitWeightKg: 1000m),
            ]), CancellationToken.None);
        Assert.True(createRes.IsSuccess, createRes.Error?.Code);

        var loadId = createRes.Value!.LoadId;
        if (!publish)
        {
            return (loadId, Guid.Empty, docIds["GATE_PASS"], docIds["DELIVERY_ORDER"]);
        }

        var cycleGw = new MarketplaceCycleManagementGateway(mktDb, new StubAccountDisplayReader(), TimeProvider.System);
        var publishSvc = new PublishLoadService(
            trDb, actor, new PermissiveShipperGate(), geoReader, govReader, locResolver, itemsProc,
            new MarketplacePublishingCoordinator(mktDb, TimeProvider.System), cycleGw, TimeProvider.System);
        var pubRes = await publishSvc.PublishAsync(loadId, new PublishLoadRequest(
            PricingMode: "OpenBidding",
            Audience: "AllProviders",
            DistributionScope: "OpenMarketplaceOnly",
            IdempotencyKey: $"t1c1-{Guid.CreateVersion7():N}",
            RowVersion: createRes.Value.RowVersion), CancellationToken.None);
        Assert.True(pubRes.IsSuccess, pubRes.Error?.Code);
        return (loadId, pubRes.Value!.PublishingCycleId, docIds["GATE_PASS"], docIds["DELIVERY_ORDER"]);
    }

    private static async Task CleanupTestLoadAsync(
        TransportRequestsDbContext trDb,
        MarketplaceDbContext? mktDb,
        ExecutionDbContext? execDb,
        Guid loadId,
        Guid? assignmentId = null)
    {
        if (execDb is not null && assignmentId.HasValue)
        {
            await using var tx = await execDb.Database.BeginTransactionAsync();
            await execDb.Database.ExecuteSqlRawAsync("SET LOCAL session_replication_role = 'replica';");
            await execDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM execution.outbox_messages WHERE aggregate_id = {assignmentId.Value}");
            await execDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM execution.load_execution_events WHERE assignment_id = {assignmentId.Value}");
            await execDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM execution.load_assignments WHERE assignment_id = {assignmentId.Value}");
            await tx.CommitAsync();
        }

        await using (var tx = await trDb.Database.BeginTransactionAsync())
        {
            await trDb.Database.ExecuteSqlRawAsync("SET LOCAL session_replication_role = 'replica';");
            await trDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM transport_requests.load_document_requirement_snapshots WHERE load_id = {loadId}");
            await trDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM transport_requests.load_attachments WHERE load_id = {loadId}");
            await trDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM transport_requests.outbox_messages WHERE source_operation_id = {loadId}");
            await trDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM transport_requests.load_status_history WHERE load_id = {loadId}");
            await trDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM transport_requests.load_locations WHERE load_id = {loadId}");
            await trDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM transport_requests.load_items WHERE load_id = {loadId}");
            await trDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM transport_requests.loads WHERE load_id = {loadId}");
            await tx.CommitAsync();
        }

        if (mktDb is not null)
        {
            await using var tx = await mktDb.Database.BeginTransactionAsync();
            await mktDb.Database.ExecuteSqlRawAsync("SET LOCAL session_replication_role = 'replica';");
            await mktDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM marketplace.load_public_search_index WHERE publishing_cycle_id IN (SELECT publishing_cycle_id FROM marketplace.load_publishing_cycles WHERE load_id = {loadId})");
            await mktDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM marketplace.load_publishing_snapshots WHERE publishing_cycle_id IN (SELECT publishing_cycle_id FROM marketplace.load_publishing_cycles WHERE load_id = {loadId})");
            await mktDb.Database.ExecuteSqlInterpolatedAsync($"DELETE FROM marketplace.load_publishing_cycles WHERE load_id = {loadId}");
            await tx.CommitAsync();
        }
    }

    // T1 (Point 1): Snapshot survives DocumentType deactivation + visibility flip; Draft remains blocked.
    [Fact]
    public async Task T1_DeactivatedDocumentType_AllowsSnapshotPostPublishUploadAndReplace_ButBlocksNewDraft()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var adminDb = new AdministrationDbContext(BuildOptions<AdministrationDbContext>(connStr));
        await using var trDb = new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr));
        await using var mktDb = new MarketplaceDbContext(BuildOptions<MarketplaceDbContext>(connStr));

        var ownerUserId = Guid.CreateVersion7();
        var ownerAccountId = Guid.CreateVersion7();
        var ownerActor = new ActorStub(ownerUserId, ownerAccountId, HamoolaActorRoles.ShipperOwner, "SHIPPER_BUSINESS");

        Guid createdLoadId = Guid.Empty;
        Guid createdCycleId = Guid.Empty;
        Guid transitPermitId = Guid.Empty;
        bool originalActive = true;
        bool originalIndVisible = true;
        var adminTx = await adminDb.Database.BeginTransactionAsync();
        try
        {
            var seeded = await SeedPublishableLoadAsync(adminDb, trDb, mktDb, ownerActor, requiresSpecialPermit: true, usePortPickup: false, publish: true);
            createdLoadId = seeded.LoadId;
            createdCycleId = seeded.PublishingCycleId;

            var tpRow = await adminDb.DocumentTypes.FirstAsync(d => d.Code == "TRANSIT_PERMIT");
            transitPermitId = tpRow.DocumentTypeId;
            originalActive = tpRow.IsActive;
            originalIndVisible = tpRow.VisibleToIndividualShipper;

            // Simulate Admin deactivating TRANSIT_PERMIT and changing visibility AFTER publish
            tpRow.SetActive(false, DateTimeOffset.UtcNow);
            tpRow.Update(tpRow.NameAr, tpRow.NameEn, false, tpRow.SortOrder, DateTimeOffset.UtcNow);
            await adminDb.SaveChangesAsync();

            var geoReader = new GeographyReferenceReader(adminDb);
            var storage = new FakeStorage();
            var ownerAttachments = new LoadAttachmentsService(trDb, ownerActor, geoReader, new StubGovernanceReader(), storage, TimeProvider.System);
            var gateway = new TransportLoadOperationsGateway(trDb, TimeProvider.System, geoReader);

            // Readiness MUST still block while TRANSIT_PERMIT is missing
            var readyMissing = await gateway.VerifyDispatchDocumentsReadinessAsync(createdLoadId, includeOwnerInternalDetails: true);
            Assert.True(readyMissing.IsSuccess);
            Assert.False(readyMissing.Value!.IsReadyForDispatch);

            // Owner MUST STILL be able to upload & replace the frozen snapshot document!
            var upRes = await ownerAttachments.UploadAsync(
                createdLoadId,
                new UploadLoadAttachmentCommand("SupportingDocument", transitPermitId, null, "tp-v1.pdf", BuildPdfBytes("tp1")),
                CancellationToken.None);
            Assert.True(upRes.IsSuccess, upRes.Error?.Code);

            var repRes = await ownerAttachments.ReplaceAsync(
                createdLoadId,
                upRes.Value!.AttachmentId,
                new UploadLoadAttachmentCommand("SupportingDocument", null, null, "tp-v2.pdf", BuildPdfBytes("tp2")),
                null,
                CancellationToken.None);
            Assert.True(repRes.IsSuccess, repRes.Error?.Code);

            var readyOk = await gateway.VerifyDispatchDocumentsReadinessAsync(createdLoadId, includeOwnerInternalDetails: true);
            Assert.True(readyOk.Value!.IsReadyForDispatch);

            // Meanwhile a brand-new Draft upload using the deactivated type MUST fail with 422 DocumentTypeNotActive
            var draft = Load.CreateDraft(ownerAccountId, "ShipperLoad", "Spot", null, DateTimeOffset.UtcNow);
            trDb.Loads.Add(draft);
            await trDb.SaveChangesAsync();
            var draftUp = await ownerAttachments.UploadAsync(
                draft.LoadId,
                new UploadLoadAttachmentCommand("SupportingDocument", transitPermitId, null, "draft-tp.pdf", BuildPdfBytes("dtp")),
                CancellationToken.None);
            Assert.False(draftUp.IsSuccess);
            Assert.Equal("TransportRequests.Loads.DocumentTypeNotActive", draftUp.Error!.Code);
            trDb.Loads.Remove(draft);
            await trDb.SaveChangesAsync();
        }
        finally
        {
            await adminTx.RollbackAsync();
            if (createdLoadId != Guid.Empty)
            {
                await CleanupTestLoadAsync(trDb, mktDb, null, createdLoadId);
            }
            _ = createdCycleId;
            _ = originalActive;
            _ = originalIndVisible;
        }
    }

    // T2 (Point 2): Individual shipper cannot publish a load requiring commercial-only RequiredBeforeDispatch docs.
    [Fact]
    public async Task T2_IndividualShipper_BlockedFromPublishingPortPickupRequiringCommercialOnlyDocs_AndNoUnfulfillableSnapshot()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var adminDb = new AdministrationDbContext(BuildOptions<AdministrationDbContext>(connStr));
        await using var trDb = new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr));
        await using var mktDb = new MarketplaceDbContext(BuildOptions<MarketplaceDbContext>(connStr));
        await using var trTx = await trDb.Database.BeginTransactionAsync();

        var indActor = new ActorStub(Guid.CreateVersion7(), Guid.CreateVersion7(), HamoolaActorRoles.ShipperOwner, "SHIPPER_INDIVIDUAL");
        var seeded = await SeedPublishableLoadAsync(adminDb, trDb, mktDb, indActor, requiresSpecialPermit: false, usePortPickup: true, publish: false);

        var geoReader = new GeographyReferenceReader(adminDb);
        var govReader = new GovernancePolicyReader(adminDb);
        var locResolver = new LoadLocationResolver(geoReader);
        var itemsProc = new LoadItemsProcessor(geoReader);
        var draftsSvc = new LoadDraftsService(trDb, indActor, geoReader, govReader, locResolver, itemsProc, new FakeStorage(), TimeProvider.System);

        var detailRes = await draftsSvc.GetByIdAsync(seeded.LoadId, draftOnly: false, CancellationToken.None);
        Assert.True(detailRes.IsSuccess, detailRes.Error?.Code);
        Assert.Contains(detailRes.Value!.ReadinessIssues!, x => x.StartsWith("CommercialAccountRequiredForDocument:", StringComparison.Ordinal));

        var cycleGw = new MarketplaceCycleManagementGateway(mktDb, new StubAccountDisplayReader(), TimeProvider.System);
        var publishSvc = new PublishLoadService(
            trDb, indActor, new PermissiveShipperGate(), geoReader, govReader, locResolver, itemsProc,
            new MarketplacePublishingCoordinator(mktDb, TimeProvider.System), cycleGw, TimeProvider.System);
        var pubRes = await publishSvc.PublishAsync(seeded.LoadId, new PublishLoadRequest(
            PricingMode: "OpenBidding",
            Audience: "AllProviders",
            DistributionScope: "OpenMarketplaceOnly",
            IdempotencyKey: $"t2-{Guid.CreateVersion7():N}",
            RowVersion: detailRes.Value.RowVersion), CancellationToken.None);
        Assert.False(pubRes.IsSuccess);
        Assert.Equal("TransportRequests.Loads.DocumentTypeCommercialOnly", pubRes.Error!.Code);
        Assert.Empty(await trDb.LoadDocumentRequirementSnapshots.AsNoTracking().Where(s => s.LoadId == seeded.LoadId).ToListAsync());

        // Also verify commercial-only Recommended rules are excluded from Individual shipper's MatchedRules
        var eval = await DocumentRequirementRuleEvaluator.EvaluateAsync(
            new MutableGeoReader
            {
                Rules =
                [
                    new CatalogDocumentRequirementRuleSummary(Guid.CreateVersion7(), seeded.GatePassId, "GATE_PASS", "SpecialPermit", null, "Recommended", VisibleToIndividualShipper: false),
                ],
            },
            await trDb.Loads.AsNoTracking().FirstAsync(l => l.LoadId == seeded.LoadId),
            [],
            [],
            null,
            [],
            CancellationToken.None,
            isCommercialShipper: false);
        Assert.Empty(eval.MatchedRules);
        Assert.Empty(eval.BlockedCommercialOnly);

        await trTx.RollbackAsync();
    }

    // T3 (Point 3): Admin cannot bind a rule to OTHER (RequiresCustomDescription = true).
    [Fact]
    public async Task T3_DocumentRequirementRule_RejectsGenericCustomNamedOtherDocumentType()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var adminDb = new AdministrationDbContext(BuildOptions<AdministrationDbContext>(connStr));
        await using var tx = await adminDb.Database.BeginTransactionAsync();

        var adminActor = new ActorStub(Guid.CreateVersion7(), Guid.CreateVersion7(), HamoolaActorRoles.SuperAdmin, "STAFF");
        var rulesSvc = new DocumentRequirementRulesService(
            adminDb, new GeographyAccessGuard(adminActor), new CatalogMutationSupport(adminDb, adminActor), adminActor, TimeProvider.System);

        var otherDoc = await adminDb.DocumentTypes.AsNoTracking().FirstAsync(d => d.RequiresCustomDescription && d.IsActive);
        var normalDoc = await adminDb.DocumentTypes.AsNoTracking().FirstAsync(d => !d.RequiresCustomDescription && d.IsActive);

        var createErr = await rulesSvc.CreateAsync(new DocumentRequirementRuleUpsertRequest(
            otherDoc.DocumentTypeId, "SpecialPermit", null, "RequiredBeforeDispatch", null, null, 999, null), CancellationToken.None);
        Assert.False(createErr.IsSuccess);
        Assert.Equal("Administration.CargoCatalogs.CustomDocumentTypeNotAllowedInRule", createErr.Error!.Code);

        var tempRule = DocumentRequirementRule.Create(normalDoc.DocumentTypeId, "TemperatureControl", null, "Recommended", null, null, 998, DateTimeOffset.UtcNow);
        adminDb.DocumentRequirementRules.Add(tempRule);
        await adminDb.SaveChangesAsync();

        var updateErr = await rulesSvc.UpdateAsync(
            tempRule.RuleId,
            new DocumentRequirementRuleUpsertRequest(otherDoc.DocumentTypeId, "TemperatureControl", null, "RequiredBeforeDispatch", null, null, 998, null),
            CancellationToken.None);
        Assert.False(updateErr.IsSuccess);
        Assert.Equal("Administration.CargoCatalogs.CustomDocumentTypeNotAllowedInRule", updateErr.Error!.Code);

        await tx.RollbackAsync();
    }

    private sealed class StubAwardAccessReader(Guid allowedCarrierAccountId) : IActiveAwardAccessReader
    {
        public Task<bool> HasFundedAwardAccessAsync(Guid loadId, Guid providerAccountId, CancellationToken ct = default)
            => Task.FromResult(providerAccountId == allowedCarrierAccountId);
    }

    // T4 (Point 4): Carrier privacy projection redacts quarantined/pending/legal-hold details consistently across BOTH endpoints.
    [Fact]
    public async Task T4_CarrierPrivacyProjection_RedactsInternalDetailsInBothAttachmentsAndExecutionEndpoints()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var trDb = new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr));
        await using var execDb = new ExecutionDbContext(BuildOptions<ExecutionDbContext>(connStr));
        await using var trTx = await trDb.Database.BeginTransactionAsync();
        await using var execTx = await execDb.Database.BeginTransactionAsync();

        var nowUtc = DateTimeOffset.UtcNow;
        var ownerUserId = Guid.CreateVersion7();
        var ownerAccountId = Guid.CreateVersion7();
        var carrierUserId = Guid.CreateVersion7();
        var carrierAccountId = Guid.CreateVersion7();

        Guid gatePassId = Guid.Empty;
        Guid doId = Guid.Empty;
        await using (var cmd = trDb.Database.GetDbConnection().CreateCommand())
        {
            cmd.CommandText = "SELECT code, document_type_id FROM administration.document_types WHERE code IN ('GATE_PASS', 'DELIVERY_ORDER')";
            await using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                if (reader.GetString(0) == "GATE_PASS") gatePassId = reader.GetGuid(1);
                if (reader.GetString(0) == "DELIVERY_ORDER") doId = reader.GetGuid(1);
            }
        }

        var geo = new MutableGeoReader();
        geo.DocTypes[gatePassId] = new CatalogDocumentTypeSummary(gatePassId, "GATE_PASS", false, true);
        geo.DocTypes[doId] = new CatalogDocumentTypeSummary(doId, "DELIVERY_ORDER", false, true);

        var cargoCatId = await FetchAnyCargoCategoryIdAsync(trDb);
        var load = CreatePublishedLoad(ownerAccountId, cargoCatId, "ShipperLoad", nowUtc, withSnapshot: true, cycle: 1);
        load.SetOperationalStatus("EscrowFunded", nowUtc);
        trDb.Loads.Add(load);
        trDb.LoadDocumentRequirementSnapshots.AddRange(
            LoadDocumentRequirementSnapshot.Capture(load.LoadId, Guid.CreateVersion7(), 1, Guid.CreateVersion7(), gatePassId, "GATE_PASS", "تصريح", "Permit", "PortPickup", null, "RequiredBeforeDispatch", null, null, true, nowUtc),
            LoadDocumentRequirementSnapshot.Capture(load.LoadId, Guid.CreateVersion7(), 1, Guid.CreateVersion7(), doId, "DELIVERY_ORDER", "إذن تسليم", "DO", "PortPickup", null, "RequiredBeforeDispatch", null, null, true, nowUtc));
        await trDb.SaveChangesAsync();

        var awardAccess = new StubAwardAccessReader(carrierAccountId);
        var storage = new FakeStorage();
        var gov = new StubGovernanceReader();
        var ownerAttSvc = new LoadAttachmentsService(trDb, new ActorStub(ownerUserId, ownerAccountId, HamoolaActorRoles.ShipperOwner, "SHIPPER_BUSINESS"), geo, gov, storage, TimeProvider.System, awardAccess);
        var carrierActor = new ActorStub(carrierUserId, carrierAccountId, HamoolaActorRoles.PartnerDispatcher, "TRANSPORT_PARTNER");
        var carrierAttSvc = new LoadAttachmentsService(trDb, carrierActor, geo, gov, storage, TimeProvider.System, awardAccess);

        var upGp = await ownerAttSvc.UploadAsync(load.LoadId, new UploadLoadAttachmentCommand("SupportingDocument", gatePassId, null, "secret-gp.pdf", BuildPdfBytes("gp")), CancellationToken.None);
        var upDo = await ownerAttSvc.UploadAsync(load.LoadId, new UploadLoadAttachmentCommand("SupportingDocument", doId, null, "clean-do.pdf", BuildPdfBytes("do")), CancellationToken.None);
        Assert.True(upGp.IsSuccess && upDo.IsSuccess);

        var gateway = new TransportLoadOperationsGateway(trDb, TimeProvider.System, geo);
        await gateway.QuarantineAttachmentAsync(load.LoadId, upGp.Value!.AttachmentId, Guid.CreateVersion7(), "Admin", "Secret malware reason");
        await gateway.SetLoadAttachmentsLegalHoldAsync(load.LoadId, true, Guid.CreateVersion7(), Guid.CreateVersion7(), "Internal legal dispute");

        // Owner sees full details via GetDispatchDocumentsAsync
        var ownerView = await ownerAttSvc.GetDispatchDocumentsAsync(load.LoadId, CancellationToken.None);
        Assert.True(ownerView.IsSuccess);
        var ownerGp = ownerView.Value!.Items.First(i => i.DocumentTypeCode == "GATE_PASS");
        Assert.Equal("Quarantined", ownerGp.Status);
        Assert.Equal("Secret malware reason", ownerGp.QuarantinedReason);
        Assert.True(ownerGp.LegalHoldActive);
        Assert.NotNull(ownerGp.AttachmentId);

        // Executing carrier via REAL LoadAttachmentsService.GetDispatchDocumentsAsync gets redacted output
        var carrierAttView = await carrierAttSvc.GetDispatchDocumentsAsync(load.LoadId, CancellationToken.None);
        Assert.True(carrierAttView.IsSuccess, carrierAttView.Error?.Code);
        Assert.False(carrierAttView.Value!.IsReadyForDispatch);
        var carrierAttGp = carrierAttView.Value.Items.First(i => i.DocumentTypeCode == "GATE_PASS");
        Assert.Equal("Missing", carrierAttGp.Status);
        Assert.Null(carrierAttGp.AttachmentId);
        Assert.Null(carrierAttGp.OriginalFileName);
        Assert.Null(carrierAttGp.CustomDocumentTypeName);
        Assert.Null(carrierAttGp.QuarantinedReason);
        Assert.False(carrierAttGp.LegalHoldActive);
        var carrierAttDo = carrierAttView.Value.Items.First(i => i.DocumentTypeCode == "DELIVERY_ORDER");
        Assert.Equal("Satisfied", carrierAttDo.Status);
        Assert.False(carrierAttDo.LegalHoldActive);
        Assert.Null(carrierAttDo.QuarantinedReason);

        // Executing carrier via REAL TripExecutionService.GetExecutionByLoadAsync gets IDENTICAL redacted output
        var assignment = LoadAssignment.InitializeForFundedAward(
            load.LoadId, Guid.CreateVersion7(), Guid.CreateVersion7(),
            ownerAccountId, carrierAccountId, "TransportPartner", load.PublicLoadNumber,
            nowUtc.AddHours(2), nowUtc.AddDays(1), nowUtc);
        execDb.LoadAssignments.Add(assignment);
        await execDb.SaveChangesAsync();

        var execSvc = new TripExecutionService(
            execDb, carrierActor, new StubMarketplaceExecutionGateway(), new StubFinanceEscrowGateway(),
            gateway, gov, new StubAccountDisplayReader(), new StubFleetReader(),
            new StubFileStorage(), new StubOtpProtector(), TimeProvider.System);
        var execView = await execSvc.GetExecutionByLoadAsync(load.LoadId, adminView: false, CancellationToken.None);
        Assert.True(execView.IsSuccess, execView.Error?.Code);
        Assert.NotNull(execView.Value!.DispatchDocuments);
        Assert.False(execView.Value.DispatchDocuments!.IsReadyForDispatch);
        var execGp = execView.Value.DispatchDocuments.Items.First(i => i.DocumentTypeCode == "GATE_PASS");
        Assert.Equal("Missing", execGp.Status);
        Assert.Null(execGp.AttachmentId);
        Assert.Null(execGp.OriginalFileName);
        Assert.Null(execGp.CustomDocumentTypeName);
        Assert.Null(execGp.QuarantinedReason);
        Assert.False(execGp.LegalHoldActive);
        var execDo = execView.Value.DispatchDocuments.Items.First(i => i.DocumentTypeCode == "DELIVERY_ORDER");
        Assert.Equal("Satisfied", execDo.Status);
        Assert.False(execDo.LegalHoldActive);
        Assert.Null(execDo.QuarantinedReason);

        await execTx.RollbackAsync();
        await trTx.RollbackAsync();
    }

    // T5 (Point 5): Unconditional InTransit gate, non-EscrowFunded rejection, version-guarded compensation, Outbox fallback, and concurrent InTransit.
    [Fact]
    public async Task T5_InTransit_UnconditionalGate_StatusGuard_VersionedCompensation_AndOutboxFallback_WorkSafely()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var trDb = new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr));
        await using var execDb = new ExecutionDbContext(BuildOptions<ExecutionDbContext>(connStr));

        var nowUtc = DateTimeOffset.UtcNow;
        var ownerAccountId = Guid.CreateVersion7();
        var carrierUserId = Guid.CreateVersion7();
        var carrierAccountId = Guid.CreateVersion7();
        var cargoCatId = await FetchAnyCargoCategoryIdAsync(trDb);
        var gatePassId = Guid.Empty;
        var conn = trDb.Database.GetDbConnection();
        await conn.OpenAsync();
        await using (var cmd = conn.CreateCommand())
        {
            cmd.CommandText = "SELECT document_type_id FROM administration.document_types WHERE code = 'GATE_PASS'";
            gatePassId = (Guid)(await cmd.ExecuteScalarAsync())!;
        }
        await conn.CloseAsync();

        var geo = new MutableGeoReader();
        geo.DocTypes[gatePassId] = new CatalogDocumentTypeSummary(gatePassId, "GATE_PASS", false, true);

        var load = CreatePublishedLoad(ownerAccountId, cargoCatId, "ShipperLoad", nowUtc, withSnapshot: true, cycle: 1);
        load.SetOperationalStatus("Suspended", nowUtc);
        trDb.Loads.Add(load);
        await trDb.SaveChangesAsync();

        var assignment = LoadAssignment.InitializeForFundedAward(
            load.LoadId, Guid.CreateVersion7(), Guid.CreateVersion7(),
            ownerAccountId, carrierAccountId, "TransportPartner", load.PublicLoadNumber,
            nowUtc.AddHours(2), nowUtc.AddDays(1), nowUtc);
        assignment.AssignDriverAndVehicle(null, "Test Driver", "+967771112233", null, "12-3456", null, null,
            new ReadinessChecklistSnapshot(true, true, true, true, true), nowUtc);
        assignment.AdvanceMilestone("EnRouteToPickup", nowUtc);
        assignment.AdvanceMilestone("ArrivedAtPickup", nowUtc);
        assignment.AdvanceMilestone("LoadingStarted", nowUtc);
        execDb.LoadAssignments.Add(assignment);
        await execDb.SaveChangesAsync();

        try
        {
            var gateway = new TransportLoadOperationsGateway(trDb, TimeProvider.System, geo);

            // A) Non-EscrowFunded status (Suspended) unconditionally rejected for InTransit
            var suspendedSync = await gateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
                load.LoadId, "InTransit", null, carrierUserId, "PartnerDispatcher", "EXECUTION_IN_TRANSIT", "bad"));
            Assert.False(suspendedSync.IsSuccess);
            Assert.Equal("TransportRequests.Loads.InvalidOperationalStatus", suspendedSync.Error!.Code);

            // Move load to EscrowFunded with NO mandatory snapshot items -> now test commit-failure compensation
            load.SetOperationalStatus("EscrowFunded", nowUtc);
            await trDb.SaveChangesAsync();
            var escrowVersion = load.DraftVersion;

            var carrierActor = new ActorStub(carrierUserId, carrierAccountId, HamoolaActorRoles.PartnerDispatcher, "TRANSPORT_PARTNER");
            var throwOnce = true;
            var failingExecDb = new FailingSaveExecutionDbContext(execDb, () =>
            {
                if (throwOnce) { throwOnce = false; return new InvalidOperationException("Simulated Execution commit crash"); }
                return null;
            });
            var failingExecSvc = new TripExecutionService(
                failingExecDb, carrierActor, new StubMarketplaceExecutionGateway(), new StubFinanceEscrowGateway(),
                gateway, new StubGovernanceReader(), new StubAccountDisplayReader(), new StubFleetReader(),
                new StubFileStorage(), new StubOtpProtector(), TimeProvider.System);

            await Assert.ThrowsAsync<InvalidOperationException>(() =>
                failingExecSvc.AdvanceMilestoneAsync(load.LoadId, new AdvanceMilestoneRequest("InTransit", "go"), CancellationToken.None));

            // B) Load status MUST have rolled back to EscrowFunded automatically!
            var afterRollback = await trDb.Loads.AsNoTracking().FirstAsync(l => l.LoadId == load.LoadId);
            Assert.Equal("EscrowFunded", afterRollback.LoadStatus);
            Assert.True(afterRollback.DraftVersion > escrowVersion);

            // C) Outbox fallback when immediate rollback fails transiently -> dispatcher drains it safely
            var throwCommit = true;
            var failingExecDb2 = new FailingSaveExecutionDbContext(execDb, () =>
            {
                if (throwCommit) { throwCommit = false; return new InvalidOperationException("Simulated second crash"); }
                return null;
            });
            var failRollbackGw = new InterceptingTransportGateway(gateway, cmd =>
                cmd.ReasonCode == "EXECUTION_IN_TRANSIT_ROLLBACK"
                    ? Result<AdminLoadStatusSyncResult>.Failure(new DomainError("Transient.Error", ErrorKind.Unexpected))
                    : null);
            var fallbackExecSvc = new TripExecutionService(
                failingExecDb2, carrierActor, new StubMarketplaceExecutionGateway(), new StubFinanceEscrowGateway(),
                failRollbackGw, new StubGovernanceReader(), new StubAccountDisplayReader(), new StubFleetReader(),
                new StubFileStorage(), new StubOtpProtector(), TimeProvider.System);

            await Assert.ThrowsAsync<InvalidOperationException>(() =>
                fallbackExecSvc.AdvanceMilestoneAsync(load.LoadId, new AdvanceMilestoneRequest("InTransit", "go2"), CancellationToken.None));

            var outboxRow = await execDb.OutboxMessages.AsNoTracking()
                .FirstOrDefaultAsync(m => m.AggregateId == assignment.AssignmentId && m.EventType == ExecutionOutboxDispatcher.LoadStatusSyncEventType);
            Assert.NotNull(outboxRow);
            Assert.Equal("Pending", outboxRow!.MessageStatus);

            var unrelatedAggregateId = Guid.CreateVersion7();
            var unrelatedLoadId = Guid.CreateVersion7();
            var unrelatedMsg = ExecutionOutboxMessage.CreatePending(
                ExecutionOutboxDispatcher.LoadStatusSyncEventType,
                "LoadAssignment",
                unrelatedAggregateId,
                System.Text.Json.JsonSerializer.Serialize(new ExecutionLoadStatusSyncPayload(
                    unrelatedLoadId,
                    "EscrowFunded",
                    carrierUserId,
                    "System",
                    "EXECUTION_IN_TRANSIT_ROLLBACK",
                    "Unrelated pending message for isolation verification.")),
                nowUtc,
                idempotencyKey: $"t5-unrelated-{Guid.CreateVersion7():N}");
            execDb.OutboxMessages.Add(unrelatedMsg);
            await execDb.SaveChangesAsync();

            var services = new ServiceCollection();
            services.AddScoped<IExecutionDbContext>(_ => new ExecutionDbContext(BuildOptions<ExecutionDbContext>(connStr)));
            services.AddScoped<ITransportLoadOperationsGateway>(_ => new TransportLoadOperationsGateway(new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr)), TimeProvider.System, geo));
            services.AddScoped<IMarketplaceExecutionGateway>(_ => new StubMarketplaceExecutionGateway());
            await using var sp = services.BuildServiceProvider();
            var dispatcher = new ExecutionOutboxDispatcher(sp.GetRequiredService<IServiceScopeFactory>(), TimeProvider.System, Microsoft.Extensions.Logging.Abstractions.NullLogger<ExecutionOutboxDispatcher>.Instance);
            int drained;
            try
            {
                drained = await dispatcher.ProcessPendingBatchAsync(CancellationToken.None, aggregateIdFilter: assignment.AssignmentId);
                Assert.Equal(1, drained);

                var unrelatedAfter = await execDb.OutboxMessages.AsNoTracking().FirstAsync(m => m.OutboxMessageId == unrelatedMsg.OutboxMessageId);
                Assert.Equal("Pending", unrelatedAfter.MessageStatus);
                Assert.Equal(0, unrelatedAfter.AttemptCount);
            }
            finally
            {
                execDb.ChangeTracker.Clear();
                await execDb.Database.ExecuteSqlAsync($"DELETE FROM execution.outbox_messages WHERE outbox_message_id = {unrelatedMsg.OutboxMessageId}");
            }

            var afterOutbox = await trDb.Loads.AsNoTracking().FirstAsync(l => l.LoadId == load.LoadId);
            Assert.Equal("EscrowFunded", afterOutbox.LoadStatus);

            // D) Version-guarded rollback MUST NOT overwrite a legitimate concurrent status change (e.g. Suspended)
            trDb.ChangeTracker.Clear();
            var staleVer = afterOutbox.DraftVersion;
            var advRes = await gateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
                load.LoadId, "Suspended", null, Guid.CreateVersion7(), "Admin", "ADMIN_HOLD", "Legit hold"));
            Assert.True(advRes.IsSuccess, advRes.Error?.Code);
            var staleRollback = await gateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
                load.LoadId, "EscrowFunded", staleVer, carrierUserId, "System", "EXECUTION_IN_TRANSIT_ROLLBACK", "stale"));
            Assert.False(staleRollback.IsSuccess);
            Assert.Equal(ErrorKind.Conflict, staleRollback.Error!.Kind);
            Assert.Equal("Suspended", (await trDb.Loads.AsNoTracking().FirstAsync(l => l.LoadId == load.LoadId)).LoadStatus);

            // E) Restore EscrowFunded and fire two concurrent AdvanceMilestoneAsync("InTransit") calls — exactly one succeeds!
            trDb.ChangeTracker.Clear();
            var restoreRes = await gateway.SyncLoadStatusAsync(new AdminLoadStatusSyncCommand(
                load.LoadId, "EscrowFunded", null, Guid.CreateVersion7(), "Admin", "HOLD_LIFTED", "resume"));
            Assert.True(restoreRes.IsSuccess, restoreRes.Error?.Code);

            async Task<Result<TripExecutionDetailDto>> FireInTransitAsync()
            {
                await using var localExec = new ExecutionDbContext(BuildOptions<ExecutionDbContext>(connStr));
                await using var localTr = new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr));
                var svc = new TripExecutionService(
                    localExec, carrierActor, new StubMarketplaceExecutionGateway(), new StubFinanceEscrowGateway(),
                    new TransportLoadOperationsGateway(localTr, TimeProvider.System, geo),
                    new StubGovernanceReader(), new StubAccountDisplayReader(), new StubFleetReader(),
                    new StubFileStorage(), new StubOtpProtector(), TimeProvider.System);
                return await svc.AdvanceMilestoneAsync(load.LoadId, new AdvanceMilestoneRequest("InTransit", "race"), CancellationToken.None);
            }

            var raceResults = await Task.WhenAll(FireInTransitAsync(), FireInTransitAsync());
            Assert.Equal(1, raceResults.Count(r => r.IsSuccess));
            Assert.Equal(1, raceResults.Count(r => !r.IsSuccess && r.Error!.Code == "Execution.Milestone.InvalidTransition"));
        }
        finally
        {
            await CleanupTestLoadAsync(trDb, null, execDb, load.LoadId, assignment.AssignmentId);
        }
    }

    [Fact]
    public async Task T7_DeferredRollbackOutbox_AfterSuccessfulRetry_DoesNotRevertInTransitLoad()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var adminDb = new AdministrationDbContext(BuildOptions<AdministrationDbContext>(connStr));
        await using var trDb = new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr));
        await using var execDb = new ExecutionDbContext(BuildOptions<ExecutionDbContext>(connStr));

        var ownerAccountId = Guid.CreateVersion7();
        var carrierUserId = Guid.CreateVersion7();
        var carrierAccountId = Guid.CreateVersion7();
        var carrierActor = new ActorStub(carrierUserId, carrierAccountId, HamoolaActorRoles.PartnerDispatcher, "TRANSPORT_PARTNER");
        var nowUtc = DateTimeOffset.UtcNow;
        var cargoCatId = await FetchAnyCargoCategoryIdAsync(trDb);

        var load = CreatePublishedLoad(ownerAccountId, cargoCatId, "ShipperLoad", nowUtc, withSnapshot: true, cycle: 1);
        load.SetOperationalStatus("EscrowFunded", nowUtc);
        trDb.Loads.Add(load);
        await trDb.SaveChangesAsync();

        var assignment = LoadAssignment.InitializeForFundedAward(
            load.LoadId, Guid.CreateVersion7(), Guid.CreateVersion7(),
            ownerAccountId, carrierAccountId, "TransportPartner", load.PublicLoadNumber,
            nowUtc.AddHours(2), nowUtc.AddDays(1), nowUtc);
        assignment.AssignDriverAndVehicle(null, "Test Driver", "+967771112233", null, "12-3456", null, null,
            new ReadinessChecklistSnapshot(true, true, true, true, true), nowUtc);
        assignment.AdvanceMilestone("EnRouteToPickup", nowUtc);
        assignment.AdvanceMilestone("ArrivedAtPickup", nowUtc);
        assignment.AdvanceMilestone("LoadingStarted", nowUtc);
        execDb.LoadAssignments.Add(assignment);
        await execDb.SaveChangesAsync();

        var geo = new GeographyReferenceReader(adminDb);
        var gateway = new TransportLoadOperationsGateway(trDb, TimeProvider.System, geo);
        try
        {
            // 1) Simulate Execution commit crash + transient immediate rollback failure -> leaves pending Outbox rollback row
            var throwOnce = true;
            var failingExecDb = new FailingSaveExecutionDbContext(execDb, () =>
            {
                if (throwOnce) { throwOnce = false; return new InvalidOperationException("Simulated commit crash"); }
                return null;
            });
            var failRollbackGw = new InterceptingTransportGateway(gateway, cmd =>
                cmd.ReasonCode == "EXECUTION_IN_TRANSIT_ROLLBACK"
                    ? Result<AdminLoadStatusSyncResult>.Failure(new DomainError("Transient.Error", ErrorKind.Unexpected))
                    : null);
            var failingExecSvc = new TripExecutionService(
                failingExecDb, carrierActor, new StubMarketplaceExecutionGateway(), new StubFinanceEscrowGateway(),
                failRollbackGw, new StubGovernanceReader(), new StubAccountDisplayReader(), new StubFleetReader(),
                new StubFileStorage(), new StubOtpProtector(), TimeProvider.System);

            await Assert.ThrowsAsync<InvalidOperationException>(() =>
                failingExecSvc.AdvanceMilestoneAsync(load.LoadId, new AdvanceMilestoneRequest("InTransit", "crash"), CancellationToken.None));

            var originalRollback = await execDb.OutboxMessages.AsNoTracking()
                .SingleAsync(m => m.AggregateId == assignment.AssignmentId && m.EventType == ExecutionOutboxDispatcher.LoadStatusSyncEventType);
            Assert.Equal("Pending", originalRollback.MessageStatus);

            var loadAfterCrash = await trDb.Loads.AsNoTracking().FirstAsync(l => l.LoadId == load.LoadId);
            Assert.Equal("InTransit", loadAfterCrash.LoadStatus);
            var stuckDraftVersion = loadAfterCrash.DraftVersion;

            // 2) Carrier retries BEFORE outbox runs -> succeeds, BOTH sides InTransit, AND original rollback row is superseded
            execDb.ChangeTracker.Clear();
            trDb.ChangeTracker.Clear();
            var retryExecSvc = new TripExecutionService(
                execDb, carrierActor, new StubMarketplaceExecutionGateway(), new StubFinanceEscrowGateway(),
                gateway, new StubGovernanceReader(), new StubAccountDisplayReader(), new StubFleetReader(),
                new StubFileStorage(), new StubOtpProtector(), TimeProvider.System);

            var retryRes = await retryExecSvc.AdvanceMilestoneAsync(load.LoadId, new AdvanceMilestoneRequest("InTransit", "retry"), CancellationToken.None);
            Assert.True(retryRes.IsSuccess, retryRes.Error?.Code);

            var supersededMsg = await execDb.OutboxMessages.AsNoTracking().FirstAsync(m => m.OutboxMessageId == originalRollback.OutboxMessageId);
            Assert.Equal("Published", supersededMsg.MessageStatus);

            // 3) Simulate a stale race-queued rollback row arriving with the exact SAME DraftVersion (v+1)
            var staleRaceMsg = ExecutionOutboxMessage.CreatePending(
                ExecutionOutboxDispatcher.LoadStatusSyncEventType,
                "LoadAssignment",
                assignment.AssignmentId,
                System.Text.Json.JsonSerializer.Serialize(new ExecutionLoadStatusSyncPayload(
                    load.LoadId,
                    "EscrowFunded",
                    carrierUserId,
                    "System",
                    "EXECUTION_IN_TRANSIT_ROLLBACK",
                    "Stale race-queued rollback after successful retry.",
                    ExpectedDraftVersion: stuckDraftVersion)),
                nowUtc,
                idempotencyKey: $"t7-stale-race-{Guid.CreateVersion7():N}");
            execDb.OutboxMessages.Add(staleRaceMsg);
            await execDb.SaveChangesAsync();

            var services = new ServiceCollection();
            services.AddScoped<IExecutionDbContext>(_ => new ExecutionDbContext(BuildOptions<ExecutionDbContext>(connStr)));
            services.AddScoped<ITransportLoadOperationsGateway>(_ => new TransportLoadOperationsGateway(new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr)), TimeProvider.System, geo));
            services.AddScoped<IMarketplaceExecutionGateway>(_ => new StubMarketplaceExecutionGateway());
            await using var sp = services.BuildServiceProvider();
            var dispatcher = new ExecutionOutboxDispatcher(sp.GetRequiredService<IServiceScopeFactory>(), TimeProvider.System, Microsoft.Extensions.Logging.Abstractions.NullLogger<ExecutionOutboxDispatcher>.Instance);

            var drained = await dispatcher.ProcessPendingBatchAsync(CancellationToken.None, aggregateIdFilter: assignment.AssignmentId);
            Assert.Equal(1, drained);

            var staleAfter = await execDb.OutboxMessages.AsNoTracking().FirstAsync(m => m.OutboxMessageId == staleRaceMsg.OutboxMessageId);
            Assert.Equal("Published", staleAfter.MessageStatus);

            // MUST NOT revert load status to EscrowFunded!
            var loadFinal = await trDb.Loads.AsNoTracking().FirstAsync(l => l.LoadId == load.LoadId);
            Assert.Equal("InTransit", loadFinal.LoadStatus);
            var assignmentFinal = await execDb.LoadAssignments.AsNoTracking().FirstAsync(a => a.AssignmentId == assignment.AssignmentId);
            Assert.Equal("InTransit", assignmentFinal.ExecutionStatus);
        }
        finally
        {
            await CleanupTestLoadAsync(trDb, null, execDb, load.LoadId, assignment.AssignmentId);
        }
    }

    [Fact]
    public async Task T8_LegacyNoSnapshot_ForIndividualShipper_ExcludesCommercialOnlyUploadButtons()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var adminDb = new AdministrationDbContext(BuildOptions<AdministrationDbContext>(connStr));
        await using var trDb = new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr));

        var ownerAccountId = Guid.CreateVersion7();
        var indActor = new ActorStub(Guid.CreateVersion7(), ownerAccountId, HamoolaActorRoles.ShipperOwner, "SHIPPER_INDIVIDUAL");
        var nowUtc = DateTimeOffset.UtcNow;
        var cargoCatId = await FetchAnyCargoCategoryIdAsync(trDb);

        var load = CreatePublishedLoad(ownerAccountId, cargoCatId, "ShipperLoad", nowUtc, withSnapshot: false, cycle: 0);
        trDb.Loads.Add(load);
        await trDb.SaveChangesAsync();

        var geo = new MutableGeoReader();
        var commDocId = Guid.CreateVersion7();
        var indDocId = Guid.CreateVersion7();
        geo.DocTypes[commDocId] = new CatalogDocumentTypeSummary(commDocId, "COMM_CERT", false, false);
        geo.DocTypes[indDocId] = new CatalogDocumentTypeSummary(indDocId, "GATE_PASS", false, true);
        geo.Rules =
        [
            new CatalogDocumentRequirementRuleSummary(Guid.CreateVersion7(), commDocId, "COMM_CERT", "CargoCategory", cargoCatId, "RequiredBeforeDispatch", false, "شهادة تجارية", "Commercial Cert"),
            new CatalogDocumentRequirementRuleSummary(Guid.CreateVersion7(), indDocId, "GATE_PASS", "CargoCategory", cargoCatId, "RequiredBeforeDispatch", true, "تصريح دخول", "Gate Pass"),
        ];

        var attSvc = new LoadAttachmentsService(trDb, indActor, geo, new StubGovernanceReader(), new FakeStorage(), TimeProvider.System);
        try
        {
            var res = await attSvc.GetDispatchDocumentsAsync(load.LoadId, CancellationToken.None);
            Assert.True(res.IsSuccess, res.Error?.Code);
            Assert.Equal("LegacyNoSnapshot", res.Value!.EvaluationSource);
            Assert.True(res.Value.IsReadyForDispatch);
            Assert.Single(res.Value.Items);
            Assert.Equal("GATE_PASS", res.Value.Items[0].DocumentTypeCode);
            Assert.All(res.Value.Items, i => Assert.True(i.VisibleToIndividualShipper));
        }
        finally
        {
            await CleanupTestLoadAsync(trDb, null, null, load.LoadId);
        }
    }

    [Fact]
    public async Task T6_PublishThenRepublish_AdvancesDocumentSnapshotCycleToTwo()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var adminDb = new AdministrationDbContext(BuildOptions<AdministrationDbContext>(connStr));
        await using var trDb = new TransportRequestsDbContext(BuildOptions<TransportRequestsDbContext>(connStr));
        await using var mktDb = new MarketplaceDbContext(BuildOptions<MarketplaceDbContext>(connStr));

        var ownerActor = new ActorStub(Guid.CreateVersion7(), Guid.CreateVersion7(), HamoolaActorRoles.ShipperOwner, "SHIPPER_BUSINESS");
        Guid loadId = Guid.Empty;
        try
        {
            var seeded = await SeedPublishableLoadAsync(adminDb, trDb, mktDb, ownerActor, requiresSpecialPermit: true, usePortPickup: false, publish: true);
            loadId = seeded.LoadId;

            var geoReader = new GeographyReferenceReader(adminDb);
            var govReader = new GovernancePolicyReader(adminDb);
            var locResolver = new LoadLocationResolver(geoReader);
            var itemsProc = new LoadItemsProcessor(geoReader);
            var cycleGw = new MarketplaceCycleManagementGateway(mktDb, new StubAccountDisplayReader(), TimeProvider.System);
            var publishSvc = new PublishLoadService(
                trDb, ownerActor, new PermissiveShipperGate(), geoReader, govReader, locResolver, itemsProc,
                new MarketplacePublishingCoordinator(mktDb, TimeProvider.System), cycleGw, TimeProvider.System);

            var loadAfterP1 = await trDb.Loads.AsNoTracking().FirstAsync(l => l.LoadId == loadId);
            Assert.True(loadAfterP1.HasDocRulesSnapshot);
            Assert.Equal(1, loadAfterP1.LatestDocSnapshotCycle);

            var overviewRes = await publishSvc.GetMarketplaceOverviewAsync(loadId, CancellationToken.None);
            Assert.True(overviewRes.IsSuccess, overviewRes.Error?.Code);
            var closeRes = await publishSvc.CloseBiddingAsync(
                loadId,
                new CloseLoadBiddingRequest(overviewRes.Value!.CurrentCycle.CycleVersion, "T6 republish check"),
                CancellationToken.None);
            Assert.True(closeRes.IsSuccess, closeRes.Error?.Code);

            var repubRes = await publishSvc.RepublishAsync(loadId, new PublishLoadRequest(
                PricingMode: "OpenBidding",
                Audience: "AllProviders",
                DistributionScope: "OpenMarketplaceOnly",
                IdempotencyKey: $"t6-repub-{Guid.CreateVersion7():N}",
                RowVersion: loadAfterP1.RowVersion.ToString()), CancellationToken.None);
            Assert.True(repubRes.IsSuccess, repubRes.Error?.Code);

            var gateway = new TransportLoadOperationsGateway(trDb, TimeProvider.System, geoReader);
            var ready = await gateway.VerifyDispatchDocumentsReadinessAsync(loadId, includeOwnerInternalDetails: true);
            Assert.True(ready.IsSuccess);
            Assert.Equal(2, ready.Value!.SnapshotCycleNumber);
            Assert.False(ready.Value.IsReadyForDispatch);
        }
        finally
        {
            if (loadId != Guid.Empty)
            {
                await CleanupTestLoadAsync(trDb, mktDb, null, loadId);
            }
        }
    }
}
