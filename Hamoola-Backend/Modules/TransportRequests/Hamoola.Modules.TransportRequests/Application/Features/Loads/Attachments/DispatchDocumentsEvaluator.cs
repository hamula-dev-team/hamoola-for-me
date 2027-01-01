using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;

/// <summary>
/// Shared evaluator for post-publish dispatch document requirements (1C.1 / DEC-PROD-026).
/// Evaluates immutable per-cycle snapshots for newly published loads, and keeps legacy
/// pre-1C.1 loads (without a snapshot) safely non-blocking.
/// </summary>
internal static class DispatchDocumentsEvaluator
{
    public const string EvaluationSourceSnapshot = "PublishSnapshot";
    public const string EvaluationSourceLegacy = "LegacyNoSnapshot";
    public const string ResponsiblePartyLoadOwner = "LoadOwner";

    public static bool CanOwnerMutateDispatchDocsInStatus(string loadStatus) =>
        loadStatus is "Published" or "EscrowFunded";

    public static async Task<DispatchDocumentsReadinessDto> EvaluateAsync(
        ITransportRequestsDbContext db,
        IGeographyReferenceReader? geoReader,
        Load load,
        CancellationToken ct,
        bool isCommercialShipper = true)
    {
        var attachments = await db.LoadAttachments
            .AsNoTracking()
            .Where(a => a.LoadId == load.LoadId && !a.IsDeleted && a.AttachmentCategory == "SupportingDocument")
            .OrderByDescending(a => a.UpdatedAtUtc)
            .ToListAsync(ct);

        if (load.HasDocRulesSnapshot)
        {
            var targetCycle = load.LatestDocSnapshotCycle;
            var snapQuery = db.LoadDocumentRequirementSnapshots
                .AsNoTracking()
                .Where(s => s.LoadId == load.LoadId);

            if (targetCycle.HasValue)
            {
                snapQuery = snapQuery.Where(s => s.CycleNumber == targetCycle.Value);
            }

            var snapshots = await snapQuery
                .OrderBy(s => s.RequirementStage == "RequiredBeforeDispatch" ? 0
                            : s.RequirementStage == "RequiredBeforePublish" ? 1 : 2)
                .ThenBy(s => s.DocumentTypeCode)
                .ToListAsync(ct);

            var items = await BuildRequirementItemsAsync(
                geoReader,
                snapshots.Select(s => new RequirementRow(
                    s.DocumentTypeId,
                    s.DocumentTypeCode,
                    s.DocumentTypeNameAr ?? s.DocumentTypeCode,
                    s.DocumentTypeNameEn ?? s.DocumentTypeCode,
                    s.RequirementStage,
                    s.TriggerKind,
                    s.NotesAr,
                    s.NotesEn,
                    s.VisibleToIndividualShipper)).ToList(),
                attachments,
                ct);

            var isReady = items
                .Where(i => i.RequirementStage == "RequiredBeforeDispatch")
                .All(i => i.Status == "Satisfied");

            return new DispatchDocumentsReadinessDto(
                LoadId: load.LoadId,
                IsReadyForDispatch: isReady,
                EvaluationSource: EvaluationSourceSnapshot,
                SnapshotCycleNumber: targetCycle,
                LoadStatus: load.LoadStatus,
                Items: items);
        }

        // Legacy load published before 1C.1 snapshot rollout:
        // Never retroactively block InTransit; surface matched live rules as non-blocking advisories.
        if (geoReader is null)
        {
            return new DispatchDocumentsReadinessDto(
                load.LoadId,
                IsReadyForDispatch: true,
                EvaluationSource: EvaluationSourceLegacy,
                SnapshotCycleNumber: null,
                LoadStatus: load.LoadStatus,
                Items: []);
        }

        var stops = await db.LoadLocations
            .AsNoTracking()
            .Where(s => s.LoadId == load.LoadId)
            .OrderBy(s => s.SequenceOrder)
            .ToListAsync(ct);

        var loadItems = await db.LoadItems
            .AsNoTracking()
            .Where(i => i.LoadId == load.LoadId)
            .ToListAsync(ct);

        var cargoCat = load.PrimaryCargoCategoryId.HasValue
            ? await geoReader.GetActiveCargoCategoryAsync(load.PrimaryCargoCategoryId.Value, ct)
            : null;

        var eval = await DocumentRequirementRuleEvaluator.EvaluateAsync(
            geoReader,
            load,
            stops,
            loadItems,
            cargoCat,
            attachments,
            ct,
            isCommercialShipper: isCommercialShipper);

        var legacyItems = await BuildRequirementItemsAsync(
            geoReader,
            eval.MatchedRules.Select(r => new RequirementRow(
                r.DocumentTypeId,
                r.DocumentTypeCode,
                r.DocumentTypeNameAr ?? r.DocumentTypeCode,
                r.DocumentTypeNameEn ?? r.DocumentTypeCode,
                r.RequirementStage,
                r.TriggerKind,
                r.NotesAr,
                r.NotesEn,
                r.VisibleToIndividualShipper,
                r.RequiresCustomDescription)).ToList(),
            attachments,
            ct);

        return new DispatchDocumentsReadinessDto(
            LoadId: load.LoadId,
            IsReadyForDispatch: true,
            EvaluationSource: EvaluationSourceLegacy,
            SnapshotCycleNumber: null,
            LoadStatus: load.LoadStatus,
            Items: legacyItems);
    }

    public static async Task<(string EvaluationSource, DispatchDocumentRequirementItemDto? Requirement)> FindPostPublishRequirementAsync(
        ITransportRequestsDbContext db,
        IGeographyReferenceReader? geoReader,
        Load load,
        Guid documentTypeId,
        CancellationToken ct)
    {
        var readiness = await EvaluateAsync(db, geoReader, load, ct);
        var match = readiness.Items.FirstOrDefault(i =>
            i.DocumentTypeId == documentTypeId
            && i.RequirementStage == "RequiredBeforeDispatch");
        return (readiness.EvaluationSource, match);
    }

    /// <summary>
    /// Single server-side privacy projection shared by <c>LoadAttachmentsService.GetDispatchDocumentsAsync</c>
    /// and <c>TripExecutionService.GetExecutionByLoadAsync</c>. Non-owner/non-admin viewers (e.g. executing
    /// carrier or driver) never receive internal quarantine status, reasons, legal hold flags, or blocked attachment IDs/names.
    /// </summary>
    public static DispatchDocumentsReadinessDto ApplyViewerProjection(
        DispatchDocumentsReadinessDto readiness,
        bool includeOwnerInternalDetails)
    {
        if (includeOwnerInternalDetails)
        {
            return readiness;
        }

        var projectedItems = readiness.Items.Select(item =>
        {
            if (item.Status == "Satisfied")
            {
                return item with
                {
                    ScanStatus = "Clean",
                    LegalHoldActive = false,
                    QuarantinedReason = null,
                };
            }

            return item with
            {
                Status = "Missing",
                AttachmentId = null,
                OriginalFileName = null,
                CustomDocumentTypeName = null,
                ScanStatus = null,
                LegalHoldActive = false,
                QuarantinedReason = null,
            };
        }).ToList();

        return readiness with { Items = projectedItems };
    }

    private sealed record RequirementRow(
        Guid DocumentTypeId,
        string DocumentTypeCode,
        string DocumentTypeNameAr,
        string DocumentTypeNameEn,
        string RequirementStage,
        string TriggerKind,
        string? NotesAr,
        string? NotesEn,
        bool VisibleToIndividualShipper,
        bool? RequiresCustomDescription = null);

    private static async Task<List<DispatchDocumentRequirementItemDto>> BuildRequirementItemsAsync(
        IGeographyReferenceReader? geoReader,
        IReadOnlyList<RequirementRow> rows,
        IReadOnlyList<LoadAttachment> attachments,
        CancellationToken ct)
    {
        // Deduplicate by DocumentTypeId, elevating the strictest requirement stage if multiple triggers match.
        var byDoc = new Dictionary<Guid, RequirementRow>();
        foreach (var row in rows)
        {
            if (!byDoc.TryGetValue(row.DocumentTypeId, out var existing)
                || StagePriority(row.RequirementStage) < StagePriority(existing.RequirementStage))
            {
                byDoc[row.DocumentTypeId] = row;
            }
        }

        var customDescCache = new Dictionary<Guid, bool>();
        var result = new List<DispatchDocumentRequirementItemDto>(byDoc.Count);
        foreach (var row in byDoc.Values.OrderBy(r => StagePriority(r.RequirementStage)).ThenBy(r => r.DocumentTypeCode))
        {
            bool requiresCustomDesc;
            if (row.RequiresCustomDescription.HasValue)
            {
                requiresCustomDesc = row.RequiresCustomDescription.Value;
            }
            else if (customDescCache.TryGetValue(row.DocumentTypeId, out var cached))
            {
                requiresCustomDesc = cached;
            }
            else
            {
                var docMeta = geoReader is not null
                    ? await geoReader.GetDocumentTypeByIdAsync(row.DocumentTypeId, ct)
                    : null;
                requiresCustomDesc = docMeta?.RequiresCustomDescription
                    ?? string.Equals(row.DocumentTypeCode, "OTHER", StringComparison.OrdinalIgnoreCase);
                customDescCache[row.DocumentTypeId] = requiresCustomDesc;
            }

            var matches = attachments.Where(a => a.DocumentTypeId == row.DocumentTypeId).ToList();
            var clean = matches.FirstOrDefault(a => a.UploadStatus == "Uploaded" && a.ScanStatus == "Clean");
            var quarantined = matches.FirstOrDefault(a => a.UploadStatus == "Uploaded" && a.ScanStatus == "Quarantined");
            var pending = matches.FirstOrDefault(a => a.UploadStatus != "Uploaded" || a.ScanStatus == "Pending");

            string status;
            LoadAttachment? chosen;
            if (clean is not null)
            {
                status = "Satisfied";
                chosen = clean;
            }
            else if (quarantined is not null)
            {
                status = "Quarantined";
                chosen = quarantined;
            }
            else if (pending is not null)
            {
                status = "PendingScan";
                chosen = pending;
            }
            else
            {
                status = "Missing";
                chosen = null;
            }

            result.Add(new DispatchDocumentRequirementItemDto(
                DocumentTypeId: row.DocumentTypeId,
                DocumentTypeCode: row.DocumentTypeCode,
                DocumentTypeNameAr: row.DocumentTypeNameAr,
                DocumentTypeNameEn: row.DocumentTypeNameEn,
                RequirementStage: row.RequirementStage,
                TriggerKind: row.TriggerKind,
                NotesAr: row.NotesAr,
                NotesEn: row.NotesEn,
                Status: status,
                ResponsibleParty: ResponsiblePartyLoadOwner,
                VisibleToIndividualShipper: row.VisibleToIndividualShipper,
                AttachmentId: chosen?.AttachmentId,
                OriginalFileName: chosen?.OriginalFileName,
                CustomDocumentTypeName: chosen?.CustomDocumentTypeName,
                ScanStatus: chosen?.ScanStatus,
                LegalHoldActive: chosen?.LegalHoldActive ?? false,
                QuarantinedReason: chosen?.QuarantinedReason,
                RequiresCustomDescription: requiresCustomDesc));
        }

        return result;
    }

    private static int StagePriority(string stage) => stage switch
    {
        "RequiredBeforeDispatch" => 0,
        "RequiredBeforePublish" => 1,
        _ => 2,
    };
}
