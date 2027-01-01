using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Operations;

/// <summary>
/// Implements <see cref="ITransportLoadOperationsGateway"/> to project non-draft loads and
/// synchronize <c>LoadStatus</c> + append-only <c>LoadStatusHistory</c> atomically.
/// </summary>
internal sealed class TransportLoadOperationsGateway(
    ITransportRequestsDbContext db,
    TimeProvider timeProvider,
    Hamoola.BuildingBlocks.Geography.IGeographyReferenceReader? geoReader = null) : ITransportLoadOperationsGateway
{
    public async Task<IReadOnlyList<AdminLoadOperationSourceDto>> ListOperationalLoadsAsync(
        CancellationToken ct = default)
    {
        var loads = await db.Loads
            .AsNoTracking()
            .Where(l => !l.IsDeleted && l.LoadStatus != "Draft")
            .OrderByDescending(l => l.UpdatedAtUtc)
            .Take(200)
            .ToListAsync(ct);

        return await ProjectLoadsAsync(loads, ct);
    }

    public async Task<(IReadOnlyList<AdminLoadOperationSourceDto> Items, Hamoola.BuildingBlocks.Contracts.PaginationMeta Meta)> ListOperationalLoadsPagedAsync(
        string? status,
        string? search,
        string? currency,
        int? page,
        int? pageSize,
        CancellationToken ct = default)
        => await ListOperationalLoadsFilteredPagedAsync(
            new AdminOperationalLoadsFilter(
                Status: status,
                Search: search,
                Currency: currency,
                Page: page,
                PageSize: pageSize),
            ct);

    public async Task<(IReadOnlyList<AdminLoadOperationSourceDto> Items, Hamoola.BuildingBlocks.Contracts.PaginationMeta Meta)> ListOperationalLoadsFilteredPagedAsync(
        AdminOperationalLoadsFilter filter,
        CancellationToken ct = default)
    {
        var (safePage, safeSize) = Hamoola.BuildingBlocks.Contracts.PaginationMeta.Normalize(filter.Page, filter.PageSize);
        var query = db.Loads
            .AsNoTracking()
            .Where(l => !l.IsDeleted && l.LoadStatus != "Draft");

        if (filter.IncludeLoadIds is not null)
        {
            if (filter.IncludeLoadIds.Count == 0)
            {
                return ([], new Hamoola.BuildingBlocks.Contracts.PaginationMeta(safePage, safeSize, 0, false));
            }

            var idSet = filter.IncludeLoadIds.ToList();
            query = query.Where(l => idSet.Contains(l.LoadId));
        }

        if (!string.IsNullOrWhiteSpace(filter.Status) && !string.Equals(filter.Status.Trim(), "All", StringComparison.OrdinalIgnoreCase))
        {
            var trimmedStatus = filter.Status.Trim();
            if (string.Equals(trimmedStatus, "EscrowOrTransit", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(l => l.LoadStatus == "EscrowFunded" || l.LoadStatus == "InTransit");
            }
            else if (string.Equals(trimmedStatus, "ClosedOrCancelled", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(l => l.LoadStatus == "Completed" || l.LoadStatus == "Cancelled");
            }
            else
            {
                query = query.Where(l => l.LoadStatus == trimmedStatus);
            }
        }

        if (!string.IsNullOrWhiteSpace(filter.Currency) && !string.Equals(filter.Currency.Trim(), "All", StringComparison.OrdinalIgnoreCase))
        {
            var upperCur = filter.Currency.Trim().ToUpperInvariant();
            query = query.Where(l => l.LoadCurrency == upperCur);
        }

        if (!string.IsNullOrWhiteSpace(filter.LoadSource) && !string.Equals(filter.LoadSource.Trim(), "All", StringComparison.OrdinalIgnoreCase))
        {
            var trimmedSource = filter.LoadSource.Trim();
            query = query.Where(l => l.LoadSource == trimmedSource);
        }

        if (!string.IsNullOrWhiteSpace(filter.PricingMode) && !string.Equals(filter.PricingMode.Trim(), "All", StringComparison.OrdinalIgnoreCase))
        {
            var trimmedMode = filter.PricingMode.Trim();
            if (string.Equals(trimmedMode, "OpenBidding", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(l => l.IsNegotiable);
            }
            else if (string.Equals(trimmedMode, "FixedPriceInstantBook", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(l => !l.IsNegotiable);
            }
        }

        if (filter.RequiresPermitOnly == true)
        {
            query = query.Where(l => l.RequiresSpecialPermit);
        }

        if (filter.CreationBatchId.HasValue)
        {
            query = query.Where(l => l.CreationBatchId == filter.CreationBatchId.Value);
        }

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var term = filter.Search.Trim().ToUpperInvariant();
            query = query.Where(l =>
                l.PublicLoadNumber.ToUpper().Contains(term)
                || (l.ShipperReferenceNumber != null && l.ShipperReferenceNumber.ToUpper().Contains(term))
                || (l.CustomCargoCategoryName != null && l.CustomCargoCategoryName.ToUpper().Contains(term))
                || (l.CustomTruckSpecification != null && l.CustomTruckSpecification.ToUpper().Contains(term)));
        }

        if (filter.RestrictedOnly == true)
        {
            var candidateIds = await query.Select(l => l.LoadId).ToListAsync(ct);
            if (candidateIds.Count == 0)
            {
                return ([], new Hamoola.BuildingBlocks.Contracts.PaginationMeta(safePage, safeSize, 0, false));
            }

            var restrictedIds = await ResolveRestrictedLoadIdsAsync(candidateIds, ct);
            var restrictedList = restrictedIds.ToList();
            query = query.Where(l => l.RequiresSpecialPermit || restrictedList.Contains(l.LoadId));
        }

        var total = await query.CountAsync(ct);
        var pageLoads = await query
            .OrderByDescending(l => l.UpdatedAtUtc)
            .ThenByDescending(l => l.LoadId)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(ct);

        var projected = await ProjectLoadsAsync(pageLoads, ct, includeDetails: false);
        return (projected, new Hamoola.BuildingBlocks.Contracts.PaginationMeta(safePage, safeSize, total, safePage * safeSize < total));
    }

    public async Task<AdminLoadOperationSourceDto?> GetOperationalLoadByIdAsync(
        Guid loadId,
        CancellationToken ct = default)
    {
        var load = await db.Loads
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.LoadId == loadId && !l.IsDeleted && l.LoadStatus != "Draft", ct);

        if (load is null) return null;

        var projected = await ProjectLoadsAsync([load], ct, includeDetails: true);
        return projected.FirstOrDefault();
    }

    public async Task<Result<DispatchDocumentsReadinessDto>> VerifyDispatchDocumentsReadinessAsync(
        Guid loadId,
        bool includeOwnerInternalDetails = false,
        CancellationToken ct = default)
    {
        var load = await db.Loads
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.LoadId == loadId && !l.IsDeleted, ct);
        if (load is null)
        {
            return Result<DispatchDocumentsReadinessDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var readiness = await DispatchDocumentsEvaluator.EvaluateAsync(db, geoReader, load, ct);
        var projected = DispatchDocumentsEvaluator.ApplyViewerProjection(readiness, includeOwnerInternalDetails);
        return Result<DispatchDocumentsReadinessDto>.Success(projected);
    }

    public async Task<Result<AdminLoadStatusSyncResult>> SyncLoadStatusAsync(
        AdminLoadStatusSyncCommand command,
        CancellationToken ct = default)
    {
        var target = command.TargetLoadStatus.Trim();
        if (target is not ("Published" or "Suspended" or "Draft" or "Cancelled" or "EscrowFunded" or "InTransit" or "Disputed" or "Completed"))
        {
            return Result<AdminLoadStatusSyncResult>.Failure(
                new DomainError("TransportRequests.Loads.InvalidOperationalStatus", ErrorKind.Validation));
        }

        Result<AdminLoadStatusSyncResult> outcome = Result<AdminLoadStatusSyncResult>.Failure(
            new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));

        await db.ExecuteInTransactionAsync(async token =>
        {
            await db.LockLoadRowForUpdateAsync(command.LoadId, token);

            var load = await db.Loads.FirstOrDefaultAsync(l => l.LoadId == command.LoadId && !l.IsDeleted, token);
            if (load is null)
            {
                outcome = Result<AdminLoadStatusSyncResult>.Failure(
                    new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
                return;
            }

            if (load.LoadStatus == "Draft")
            {
                outcome = Result<AdminLoadStatusSyncResult>.Failure(
                    new DomainError("TransportRequests.Loads.DraftCannotBeModerated", ErrorKind.Conflict));
                return;
            }

            if (command.ExpectedDraftVersion.HasValue && load.DraftVersion != command.ExpectedDraftVersion.Value)
            {
                outcome = Result<AdminLoadStatusSyncResult>.Failure(
                    new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
                return;
            }

            // Unconditionally enforce dispatch readiness and valid source status whenever transitioning to InTransit.
            if (target == "InTransit")
            {
                if (load.LoadStatus is not ("EscrowFunded" or "InTransit"))
                {
                    outcome = Result<AdminLoadStatusSyncResult>.Failure(
                        new DomainError("TransportRequests.Loads.InvalidOperationalStatus", ErrorKind.Conflict));
                    return;
                }

                var readiness = await DispatchDocumentsEvaluator.EvaluateAsync(db, geoReader, load, token);
                if (!readiness.IsReadyForDispatch)
                {
                    var missingLabels = string.Join("، ", readiness.MissingMandatoryBeforeDispatch.Select(m => m.DocumentTypeNameAr));
                    outcome = Result<AdminLoadStatusSyncResult>.Failure(
                        new DomainError(
                            "TransportRequests.Loads.DispatchDocumentsIncomplete",
                            ErrorKind.Unprocessable,
                            null,
                            missingLabels));
                    return;
                }
            }

            var previousStatus = load.LoadStatus;
            var nowUtc = timeProvider.GetUtcNow();

            if (previousStatus != target)
            {
                load.SetOperationalStatus(target, nowUtc);
            }

            if (previousStatus != target || command.AllowSameStatusHistoryEntry)
            {
                db.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
                    load.LoadId,
                    fromStatus: previousStatus,
                    toStatus: target,
                    changedByAccountId: null,
                    changedByActorUserId: command.ActorUserId,
                    actorRole: command.ActorRole,
                    reasonCode: command.ReasonCode,
                    reasonNotes: command.ReasonNotes,
                    occurredAtUtc: nowUtc));
            }

            try
            {
                await db.SaveChangesAsync(token);
            }
            catch (DbUpdateConcurrencyException)
            {
                outcome = Result<AdminLoadStatusSyncResult>.Failure(
                    new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
                return;
            }

            outcome = Result<AdminLoadStatusSyncResult>.Success(new AdminLoadStatusSyncResult(
                load.LoadId,
                previousStatus,
                load.LoadStatus,
                load.DraftVersion));
        }, ct);

        return outcome;
    }

    public async Task<Result> QuarantineAttachmentAsync(
        Guid loadId,
        Guid attachmentId,
        Guid adminUserId,
        string actorRole,
        string reason,
        CancellationToken ct = default)
    {
        Result outcome = Result.Failure(
            new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));

        await db.ExecuteInTransactionAsync(async token =>
        {
            // Serialize quarantine with Upload, Replace, and InTransit transition on the same load row.
            await db.LockLoadRowForUpdateAsync(loadId, token);

            var load = await db.Loads.FirstOrDefaultAsync(l => l.LoadId == loadId && !l.IsDeleted, token);
            if (load is null)
            {
                outcome = Result.Failure(
                    new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
                return;
            }

            var attachment = await db.LoadAttachments.FirstOrDefaultAsync(
                a => a.AttachmentId == attachmentId
                  && a.LoadId == loadId
                  && !a.IsDeleted
                  && a.UploadStatus == "Uploaded",
                token);
            if (attachment is null)
            {
                outcome = Result.Failure(
                    new DomainError("TransportRequests.Loads.AttachmentNotFound", ErrorKind.NotFound));
                return;
            }

            var nowUtc = timeProvider.GetUtcNow();
            var res = attachment.Quarantine(adminUserId, reason, nowUtc);
            if (!res.IsSuccess)
            {
                outcome = res;
                return;
            }

            if (load.LoadStatus != "Draft")
            {
                db.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
                    load.LoadId,
                    fromStatus: load.LoadStatus,
                    toStatus: load.LoadStatus,
                    changedByAccountId: null,
                    changedByActorUserId: adminUserId,
                    actorRole: actorRole,
                    reasonCode: "ATTACHMENT_QUARANTINED",
                    reasonNotes: reason.Trim(),
                    occurredAtUtc: nowUtc));
            }

            await db.SaveChangesAsync(token);
            outcome = Result.Success();
        }, ct);

        return outcome;
    }

    private async Task<HashSet<Guid>> ResolveRestrictedLoadIdsAsync(
        IReadOnlyCollection<Guid> loadIds,
        CancellationToken ct)
    {
        var restricted = new HashSet<Guid>();
        if (loadIds.Count == 0 || geoReader is null) return restricted;

        var loadItemTypes = await db.LoadItems
            .AsNoTracking()
            .Where(i => loadIds.Contains(i.LoadId) && i.CargoItemTypeId != null)
            .Select(i => new { i.LoadId, ItemTypeId = i.CargoItemTypeId!.Value })
            .ToListAsync(ct);

        var restrictedCache = new Dictionary<Guid, bool>();
        foreach (var row in loadItemTypes)
        {
            if (!restrictedCache.TryGetValue(row.ItemTypeId, out var isRestricted))
            {
                var itemMeta = await geoReader.GetActiveCargoItemTypeAsync(row.ItemTypeId, ct);
                isRestricted = itemMeta?.IsRestrictedOrHazardous ?? false;
                restrictedCache[row.ItemTypeId] = isRestricted;
            }
            if (isRestricted)
            {
                restricted.Add(row.LoadId);
            }
        }

        return restricted;
    }

    private async Task<IReadOnlyList<AdminLoadOperationSourceDto>> ProjectLoadsAsync(
        IReadOnlyList<Load> loads,
        CancellationToken ct,
        bool includeDetails = false)
    {
        if (loads.Count == 0) return [];

        var loadIds = loads.Select(l => l.LoadId).ToList();

        var stopsByLoad = (await db.LoadLocations
                .AsNoTracking()
                .Where(s => loadIds.Contains(s.LoadId))
                .OrderBy(s => s.SequenceOrder)
                .ToListAsync(ct))
            .GroupBy(s => s.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var attachmentsByLoad = (await db.LoadAttachments
                .AsNoTracking()
                .Where(a => loadIds.Contains(a.LoadId) && !a.IsDeleted && a.UploadStatus == "Uploaded")
                .OrderBy(a => a.AttachmentCategory)
                .ThenBy(a => a.DisplayOrder)
                .ToListAsync(ct))
            .GroupBy(a => a.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var historyByLoad = (await db.LoadStatusHistory
                .AsNoTracking()
                .Where(h => loadIds.Contains(h.LoadId))
                .OrderByDescending(h => h.OccurredAtUtc)
                .ToListAsync(ct))
            .GroupBy(h => h.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var itemsByLoad = includeDetails
            ? (await db.LoadItems
                    .AsNoTracking()
                    .Where(i => loadIds.Contains(i.LoadId))
                    .OrderBy(i => i.ItemOrder)
                    .ToListAsync(ct))
                .GroupBy(i => i.LoadId)
                .ToDictionary(g => g.Key, g => g.ToList())
            : [];

        var handlingByLoad = includeDetails
            ? (await db.LoadHandlingRequirements
                    .AsNoTracking()
                    .Where(h => loadIds.Contains(h.LoadId))
                    .ToListAsync(ct))
                .GroupBy(h => h.LoadId)
                .ToDictionary(g => g.Key, g => g.ToList())
            : [];

        var restrictedItemIds = new HashSet<Guid>();
        var restrictedItemLoadIds = new HashSet<Guid>();
        if (geoReader is not null)
        {
            if (includeDetails)
            {
                var restrictedCache = new Dictionary<Guid, bool>();
                foreach (var kvp in itemsByLoad)
                {
                    foreach (var item in kvp.Value.Where(i => i.CargoItemTypeId.HasValue))
                    {
                        var typeId = item.CargoItemTypeId!.Value;
                        if (!restrictedCache.TryGetValue(typeId, out var isRestricted))
                        {
                            var itemMeta = await geoReader.GetActiveCargoItemTypeAsync(typeId, ct);
                            isRestricted = itemMeta?.IsRestrictedOrHazardous ?? false;
                            restrictedCache[typeId] = isRestricted;
                        }
                        if (isRestricted)
                        {
                            restrictedItemIds.Add(typeId);
                            restrictedItemLoadIds.Add(kvp.Key);
                        }
                    }
                }
            }
            else
            {
                restrictedItemLoadIds = await ResolveRestrictedLoadIdsAsync(loadIds, ct);
            }
        }

        return loads.Select(load =>
        {
            var stops = stopsByLoad.TryGetValue(load.LoadId, out var sList) ? sList : [];
            var attachments = attachmentsByLoad.TryGetValue(load.LoadId, out var aList) ? aList : [];
            var history = historyByLoad.TryGetValue(load.LoadId, out var hList) ? hList : [];
            var items = includeDetails && itemsByLoad.TryGetValue(load.LoadId, out var iList) ? iList : [];
            var handlings = includeDetails && handlingByLoad.TryGetValue(load.LoadId, out var hrList) ? hrList : [];

            var origin = stops.FirstOrDefault(s => s.LocationType == "Pickup");
            var dest = stops.LastOrDefault(s => s.LocationType == "Dropoff");

            var customParts = new List<string>();
            if (!string.IsNullOrWhiteSpace(load.CustomCargoCategoryName))
                customParts.Add(load.CustomCargoCategoryName);
            if (!string.IsNullOrWhiteSpace(load.CustomTruckSpecification))
                customParts.Add(load.CustomTruckSpecification);
            foreach (var stop in stops)
            {
                if (!string.IsNullOrWhiteSpace(stop.CustomCityName))
                    customParts.Add(stop.CustomCityName);
                if (!string.IsNullOrWhiteSpace(stop.CustomDistrictName))
                    customParts.Add(stop.CustomDistrictName);
            }

            return new AdminLoadOperationSourceDto(
                LoadId: load.LoadId,
                PublicLoadNumber: load.PublicLoadNumber ?? string.Empty,
                LoadSource: load.LoadSource,
                OwnerAccountId: load.OwnerAccountId,
                LoadStatus: load.LoadStatus,
                DraftVersion: load.DraftVersion,
                OriginRegionId: origin?.RegionId,
                OriginCityId: origin?.CityId,
                OriginLogisticsHubId: origin?.LogisticsHubId,
                OriginCustomCityName: origin?.CustomCityName,
                DestinationRegionId: dest?.RegionId,
                DestinationCityId: dest?.CityId,
                DestinationLogisticsHubId: dest?.LogisticsHubId,
                DestinationCustomCityName: dest?.CustomCityName,
                StopCount: stops.Count,
                PrimaryCargoCategoryId: load.PrimaryCargoCategoryId,
                CustomCargoCategoryName: load.CustomCargoCategoryName,
                EstimatedTotalWeightKg: load.EstimatedTotalWeightKg ?? 0m,
                TruckTypeId: load.TruckTypeId,
                BodyTypeId: load.BodyTypeId,
                TrailerTypeId: load.TrailerTypeId,
                CustomTruckSpecification: load.CustomTruckSpecification,
                IsNegotiable: load.IsNegotiable,
                FreightPriceAmount: load.FreightPriceAmount,
                LoadCurrency: load.LoadCurrency,
                PickupWindowStartUtc: load.PickupWindowStartUtc,
                HasCustomCatalogValues: customParts.Count > 0,
                CustomCatalogSummary: customParts.Count > 0 ? string.Join(" • ", customParts.Distinct()) : null,
                Attachments: attachments.Select(a => new AdminLoadAttachmentSourceDto(
                    a.AttachmentId,
                    a.AttachmentCategory,
                    a.DocumentTypeId,
                    a.CustomDocumentTypeName,
                    a.OriginalFileName,
                    a.FileSizeBytes,
                    a.UploadStatus,
                    a.ScanStatus,
                    a.CreatedAtUtc,
                    a.QuarantinedReason,
                    a.ModeratedAtUtc,
                    a.LegalHoldActive,
                    a.LegalHoldReason)).ToList(),
                StatusHistory: history.Select(h => new AdminLoadStatusHistorySourceDto(
                    h.HistoryId,
                    h.FromStatus,
                    h.ToStatus,
                    h.ActorRole,
                    h.ReasonCode,
                    h.ReasonNotes,
                    h.OccurredAtUtc)).ToList(),
                CreatedAtUtc: load.CreatedAtUtc,
                UpdatedAtUtc: load.UpdatedAtUtc,
                RequiresSpecialPermit: load.RequiresSpecialPermit,
                CargoPhotoCount: attachments.Count(a => a.AttachmentCategory == "CargoPhoto" && a.ScanStatus == "Clean"),
                HasRestrictedOrHazardousItem: restrictedItemLoadIds.Contains(load.LoadId),
                ShipperReferenceNumber: load.ShipperReferenceNumber,
                DeliveryDeadlineUtc: load.DeliveryDeadlineUtc,
                EstimatedTotalVolumeCbm: load.EstimatedTotalVolumeCbm,
                EstimatedDistanceKm: load.EstimatedDistanceKm,
                TempControlMode: load.TempControlMode,
                RequiredTempMinC: load.RequiredTempMinC,
                RequiredTempMaxC: load.RequiredTempMaxC,
                HandlingInstructions: load.HandlingInstructions,
                Stops: includeDetails
                    ? stops.Select(s => new AdminLoadStopSourceDto(
                        s.LoadLocationId,
                        s.LocationType,
                        s.SequenceOrder,
                        s.RegionId,
                        s.CityId,
                        s.DistrictId,
                        s.LogisticsHubId,
                        s.CustomCityName,
                        s.CustomDistrictName,
                        s.FacilityName,
                        s.AddressLine,
                        s.Latitude,
                        s.Longitude,
                        s.CoordinatePrecision,
                        s.WindowStartUtc,
                        s.WindowEndUtc,
                        s.LocationLandmarkNotes,
                        s.ContactName,
                        s.ContactPhone)).ToList()
                    : null,
                Items: includeDetails
                    ? items.Select(i => new AdminLoadItemSourceDto(
                        i.LoadItemId,
                        i.ItemOrder,
                        i.CargoItemTypeId,
                        i.ItemDescription,
                        i.Quantity,
                        i.PackagingUnitId,
                        i.CustomPackagingUnitName,
                        i.UnitWeightKg,
                        i.TotalItemWeightKg,
                        i.LengthCm,
                        i.WidthCm,
                        i.HeightCm,
                        i.UnitVolumeCbm,
                        i.IsStackable,
                        i.CargoItemTypeId.HasValue && restrictedItemIds.Contains(i.CargoItemTypeId.Value))).ToList()
                    : null,
                HandlingRequirements: includeDetails
                    ? handlings.Select(hr => new AdminLoadHandlingSourceDto(
                        hr.RequirementId,
                        hr.IsMandatory,
                        hr.CustomDescription)).ToList()
                    : null,
                CreationBatchId: load.CreationBatchId,
                BatchSequenceNumber: load.BatchSequenceNumber);
        }).ToList();
    }

    public async Task<Result<int>> SetLoadAttachmentsLegalHoldAsync(
        Guid loadId,
        bool isLocked,
        Guid? disputeId,
        Guid actorUserId,
        string? reason,
        CancellationToken ct = default)
    {
        var updatedCount = 0;
        await db.ExecuteInTransactionAsync(async token =>
        {
            await db.LockLoadRowForUpdateAsync(loadId, token);

            var attachments = await db.LoadAttachments
                .Where(a => a.LoadId == loadId && !a.IsDeleted)
                .ToListAsync(token);

            if (attachments.Count == 0)
            {
                updatedCount = 0;
                return;
            }

            var nowUtc = timeProvider.GetUtcNow();
            foreach (var attachment in attachments)
            {
                attachment.SetLegalHold(isLocked, disputeId, actorUserId, reason, nowUtc);
            }

            await db.SaveChangesAsync(token);
            updatedCount = attachments.Count;
        }, ct);

        return Result<int>.Success(updatedCount);
    }
}
