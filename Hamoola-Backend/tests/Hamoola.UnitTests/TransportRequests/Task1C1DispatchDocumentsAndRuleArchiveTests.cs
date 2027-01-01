using System.Security.Cryptography;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Operations;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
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
        await using var cmd = trDb.Database.GetDbConnection().CreateCommand();
        cmd.CommandText = "SELECT cargo_category_id FROM administration.cargo_categories WHERE is_active = true LIMIT 1";
        var obj = await cmd.ExecuteScalarAsync();
        Assert.NotNull(obj);
        return (Guid)obj!;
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
            load.LoadId, "InTransit", null, carrierUserId, "PartnerDispatcher", "EXECUTION_IN_TRANSIT", "attempt",
            EnforceDispatchDocumentsReady: true));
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
        var readyWhileQuarantined = await gateway.VerifyDispatchDocumentsReadinessAsync(load.LoadId);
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
            load.LoadId, "InTransit", null, carrierUserId, "PartnerDispatcher", "EXECUTION_IN_TRANSIT", "departed",
            EnforceDispatchDocumentsReady: true));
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
}
