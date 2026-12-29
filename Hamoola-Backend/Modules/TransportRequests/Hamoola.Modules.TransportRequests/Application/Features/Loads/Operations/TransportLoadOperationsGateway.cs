using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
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
    {
        var (safePage, safeSize) = Hamoola.BuildingBlocks.Contracts.PaginationMeta.Normalize(page, pageSize);
        var query = db.Loads
            .AsNoTracking()
            .Where(l => !l.IsDeleted && l.LoadStatus != "Draft");

        if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status.Trim(), "All", StringComparison.OrdinalIgnoreCase))
        {
            var trimmedStatus = status.Trim();
            query = query.Where(l => l.LoadStatus == trimmedStatus);
        }

        if (!string.IsNullOrWhiteSpace(currency) && !string.Equals(currency.Trim(), "All", StringComparison.OrdinalIgnoreCase))
        {
            var upperCur = currency.Trim().ToUpperInvariant();
            query = query.Where(l => l.LoadCurrency == upperCur);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToUpperInvariant();
            query = query.Where(l =>
                l.PublicLoadNumber.ToUpper().Contains(term)
                || (l.ShipperReferenceNumber != null && l.ShipperReferenceNumber.ToUpper().Contains(term)));
        }

        var total = await query.CountAsync(ct);
        var pageLoads = await query
            .OrderByDescending(l => l.UpdatedAtUtc)
            .ThenByDescending(l => l.LoadId)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(ct);

        var projected = await ProjectLoadsAsync(pageLoads, ct);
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

        var projected = await ProjectLoadsAsync([load], ct);
        return projected.FirstOrDefault();
    }

    public async Task<Result<AdminLoadStatusSyncResult>> SyncLoadStatusAsync(
        AdminLoadStatusSyncCommand command,
        CancellationToken ct = default)
    {
        var load = await db.Loads.FirstOrDefaultAsync(l => l.LoadId == command.LoadId && !l.IsDeleted, ct);
        if (load is null)
        {
            return Result<AdminLoadStatusSyncResult>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        if (load.LoadStatus == "Draft")
        {
            return Result<AdminLoadStatusSyncResult>.Failure(
                new DomainError("TransportRequests.Loads.DraftCannotBeModerated", ErrorKind.Conflict));
        }

        if (command.ExpectedDraftVersion.HasValue && load.DraftVersion != command.ExpectedDraftVersion.Value)
        {
            return Result<AdminLoadStatusSyncResult>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var target = command.TargetLoadStatus.Trim();
        if (target is not ("Published" or "Suspended"))
        {
            return Result<AdminLoadStatusSyncResult>.Failure(
                new DomainError("TransportRequests.Loads.InvalidOperationalStatus", ErrorKind.Validation));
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
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<AdminLoadStatusSyncResult>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        return Result<AdminLoadStatusSyncResult>.Success(new AdminLoadStatusSyncResult(
            load.LoadId,
            previousStatus,
            load.LoadStatus,
            load.DraftVersion));
    }

    public async Task<Result> QuarantineAttachmentAsync(
        Guid loadId,
        Guid attachmentId,
        Guid adminUserId,
        string actorRole,
        string reason,
        CancellationToken ct = default)
    {
        var load = await db.Loads.FirstOrDefaultAsync(l => l.LoadId == loadId && !l.IsDeleted, ct);
        if (load is null)
        {
            return Result.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var attachment = await db.LoadAttachments.FirstOrDefaultAsync(
            a => a.AttachmentId == attachmentId
              && a.LoadId == loadId
              && !a.IsDeleted
              && a.UploadStatus == "Uploaded",
            ct);
        if (attachment is null)
        {
            return Result.Failure(
                new DomainError("TransportRequests.Loads.AttachmentNotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var res = attachment.Quarantine(adminUserId, reason, nowUtc);
        if (!res.IsSuccess)
        {
            return res;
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

        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    private async Task<IReadOnlyList<AdminLoadOperationSourceDto>> ProjectLoadsAsync(
        IReadOnlyList<Load> loads,
        CancellationToken ct)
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

        var restrictedItemLoadIds = new HashSet<Guid>();
        if (geoReader is not null)
        {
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
                    restrictedItemLoadIds.Add(row.LoadId);
                }
            }
        }

        return loads.Select(load =>
        {
            var stops = stopsByLoad.TryGetValue(load.LoadId, out var sList) ? sList : [];
            var attachments = attachmentsByLoad.TryGetValue(load.LoadId, out var aList) ? aList : [];
            var history = historyByLoad.TryGetValue(load.LoadId, out var hList) ? hList : [];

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
                    a.ModeratedAtUtc)).ToList(),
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
                HasRestrictedOrHazardousItem: restrictedItemLoadIds.Contains(load.LoadId));
        }).ToList();
    }
}
