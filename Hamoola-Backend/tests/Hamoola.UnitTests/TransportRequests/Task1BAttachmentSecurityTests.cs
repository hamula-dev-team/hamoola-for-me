using System.Buffers.Binary;
using System.Security.Cryptography;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Operations;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Domain.Outbox;
using Hamoola.Modules.TransportRequests.Domain.SavedLocations;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.Extensions.Configuration;
using Npgsql;
using Xunit;

namespace Hamoola.UnitTests.TransportRequests;

public sealed class Task1BAttachmentSecurityTests
{
    private sealed class NoNestedTxDbContext(TransportRequestsDbContext inner) : ITransportRequestsDbContext
    {
        public DbSet<Load> Loads => inner.Loads;
        public DbSet<LoadCreationBatch> LoadCreationBatches => inner.LoadCreationBatches;
        public DbSet<LoadLocation> LoadLocations => inner.LoadLocations;
        public DbSet<LoadItem> LoadItems => inner.LoadItems;
        public DbSet<LoadHandlingRequirement> LoadHandlingRequirements => inner.LoadHandlingRequirements;
        public DbSet<LoadAttachment> LoadAttachments => inner.LoadAttachments;
        public DbSet<LoadStatusHistory> LoadStatusHistory => inner.LoadStatusHistory;
        public DbSet<ShipperSavedLocation> ShipperSavedLocations => inner.ShipperSavedLocations;
        public DbSet<OutboxMessage> OutboxMessages => inner.OutboxMessages;

        public PropertyEntry<TEntity, uint> RowVersionEntry<TEntity>(TEntity entity) where TEntity : class =>
            inner.RowVersionEntry(entity);

        public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) =>
            inner.SaveChangesAsync(cancellationToken);

        public Task ExecuteInTransactionAsync(Func<CancellationToken, Task> action, CancellationToken cancellationToken = default) =>
            action(cancellationToken);
    }
    private sealed class MutableActor : ICurrentActorContext
    {
        public bool IsAuthenticated { get; set; } = true;
        public Guid? ActorUserId { get; set; } = Guid.NewGuid();
        public Guid? AccountId { get; set; } = Guid.NewGuid();
        public string ActorRole { get; set; } = HamoolaActorRoles.ShipperOwner;
        public string? AccountType { get; set; } = "SHIPPER_INDIVIDUAL";
        public string? VerificationStatus { get; set; } = "VERIFIED";

        public bool IsInAnyRole(params string[] allowedRoles) =>
            IsAuthenticated && allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class RecordingStorage : ILoadAttachmentStorage
    {
        public Dictionary<string, byte[]> Objects { get; } = new(StringComparer.Ordinal);

        public Task<StoredAttachmentObject> SaveAsync(
            Guid loadId,
            Guid attachmentId,
            string fileExtension,
            byte[] content,
            CancellationToken ct = default)
        {
            var key = $"{loadId:N}/{attachmentId:N}.{fileExtension.TrimStart('.')}";
            Objects[key] = content;
            return Task.FromResult(new StoredAttachmentObject(
                "mem-vault",
                key,
                Convert.ToHexStringLower(SHA256.HashData(content)),
                content.LongLength));
        }

        public Task<Stream?> OpenReadAsync(string bucket, string objectKey, CancellationToken ct = default)
            => Task.FromResult<Stream?>(Objects.TryGetValue(objectKey, out var bytes) ? new MemoryStream(bytes) : null);

        public Task DeleteIfExistsAsync(string bucket, string objectKey, CancellationToken ct = default)
        {
            Objects.Remove(objectKey);
            return Task.CompletedTask;
        }
    }

    private sealed class StubGeoReader(
        Guid commercialDocTypeId,
        Guid individualDocTypeId,
        IReadOnlyList<CatalogDocumentRequirementRuleSummary> rules,
        Guid? otherDocTypeId = null) : IGeographyReferenceReader
    {
        public Task<CatalogDocumentTypeSummary?> GetActiveDocumentTypeAsync(Guid documentTypeId, CancellationToken ct = default)
        {
            if (documentTypeId == commercialDocTypeId)
                return Task.FromResult<CatalogDocumentTypeSummary?>(new(commercialDocTypeId, "CUSTOMS_DECLARATION", false, VisibleToIndividualShipper: false));
            if (documentTypeId == individualDocTypeId)
                return Task.FromResult<CatalogDocumentTypeSummary?>(new(individualDocTypeId, "DISPATCH_ORDER", false, VisibleToIndividualShipper: true));
            if (otherDocTypeId.HasValue && documentTypeId == otherDocTypeId.Value)
                return Task.FromResult<CatalogDocumentTypeSummary?>(new(otherDocTypeId.Value, "OTHER", RequiresCustomDescription: true, VisibleToIndividualShipper: true));
            return Task.FromResult<CatalogDocumentTypeSummary?>(null);
        }

        public Task<IReadOnlyList<CatalogDocumentRequirementRuleSummary>> GetActiveDocumentRequirementRulesAsync(CancellationToken ct = default)
            => Task.FromResult(rules);

        public Task<CatalogCargoCategorySummary?> GetActiveCargoCategoryAsync(Guid cargoCategoryId, CancellationToken ct = default)
            => Task.FromResult<CatalogCargoCategorySummary?>(new(cargoCategoryId, "FOOD", false, false, true, true));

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

    private sealed class StubGovernanceReader : IGovernancePolicyReader
    {
        public Task<GovernancePublishingContextDto> GetPublishingContextAsync(CancellationToken ct = default)
            => Task.FromResult(new GovernancePublishingContextDto(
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
                    AllowOpenBiddingWithZeroBalance: true),
                AudiencePolicies: [],
                DistributionPolicies: [],
                PricingModePolicies: [],
                ActorPolicies: []));
    }

    private static string ResolveConnectionString()
    {
        var connStr = Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION");
        if (string.IsNullOrWhiteSpace(connStr))
        {
            var config = new ConfigurationBuilder()
                .AddUserSecrets("6c2d97f1-99f5-4f72-90bf-3ad42c1a8ad9")
                .AddEnvironmentVariables()
                .Build();
            connStr = config["Database:ConnectionString"]
                ?? config["ConnectionStrings:DefaultConnection"];
        }

        if (string.IsNullOrWhiteSpace(connStr))
        {
            throw new InvalidOperationException("Database connection string missing (set HAMOOLA_TEST_CONNECTION or API UserSecrets).");
        }

        var builder = new NpgsqlConnectionStringBuilder(connStr);
        var dbName = builder.Database;
        if (string.IsNullOrWhiteSpace(dbName)
            || (!dbName.Contains("test", StringComparison.OrdinalIgnoreCase)
                && !dbName.Contains("_tmp_", StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException(
                $"Refusing to run integration test against non-test database '{dbName ?? "<empty>"}'. Database name must contain 'test' or '_tmp_'.");
        }

        return connStr;
    }

    private static TransportRequestsDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<TransportRequestsDbContext>()
            .UseNpgsql(ResolveConnectionString(), n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        return new TransportRequestsDbContext(options);
    }

    private static byte[] BuildJpegWithExifGpsMarker()
    {
        // Minimal valid JPEG SOI + APP1 ("Exif\0\0GPS-SECRET") + SOS + EOI
        var exifPayload = "Exif\0\0GPS-SECRET-33.5138"u8.ToArray();
        var segLen = (ushort)(exifPayload.Length + 2);
        using var ms = new MemoryStream();
        ms.Write([0xFF, 0xD8]); // SOI
        ms.Write([0xFF, 0xE1]); // APP1 EXIF
        var lenBytes = new byte[2];
        BinaryPrimitives.WriteUInt16BigEndian(lenBytes, segLen);
        ms.Write(lenBytes);
        ms.Write(exifPayload);
        ms.Write([0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00, 0xAA, 0x55]); // SOS + scan
        ms.Write([0xFF, 0xD9]); // EOI
        return ms.ToArray();
    }

    private static byte[] BuildPdfBytes(string marker = "default") =>
        System.Text.Encoding.ASCII.GetBytes($"%PDF-1.4\n% {marker}\n1 0 obj\n<<>>\nendobj\n%%EOF");

    [Fact]
    public void Quarantine_WhenLegalHoldActive_ReturnsConflict409()
    {
        var now = DateTimeOffset.UtcNow;
        var att = LoadAttachment.CreateUploadedClean(
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            "CargoPhoto", null, null, 1, "cargo.jpg", "image/jpeg", "jpg",
            100, "a".PadLeft(64, '0'), "mem", "k1", now);
        att.SetLegalHold(true, Guid.CreateVersion7(), Guid.CreateVersion7(), "Dispute #1", now);

        var res = att.Quarantine(Guid.CreateVersion7(), "Suspicious", now);

        Assert.False(res.IsSuccess);
        Assert.Equal("TransportRequests.Loads.AttachmentUnderLegalHold", res.Error!.Code);
        Assert.Equal(ErrorKind.Conflict, res.Error.Kind);
        Assert.Equal("Clean", att.ScanStatus);
    }

    [Fact]
    public async Task DocumentRequirementRuleEvaluator_FiltersCommercialRulesForIndividualAndBlocksMandatory()
    {
        var ct = TestContext.Current.CancellationToken;
        var catId = Guid.CreateVersion7();
        var commDispatchDocId = Guid.CreateVersion7();
        var commPublishDocId = Guid.CreateVersion7();
        var rules = new List<CatalogDocumentRequirementRuleSummary>
        {
            new(Guid.CreateVersion7(), commDispatchDocId, "PACKING_LIST", "CargoCategory", catId, "RequiredBeforeDispatch", VisibleToIndividualShipper: false),
            new(Guid.CreateVersion7(), commPublishDocId, "CUSTOMS_DECLARATION", "CargoCategory", catId, "RequiredBeforePublish", VisibleToIndividualShipper: false),
        };
        var geo = new StubGeoReader(commPublishDocId, Guid.CreateVersion7(), rules);
        var load = Load.CreateDraft(Guid.NewGuid(), "ShipperLoad", "Spot", null, DateTimeOffset.UtcNow);
        load.UpdateDraftDetails(
            null, null, null, catId, null, "TotalWeight", 10m, null, 10000m, null,
            null, null, null, null, "Standard", null, null, null, null, null,
            null, null, null, false, null, null, null, false, null, "YER", DateTimeOffset.UtcNow, true);

        var individualEval = await DocumentRequirementRuleEvaluator.EvaluateAsync(
            geo, load, [], [], new CatalogCargoCategorySummary(catId, "FOOD", false, false, true, true), [], ct, isCommercialShipper: false);
        Assert.Empty(individualEval.MissingBeforeDispatch);
        Assert.Empty(individualEval.MissingBeforePublish);
        Assert.Single(individualEval.BlockedCommercialOnly);
        Assert.Equal("CUSTOMS_DECLARATION", individualEval.BlockedCommercialOnly[0].DocumentTypeCode);

        var commercialEval = await DocumentRequirementRuleEvaluator.EvaluateAsync(
            geo, load, [], [], new CatalogCargoCategorySummary(catId, "FOOD", false, false, true, true), [], ct, isCommercialShipper: true);
        Assert.Single(commercialEval.MissingBeforeDispatch);
        Assert.Single(commercialEval.MissingBeforePublish);
        Assert.Empty(commercialEval.BlockedCommercialOnly);
    }

    [Fact]
    public async Task UploadAsync_StripsExifAndBlocksIndividualFromCommercialDoc_InsideRollback()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = CreateDb();
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var commDocId = await db.Database.SqlQueryRaw<Guid>(
            "SELECT document_type_id AS \"Value\" FROM administration.document_types WHERE code = 'CUSTOMS_DECLARATION' LIMIT 1")
            .FirstAsync(ct);
        var indivDocId = await db.Database.SqlQueryRaw<Guid>(
            "SELECT document_type_id AS \"Value\" FROM administration.document_types WHERE code = 'DISPATCH_ORDER' LIMIT 1")
            .FirstAsync(ct);
        var ownerAccountId = Guid.NewGuid();
        var actor = new MutableActor { AccountId = ownerAccountId, ActorUserId = Guid.NewGuid(), AccountType = "SHIPPER_INDIVIDUAL", VerificationStatus = "VERIFIED" };
        var storage = new RecordingStorage();
        var geo = new StubGeoReader(commDocId, indivDocId, []);
        var svc = new LoadAttachmentsService(db, actor, geo, new StubGovernanceReader(), storage, TimeProvider.System);

        var load = Load.CreateDraft(ownerAccountId, "ShipperLoad", "Spot", null, DateTimeOffset.UtcNow);
        db.Loads.Add(load);
        await db.SaveChangesAsync(ct);

        // 1. Individual shipper blocked from commercial-only document type (403)
        var denied = await svc.UploadAsync(
            load.LoadId,
            new UploadLoadAttachmentCommand("SupportingDocument", commDocId, null, "customs.pdf", BuildPdfBytes()),
            ct);
        Assert.False(denied.IsSuccess);
        Assert.Equal("TransportRequests.Loads.DocumentTypeCommercialOnly", denied.Error!.Code);
        Assert.Equal(ErrorKind.Forbidden, denied.Error.Kind);

        // 2. Verified business shipper allowed
        actor.AccountType = "SHIPPER_BUSINESS";
        actor.VerificationStatus = "VERIFIED";
        var allowed = await svc.UploadAsync(
            load.LoadId,
            new UploadLoadAttachmentCommand("SupportingDocument", commDocId, null, "customs.pdf", BuildPdfBytes()),
            ct);
        Assert.True(allowed.IsSuccess);

        // 3. EXIF GPS segment stripped from uploaded cargo photo before saving
        var photoBytes = BuildJpegWithExifGpsMarker();
        var photoRes = await svc.UploadAsync(
            load.LoadId,
            new UploadLoadAttachmentCommand("CargoPhoto", null, null, "cargo.jpg", photoBytes),
            ct);
        Assert.True(photoRes.IsSuccess);
        var savedObj = Assert.Single(storage.Objects.Values, b => b.Length > 2 && b[0] == 0xFF && b[1] == 0xD8);
        var savedText = System.Text.Encoding.ASCII.GetString(savedObj);
        Assert.DoesNotContain("GPS-SECRET", savedText, StringComparison.Ordinal);
        Assert.Equal(0xFF, savedObj[^2]);
        Assert.Equal(0xD9, savedObj[^1]);

        // 4. LegalHold blocks server-side quarantine via TransportLoadOperationsGateway
        var storedPhoto = await db.LoadAttachments.FirstAsync(a => a.AttachmentId == photoRes.Value!.AttachmentId, ct);
        storedPhoto.SetLegalHold(true, Guid.CreateVersion7(), Guid.CreateVersion7(), "Evidence hold", DateTimeOffset.UtcNow);
        await db.SaveChangesAsync(ct);

        var opsGateway = new TransportLoadOperationsGateway(db, TimeProvider.System);
        var quarantineRes = await opsGateway.QuarantineAttachmentAsync(
            load.LoadId, storedPhoto.AttachmentId, Guid.CreateVersion7(), HamoolaActorRoles.Admin, "Check hold", ct);
        Assert.False(quarantineRes.IsSuccess);
        Assert.Equal("TransportRequests.Loads.AttachmentUnderLegalHold", quarantineRes.Error!.Code);
        Assert.Equal(ErrorKind.Conflict, quarantineRes.Error.Kind);

        // 5. UpdateMetadataAsync MUST block LegalHold attachments (409)
        var metaRes = await svc.UpdateMetadataAsync(
            load.LoadId, storedPhoto.AttachmentId, new UpdateLoadAttachmentRequest(null, 2), ct);
        Assert.False(metaRes.IsSuccess);
        Assert.Equal("TransportRequests.Loads.AttachmentUnderLegalHold", metaRes.Error!.Code);

        // 6. Malformed JPEG MUST fail closed (422) without persisting raw bytes
        byte[] malformedJpeg = [0xFF, 0xD8, 0xFF, 0xE1, 0x00, 0x50, 0x45, 0x78];
        var corruptRes = await svc.UploadAsync(
            load.LoadId,
            new UploadLoadAttachmentCommand("CargoPhoto", null, null, "corrupt.jpg", malformedJpeg),
            ct);
        Assert.False(corruptRes.IsSuccess);
        Assert.Equal("TransportRequests.Loads.CorruptedImagePayload", corruptRes.Error!.Code);
        Assert.Equal(ErrorKind.Validation, corruptRes.Error.Kind);

        // 7. Admin downloading Quarantined file gets ForceAttachment = true
        var qPhotoRes = await svc.UploadAsync(
            load.LoadId,
            new UploadLoadAttachmentCommand("CargoPhoto", null, null, "q.jpg", [0xFF, 0xD8, 0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00, 0x11, 0xFF, 0xD9]),
            ct);
        Assert.True(qPhotoRes.IsSuccess);
        var qAtt = await db.LoadAttachments.FirstAsync(a => a.AttachmentId == qPhotoRes.Value!.AttachmentId, ct);
        qAtt.Quarantine(Guid.CreateVersion7(), "Suspect", DateTimeOffset.UtcNow);
        await db.SaveChangesAsync(ct);

        actor.ActorRole = HamoolaActorRoles.Admin;
        var qStream = await svc.GetContentAsync(load.LoadId, qAtt.AttachmentId, ct);
        Assert.True(qStream.IsSuccess);
        Assert.True(qStream.Value!.ForceAttachment);
        await qStream.Value.Stream.DisposeAsync();
    }

    [Fact]
    public async Task DuplicateDraftAsync_AndBulkClone_ExcludeQuarantinedAttachments_InsideRollback()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = CreateDb();
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var wrappedDb = new NoNestedTxDbContext(db);

        var ownerAccountId = Guid.NewGuid();
        var actor = new MutableActor { AccountId = ownerAccountId, ActorUserId = Guid.NewGuid(), AccountType = "SHIPPER_BUSINESS", VerificationStatus = "VERIFIED" };
        var storage = new RecordingStorage();
        var geo = new StubGeoReader(Guid.CreateVersion7(), Guid.CreateVersion7(), []);
        var gov = new StubGovernanceReader();
        var draftsSvc = new LoadDraftsService(
            wrappedDb, actor, geo, gov, new LoadLocationResolver(geo), new LoadItemsProcessor(geo), storage, TimeProvider.System);
        var bulkSvc = new BulkLoadCreationService(
            wrappedDb, actor, geo, gov, new LoadLocationResolver(geo), new LoadItemsProcessor(geo), storage, TimeProvider.System);

        var now = DateTimeOffset.UtcNow;
        var source = Load.CreateDraft(ownerAccountId, "ShipperLoad", "Spot", null, now);
        db.Loads.Add(source);

        var cleanKey = $"{source.LoadId:N}/clean.jpg";
        var quarantinedKey = $"{source.LoadId:N}/bad.jpg";
        storage.Objects[cleanKey] = [0xFF, 0xD8, 0xFF, 0xD9];
        storage.Objects[quarantinedKey] = [0xFF, 0xD8, 0xFF, 0xD9];

        var cleanAtt = LoadAttachment.CreateUploadedClean(
            Guid.CreateVersion7(), source.LoadId, ownerAccountId, "CargoPhoto", null, null, 1,
            "clean.jpg", "image/jpeg", "jpg", 4, "1".PadLeft(64, '0'), "mem-vault", cleanKey, now);
        var quarantinedAtt = LoadAttachment.CreateUploadedClean(
            Guid.CreateVersion7(), source.LoadId, ownerAccountId, "CargoPhoto", null, null, 2,
            "bad.jpg", "image/jpeg", "jpg", 4, "2".PadLeft(64, '0'), "mem-vault", quarantinedKey, now);
        quarantinedAtt.Quarantine(Guid.CreateVersion7(), "Malware suspect", now);

        db.LoadAttachments.AddRange(cleanAtt, quarantinedAtt);
        await db.SaveChangesAsync(ct);

        // 1. DuplicateDraftAsync copies ONLY Clean attachments
        var dupRes = await draftsSvc.DuplicateDraftAsync(source.LoadId, ct);
        Assert.True(dupRes.IsSuccess);
        var clonedAttachments = await db.LoadAttachments
            .AsNoTracking()
            .Where(a => a.LoadId == dupRes.Value!.LoadId)
            .ToListAsync(ct);
        Assert.Single(clonedAttachments);
        Assert.Equal("clean.jpg", clonedAttachments[0].OriginalFileName);
        Assert.Equal("Clean", clonedAttachments[0].ScanStatus);

        // 2. BulkLoadCreationService copies ONLY Clean attachments
        var bulkRes = await bulkSvc.BulkCreateDraftsAsync(
            new BulkCreateDraftsRequest(
                Trips: [new BulkLoadTripSpecDto(10000m)],
                IdempotencyKey: $"1b-bulk-{Guid.NewGuid():N}",
                SourceLoadIdForAttachments: source.LoadId),
            headerIdempotencyKey: null,
            ct);
        Assert.True(bulkRes.IsSuccess);
        var bulkLoadId = bulkRes.Value!.CreatedLoads[0].LoadId;
        var bulkAttachments = await db.LoadAttachments
            .AsNoTracking()
            .Where(a => a.LoadId == bulkLoadId)
            .ToListAsync(ct);
        Assert.Single(bulkAttachments);
        Assert.Equal("clean.jpg", bulkAttachments[0].OriginalFileName);
        Assert.Equal("Clean", bulkAttachments[0].ScanStatus);
    }

    [Fact]
    public async Task UploadAsync_PartnerOutboundOtherDocument_PersistsAndRestoresCustomName_AndEnforcesDuplicateHash_InsideRollback()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = CreateDb();
        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var otherDocId = await db.Database.SqlQueryRaw<Guid>(
            "SELECT document_type_id AS \"Value\" FROM administration.document_types WHERE code = 'OTHER' AND requires_custom_description = true LIMIT 1")
            .FirstAsync(ct);

        var ownerAccountId = Guid.NewGuid();
        var actor = new MutableActor
        {
            AccountId = ownerAccountId,
            ActorUserId = Guid.NewGuid(),
            ActorRole = HamoolaActorRoles.PartnerDispatcher,
            AccountType = "TRANSPORT_PARTNER",
            VerificationStatus = "VERIFIED",
        };
        var storage = new RecordingStorage();
        var geo = new StubGeoReader(Guid.CreateVersion7(), Guid.CreateVersion7(), [], otherDocTypeId: otherDocId);
        var svc = new LoadAttachmentsService(db, actor, geo, new StubGovernanceReader(), storage, TimeProvider.System);

        var load = Load.CreateDraft(ownerAccountId, "Outbound", "Spot", null, DateTimeOffset.UtcNow);
        db.Loads.Add(load);
        await db.SaveChangesAsync(ct);

        // 1. Upload first OTHER document with unique content and custom name
        var firstPdf = BuildPdfBytes("unique-other-1");
        var firstRes = await svc.UploadAsync(
            load.LoadId,
            new UploadLoadAttachmentCommand("SupportingDocument", otherDocId, "تصريح جمركي مؤقت", "doc1.pdf", firstPdf),
            ct);
        Assert.True(firstRes.IsSuccess, firstRes.Error?.Code);
        Assert.Equal("تصريح جمركي مؤقت", firstRes.Value!.CustomDocumentTypeName);

        // Verify persisted directly in PostgreSQL & returned by ListAsync
        var persisted = await db.LoadAttachments.AsNoTracking()
            .SingleAsync(a => a.AttachmentId == firstRes.Value.AttachmentId, ct);
        Assert.Equal("تصريح جمركي مؤقت", persisted.CustomDocumentTypeName);

        var listedAfterFirst = await svc.ListAsync(load.LoadId, ct);
        Assert.True(listedAfterFirst.IsSuccess, listedAfterFirst.Error?.Code);
        Assert.Single(listedAfterFirst.Value!);
        Assert.Equal("تصريح جمركي مؤقت", listedAfterFirst.Value![0].CustomDocumentTypeName);

        // 2. Re-uploading EXACT SAME PDF bytes MUST be rejected with DuplicateAttachmentFile (409)
        var dupRes = await svc.UploadAsync(
            load.LoadId,
            new UploadLoadAttachmentCommand("SupportingDocument", otherDocId, "تصريح مكرر", "doc1-copy.pdf", firstPdf),
            ct);
        Assert.False(dupRes.IsSuccess);
        Assert.Equal("TransportRequests.Loads.DuplicateAttachmentFile", dupRes.Error!.Code);
        Assert.Equal(ErrorKind.Conflict, dupRes.Error.Kind);

        // 3. Uploading second OTHER document with DIFFERENT PDF bytes succeeds and restores both custom names
        var secondPdf = BuildPdfBytes("unique-other-2");
        var secondRes = await svc.UploadAsync(
            load.LoadId,
            new UploadLoadAttachmentCommand("SupportingDocument", otherDocId, "شهادة وزن إضافية", "doc2.pdf", secondPdf),
            ct);
        Assert.True(secondRes.IsSuccess, secondRes.Error?.Code);
        Assert.Equal("شهادة وزن إضافية", secondRes.Value!.CustomDocumentTypeName);

        var listedAfterSecond = await svc.ListAsync(load.LoadId, ct);
        Assert.True(listedAfterSecond.IsSuccess, listedAfterSecond.Error?.Code);
        Assert.Equal(2, listedAfterSecond.Value!.Count);
        Assert.Contains(listedAfterSecond.Value, a => a.CustomDocumentTypeName == "تصريح جمركي مؤقت");
        Assert.Contains(listedAfterSecond.Value, a => a.CustomDocumentTypeName == "شهادة وزن إضافية");
    }
}
