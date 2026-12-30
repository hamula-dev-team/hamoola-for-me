using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Marketplace.Application.Features.Operations;

/// <summary>
/// Implements AdminWeb Marketplace Operations (<c>/api/v1/admin/operations/loads-marketplace/*</c>):
/// operational/financial <see cref="LoadHold"/> management, multi-hold status sync, and administrative cycle closing.
/// Relies strictly on <see cref="ICurrentActorContext"/> and pluggable <see cref="IAccountDisplayReader"/> for Identity parity.
/// </summary>
internal sealed class AdminMarketplaceOperationsService(
    IMarketplaceDbContext db,
    ITransportLoadOperationsGateway loadGateway,
    ICatalogDisplayReader catalogDisplay,
    IAccountDisplayReader accountDisplay,
    ICurrentActorContext actor,
    TimeProvider timeProvider)
{
    public async Task<Result<IReadOnlyList<AdminLoadOperationRecordDto>>> ListLoadsAsync(
        CancellationToken ct = default)
    {
        if (EnsureOperationsReaderAuthorized() is { } authErr)
        {
            return Result<IReadOnlyList<AdminLoadOperationRecordDto>>.Failure(authErr);
        }

        var sources = await loadGateway.ListOperationalLoadsAsync(ct);
        if (sources.Count == 0)
        {
            return Result<IReadOnlyList<AdminLoadOperationRecordDto>>.Success([]);
        }

        var projected = await ProjectOperationRecordsAsync(sources, ct);
        return Result<IReadOnlyList<AdminLoadOperationRecordDto>>.Success(projected);
    }

    public async Task<Result<(IReadOnlyList<AdminLoadOperationRecordDto> Items, Hamoola.BuildingBlocks.Contracts.PaginationMeta Meta)>> ListLoadsPagedAsync(
        string? status,
        string? search,
        string? currency,
        int? page,
        int? pageSize,
        CancellationToken ct = default,
        string? loadSource = null,
        string? pricingMode = null,
        string? holdCategory = null,
        bool? restrictedOnly = null,
        bool? requiresPermitOnly = null,
        Guid? creationBatchId = null)
    {
        if (EnsureOperationsReaderAuthorized() is { } authErr)
        {
            return Result<(IReadOnlyList<AdminLoadOperationRecordDto>, Hamoola.BuildingBlocks.Contracts.PaginationMeta)>.Failure(authErr);
        }

        IReadOnlyCollection<Guid>? includeLoadIds = null;
        if (!string.IsNullOrWhiteSpace(holdCategory) && !string.Equals(holdCategory.Trim(), "All", StringComparison.OrdinalIgnoreCase))
        {
            var trimmedHold = holdCategory.Trim();
            includeLoadIds = await db.LoadHolds
                .AsNoTracking()
                .Where(h => h.IsActive && (trimmedHold == "Any" || h.HoldCategory == trimmedHold))
                .Select(h => h.LoadId)
                .Distinct()
                .ToListAsync(ct);
        }

        var (sources, meta) = await loadGateway.ListOperationalLoadsFilteredPagedAsync(
            new AdminOperationalLoadsFilter(
                Status: status,
                Search: search,
                Currency: currency,
                LoadSource: loadSource,
                PricingMode: pricingMode,
                RestrictedOnly: restrictedOnly,
                RequiresPermitOnly: requiresPermitOnly,
                IncludeLoadIds: includeLoadIds,
                Page: page,
                PageSize: pageSize,
                CreationBatchId: creationBatchId),
            ct);
        if (sources.Count == 0)
        {
            return Result<(IReadOnlyList<AdminLoadOperationRecordDto>, Hamoola.BuildingBlocks.Contracts.PaginationMeta)>.Success(([], meta));
        }

        var projected = await ProjectOperationRecordsAsync(sources, ct);
        return Result<(IReadOnlyList<AdminLoadOperationRecordDto>, Hamoola.BuildingBlocks.Contracts.PaginationMeta)>.Success((projected, meta));
    }

    public async Task<Result<AdminLoadOperationRecordDto>> GetLoadDetailsAsync(
        Guid loadId,
        CancellationToken ct = default)
    {
        if (EnsureOperationsReaderAuthorized() is { } authErr)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(authErr);
        }

        var source = await loadGateway.GetOperationalLoadByIdAsync(loadId, ct);
        if (source is null)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Marketplace.Operations.LoadNotFound", ErrorKind.NotFound));
        }

        var projected = await ProjectOperationRecordsAsync([source], ct);
        return Result<AdminLoadOperationRecordDto>.Success(projected[0]);
    }

    public async Task<Result<AdminLoadOperationRecordDto>> PlaceHoldAsync(
        Guid loadId,
        PlaceLoadHoldRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var category = request.HoldCategory?.Trim() ?? string.Empty;
        if (EnsureCanManageHoldCategory(category, isAdminApiPlace: true) is { } roleErr)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(roleErr);
        }

        var source = await loadGateway.GetOperationalLoadByIdAsync(loadId, ct);
        if (source is null)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Marketplace.Operations.LoadNotFound", ErrorKind.NotFound));
        }

        if (source.LoadStatus is not ("Published" or "Suspended"))
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Marketplace.Operations.LoadNotHoldable", ErrorKind.Conflict));
        }

        if (source.DraftVersion != request.ConcurrencyVersion)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var trimmedCode = request.ReasonCode?.Trim() ?? string.Empty;
        var duplicateExists = await db.LoadHolds.AsNoTracking().AnyAsync(
            h => h.LoadId == loadId
              && h.HoldCategory == category
              && h.ReasonCode == trimmedCode
              && h.IsActive,
            ct);
        if (duplicateExists)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Marketplace.Holds.DuplicateActiveReason", ErrorKind.Conflict));
        }

        var activeCycle = await db.LoadPublishingCycles
            .FirstOrDefaultAsync(
                c => c.LoadId == loadId && (c.CycleStatus == "Published" || c.CycleStatus == "Suspended"),
                ct);

        var nowUtc = timeProvider.GetUtcNow();
        var sourceSystem = category == "Financial" ? "Finance" : "Administration";
        var holdResult = LoadHold.Place(
            loadId: loadId,
            publishingCycleId: activeCycle?.PublishingCycleId,
            holdCategory: category,
            reasonCode: trimmedCode,
            reasonNotes: request.ReasonNotes,
            sourceSystem: sourceSystem,
            placedByActorUserId: actor.ActorUserId.Value,
            placedByRole: actor.ActorRole ?? string.Empty,
            nowUtc: nowUtc);
        if (!holdResult.IsSuccess)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(holdResult.Error!);
        }

        if (activeCycle is not null && activeCycle.CycleStatus == "Published")
        {
            var suspendRes = activeCycle.Suspend(
                activeCycle.CycleVersion,
                actor.ActorUserId.Value,
                trimmedCode,
                request.ReasonNotes,
                nowUtc);
            if (!suspendRes.IsSuccess)
            {
                return Result<AdminLoadOperationRecordDto>.Failure(suspendRes.Error!);
            }
        }

        db.LoadHolds.Add(holdResult.Value!);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }
        catch (DbUpdateException)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Marketplace.Holds.DuplicateActiveReason", ErrorKind.Conflict));
        }

        var syncRes = await loadGateway.SyncLoadStatusAsync(
            new AdminLoadStatusSyncCommand(
                LoadId: loadId,
                TargetLoadStatus: "Suspended",
                ExpectedDraftVersion: request.ConcurrencyVersion,
                ActorUserId: actor.ActorUserId.Value,
                ActorRole: actor.ActorRole ?? string.Empty,
                ReasonCode: trimmedCode,
                ReasonNotes: request.ReasonNotes,
                AllowSameStatusHistoryEntry: true),
            ct);
        if (!syncRes.IsSuccess)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(syncRes.Error!);
        }

        return await GetLoadDetailsAsync(loadId, ct);
    }

    public async Task<Result<AdminLoadOperationRecordDto>> LiftHoldAsync(
        Guid loadId,
        Guid holdId,
        LiftLoadHoldRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var hold = await db.LoadHolds
            .FirstOrDefaultAsync(h => h.HoldId == holdId && h.LoadId == loadId, ct);
        if (hold is null)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Marketplace.Holds.NotFound", ErrorKind.NotFound));
        }

        if (EnsureCanManageHoldCategory(hold.HoldCategory, isAdminApiPlace: false) is { } roleErr)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(roleErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var liftRes = hold.Lift(
            request.ConcurrencyVersion,
            actor.ActorUserId.Value,
            actor.ActorRole ?? string.Empty,
            request.LiftNotes,
            nowUtc);
        if (!liftRes.IsSuccess)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(liftRes.Error!);
        }

        var otherActiveHoldsRemain = await db.LoadHolds
            .AsNoTracking()
            .AnyAsync(h => h.LoadId == loadId && h.HoldId != holdId && h.IsActive, ct);

        if (!otherActiveHoldsRemain)
        {
            var suspendedCycle = await db.LoadPublishingCycles
                .FirstOrDefaultAsync(c => c.LoadId == loadId && c.CycleStatus == "Suspended", ct);
            if (suspendedCycle is not null)
            {
                var resumeRes = suspendedCycle.Resume(
                    suspendedCycle.CycleVersion,
                    actor.ActorUserId.Value,
                    request.LiftNotes,
                    nowUtc);
                if (!resumeRes.IsSuccess)
                {
                    return Result<AdminLoadOperationRecordDto>.Failure(resumeRes.Error!);
                }
            }
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var targetLoadStatus = otherActiveHoldsRemain ? "Suspended" : "Published";
        var reasonCode = otherActiveHoldsRemain ? "HOLD_LIFTED_STILL_HELD" : "HOLD_LIFTED_RESUMED";

        var syncRes = await loadGateway.SyncLoadStatusAsync(
            new AdminLoadStatusSyncCommand(
                LoadId: loadId,
                TargetLoadStatus: targetLoadStatus,
                ExpectedDraftVersion: null,
                ActorUserId: actor.ActorUserId.Value,
                ActorRole: actor.ActorRole ?? string.Empty,
                ReasonCode: reasonCode,
                ReasonNotes: request.LiftNotes,
                AllowSameStatusHistoryEntry: otherActiveHoldsRemain),
            ct);
        if (!syncRes.IsSuccess)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(syncRes.Error!);
        }

        return await GetLoadDetailsAsync(loadId, ct);
    }

    public async Task<Result<AdminLoadOperationRecordDto>> CloseCycleByAdminAsync(
        Guid loadId,
        Guid publishingCycleId,
        CloseCycleByAdminRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (!actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin))
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var source = await loadGateway.GetOperationalLoadByIdAsync(loadId, ct);
        if (source is null)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Marketplace.Operations.LoadNotFound", ErrorKind.NotFound));
        }

        var cycle = await db.LoadPublishingCycles
            .FirstOrDefaultAsync(c => c.PublishingCycleId == publishingCycleId && c.LoadId == loadId, ct);
        if (cycle is null)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var closeRes = cycle.CloseByAdmin(
            request.ConcurrencyVersion,
            actor.ActorUserId!.Value,
            actor.ActorRole ?? string.Empty,
            request.ReasonCode,
            request.Notes,
            nowUtc);
        if (!closeRes.IsSuccess)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(closeRes.Error!);
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var preservedStatus = source.LoadStatus is "Published" or "Suspended"
            ? source.LoadStatus
            : "Published";
        var syncRes = await loadGateway.SyncLoadStatusAsync(
            new AdminLoadStatusSyncCommand(
                LoadId: loadId,
                TargetLoadStatus: preservedStatus,
                ExpectedDraftVersion: null,
                ActorUserId: actor.ActorUserId.Value,
                ActorRole: actor.ActorRole ?? string.Empty,
                ReasonCode: request.ReasonCode.Trim(),
                ReasonNotes: request.Notes,
                AllowSameStatusHistoryEntry: true),
            ct);
        if (!syncRes.IsSuccess)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(syncRes.Error!);
        }

        return await GetLoadDetailsAsync(loadId, ct);
    }

    public async Task<Result<AdminLoadOperationRecordDto>> DisqualifyBidAsync(
        Guid loadId,
        Guid bidId,
        DisqualifyBidRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (!actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin))
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var bid = await db.Bids
            .FirstOrDefaultAsync(b => b.BidId == bidId && b.LoadId == loadId, ct);
        if (bid is null)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Marketplace.Bids.NotFound", ErrorKind.NotFound));
        }

        var disqRes = bid.DisqualifyByAdmin(
            expectedBidVersion: request.ConcurrencyVersion,
            adminActorUserId: actor.ActorUserId.Value,
            moderationReason: request.Reason,
            nowUtc: timeProvider.GetUtcNow());
        if (!disqRes.IsSuccess)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(disqRes.Error!);
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        return await GetLoadDetailsAsync(loadId, ct);
    }

    public async Task<Result<AdminLoadOperationRecordDto>> QuarantineAttachmentAsync(
        Guid loadId,
        Guid attachmentId,
        QuarantineAttachmentRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (!actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin))
        {
            return Result<AdminLoadOperationRecordDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var res = await loadGateway.QuarantineAttachmentAsync(
            loadId,
            attachmentId,
            actor.ActorUserId.Value,
            actor.ActorRole ?? string.Empty,
            request.Reason,
            ct);
        if (!res.IsSuccess)
        {
            return Result<AdminLoadOperationRecordDto>.Failure(res.Error!);
        }

        return await GetLoadDetailsAsync(loadId, ct);
    }

    public async Task<Result<IReadOnlyList<AdminLoadReversalRequestDto>>> ListReversalRequestsAsync(
        CancellationToken ct = default)
    {
        if (EnsureOperationsReaderAuthorized() is { } authErr)
        {
            return Result<IReadOnlyList<AdminLoadReversalRequestDto>>.Failure(authErr);
        }

        var items = await db.LoadReversalRequests
            .AsNoTracking()
            .OrderByDescending(r => r.UpdatedAtUtc)
            .Take(100)
            .Select(r => new AdminLoadReversalRequestDto(r.ReversalRequestId))
            .ToListAsync(ct);

        return Result<IReadOnlyList<AdminLoadReversalRequestDto>>.Success(items);
    }

    public async Task<Result<IReadOnlyList<AdminLoadDisputeDto>>> ListDisputesAsync(
        CancellationToken ct = default)
    {
        if (EnsureOperationsReaderAuthorized() is { } authErr)
        {
            return Result<IReadOnlyList<AdminLoadDisputeDto>>.Failure(authErr);
        }

        var items = await db.LoadDisputes
            .AsNoTracking()
            .OrderByDescending(d => d.UpdatedAtUtc)
            .Take(100)
            .Select(d => new AdminLoadDisputeDto(d.DisputeId))
            .ToListAsync(ct);

        return Result<IReadOnlyList<AdminLoadDisputeDto>>.Success(items);
    }

    private DomainError? EnsureOperationsReaderAuthorized()
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized);
        }

        if (!actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin, HamoolaActorRoles.FinanceAdmin))
        {
            return new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        return null;
    }

    private DomainError? EnsureCanManageHoldCategory(string holdCategory, bool isAdminApiPlace)
    {
        if (holdCategory == "Operational")
        {
            return actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin)
                ? null
                : new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        if (holdCategory == "Financial")
        {
            return actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.FinanceAdmin)
                ? null
                : new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        if (holdCategory == "Compliance_CR")
        {
            if (isAdminApiPlace)
            {
                return new DomainError("Marketplace.Holds.InvalidCategory", ErrorKind.Validation);
            }

            return actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin)
                ? null
                : new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        return new DomainError("Marketplace.Holds.InvalidCategory", ErrorKind.Validation);
    }

    private async Task<IReadOnlyList<AdminLoadOperationRecordDto>> ProjectOperationRecordsAsync(
        IReadOnlyList<AdminLoadOperationSourceDto> sources,
        CancellationToken ct)
    {
        var loadIds = sources.Select(s => s.LoadId).ToList();

        var holdsByLoad = (await db.LoadHolds
                .AsNoTracking()
                .Where(h => loadIds.Contains(h.LoadId))
                .OrderByDescending(h => h.IsActive)
                .ThenByDescending(h => h.PlacedAtUtc)
                .ToListAsync(ct))
            .GroupBy(h => h.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var cyclesByLoad = (await db.LoadPublishingCycles
                .AsNoTracking()
                .Where(c => loadIds.Contains(c.LoadId))
                .OrderByDescending(c => c.CycleNumber)
                .ToListAsync(ct))
            .GroupBy(c => c.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var bidsByLoad = (await db.Bids
                .AsNoTracking()
                .Where(b => loadIds.Contains(b.LoadId))
                .OrderBy(b => b.OfferedAmount)
                .ThenBy(b => b.CreatedAtUtc)
                .ToListAsync(ct))
            .GroupBy(b => b.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var canViewBidRevisions = actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin);
        var allBidIds = canViewBidRevisions
            ? bidsByLoad.Values.SelectMany(list => list.Select(b => b.BidId)).ToList()
            : [];

        var revisionsByBid = allBidIds.Count == 0
            ? new Dictionary<Guid, List<BidRevisionHistory>>()
            : (await db.BidRevisionHistory
                    .AsNoTracking()
                    .Where(r => allBidIds.Contains(r.BidId))
                    .OrderBy(r => r.RevisionNumber)
                    .ToListAsync(ct))
                .GroupBy(r => r.BidId)
                .ToDictionary(g => g.Key, g => g.ToList());

        var awardsByLoad = (await db.LoadAwards
                .AsNoTracking()
                .Where(a => loadIds.Contains(a.LoadId))
                .OrderByDescending(a => a.AwardedAtUtc)
                .ToListAsync(ct))
            .GroupBy(a => a.LoadId)
            .ToDictionary(g => g.Key, g => g.First());

        var reversalsByLoad = (await db.LoadReversalRequests
                .AsNoTracking()
                .Where(r => loadIds.Contains(r.LoadId))
                .OrderByDescending(r => r.UpdatedAtUtc)
                .ToListAsync(ct))
            .GroupBy(r => r.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var disputesByLoad = (await db.LoadDisputes
                .AsNoTracking()
                .Where(d => loadIds.Contains(d.LoadId))
                .OrderByDescending(d => d.UpdatedAtUtc)
                .ToListAsync(ct))
            .GroupBy(d => d.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var accountIds = sources.Select(s => s.OwnerAccountId)
            .Concat(holdsByLoad.Values.SelectMany(list => list.Select(h => h.PlacedByActorUserId)))
            .Concat(bidsByLoad.Values.SelectMany(list => list.Select(b => b.BidderAccountId)))
            .Concat(awardsByLoad.Values.Select(a => a.WinningProviderAccountId))
            .Distinct()
            .ToList();

        var accounts = await accountDisplay.GetAccountSummariesAsync(accountIds, ct);

        var cargoCategoryIds = sources.Select(s => s.PrimaryCargoCategoryId).Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList();
        var publicCargoFlags = cargoCategoryIds.Count == 0
            ? null
            : await catalogDisplay.GetPublicLabelsAsync(
                new CatalogDisplayLookupRequest([], [], [], cargoCategoryIds, [], [], [], []), ct);

        var stopRegions = sources.SelectMany(s => s.Stops ?? []).Select(st => st.RegionId);
        var stopCities = sources.SelectMany(s => s.Stops ?? []).Select(st => st.CityId);
        var stopHubs = sources.SelectMany(s => s.Stops ?? []).Select(st => st.LogisticsHubId);
        var stopDistricts = sources.SelectMany(s => s.Stops ?? []).Select(st => st.DistrictId).Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList();
        var handlingIds = sources.SelectMany(s => s.HandlingRequirements ?? []).Select(hr => hr.RequirementId).Distinct().ToList();
        var itemTypeIds = sources.SelectMany(s => s.Items ?? []).Select(i => i.CargoItemTypeId).Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList();
        var pkgUnitIds = sources.SelectMany(s => s.Items ?? []).Select(i => i.PackagingUnitId).Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList();

        var labels = await catalogDisplay.GetDisplayLabelsAsync(
            new CatalogDisplayLookupRequest(
                RegionIds: sources.SelectMany(s => new[] { s.OriginRegionId, s.DestinationRegionId }).Concat(stopRegions).Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList(),
                CityIds: sources.SelectMany(s => new[] { s.OriginCityId, s.DestinationCityId }).Concat(stopCities).Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList(),
                LogisticsHubIds: sources.SelectMany(s => new[] { s.OriginLogisticsHubId, s.DestinationLogisticsHubId }).Concat(stopHubs).Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList(),
                CargoCategoryIds: cargoCategoryIds,
                TruckTypeIds: sources.Select(s => s.TruckTypeId).Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList(),
                BodyTypeIds: sources.Select(s => s.BodyTypeId).Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList(),
                TrailerTypeIds: sources.Select(s => s.TrailerTypeId).Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList(),
                DocumentTypeIds: sources.SelectMany(s => s.Attachments).Select(a => a.DocumentTypeId).Where(x => x.HasValue).Select(x => x!.Value).Distinct().ToList(),
                HandlingRequirementIds: handlingIds,
                CargoItemTypeIds: itemTypeIds,
                PackagingUnitIds: pkgUnitIds,
                DistrictIds: stopDistricts),
            ct);

        return sources.Select(src =>
        {
            var holds = holdsByLoad.TryGetValue(src.LoadId, out var hList) ? hList : [];
            var cycles = cyclesByLoad.TryGetValue(src.LoadId, out var cList) ? cList : [];
            var loadBids = bidsByLoad.TryGetValue(src.LoadId, out var bList) ? bList : [];
            var activeCycle = cycles.FirstOrDefault(c => c.CycleStatus is "Published" or "Suspended")
                ?? cycles.FirstOrDefault();

            var ownerSummary = accounts.TryGetValue(src.OwnerAccountId, out var ownerInfo) ? ownerInfo : null;

            var originLabel = ResolveStopLabel(
                src.OriginLogisticsHubId, src.OriginCustomCityName, src.OriginCityId, src.OriginRegionId, labels);
            var destLabel = ResolveStopLabel(
                src.DestinationLogisticsHubId, src.DestinationCustomCityName, src.DestinationCityId, src.DestinationRegionId, labels);

            var cargoName = src.CustomCargoCategoryName
                ?? (src.PrimaryCargoCategoryId.HasValue && labels.CargoCategoriesAr.TryGetValue(src.PrimaryCargoCategoryId.Value, out var catName) ? catName : "—");

            var truckParts = new List<string>();
            if (src.TruckTypeId.HasValue && labels.TruckTypesAr.TryGetValue(src.TruckTypeId.Value, out var truckName))
                truckParts.Add(truckName);
            if (src.BodyTypeId.HasValue && labels.BodyTypesAr.TryGetValue(src.BodyTypeId.Value, out var bodyName))
                truckParts.Add(bodyName);
            if (src.TrailerTypeId.HasValue && labels.TrailerTypesAr.TryGetValue(src.TrailerTypeId.Value, out var trailerName))
                truckParts.Add(trailerName);
            if (!string.IsNullOrWhiteSpace(src.CustomTruckSpecification))
                truckParts.Add(src.CustomTruckSpecification);

            return new AdminLoadOperationRecordDto(
                LoadId: src.LoadId,
                PublicLoadNumber: src.PublicLoadNumber,
                LoadSource: src.LoadSource,
                OwnerAccountId: src.OwnerAccountId,
                OwnerDisplayName: ownerSummary?.DisplayName ?? $"حساب #{src.OwnerAccountId.ToString("N")[^6..].ToUpperInvariant()}",
                OwnerRoleLabel: ownerSummary?.RoleLabel,
                LoadStatus: src.LoadStatus,
                DraftVersion: src.DraftVersion,
                OriginLabel: originLabel,
                DestinationLabel: destLabel,
                StopCount: src.StopCount,
                CargoCategoryName: cargoName,
                EstimatedTotalWeightKg: src.EstimatedTotalWeightKg,
                TruckSpecificationLabel: truckParts.Count > 0 ? string.Join(" • ", truckParts) : null,
                IsNegotiable: src.IsNegotiable,
                FreightPriceAmount: src.FreightPriceAmount,
                CurrencyCode: src.LoadCurrency,
                PickupWindowStartUtc: src.PickupWindowStartUtc,
                HasActiveOperationalHold: holds.Any(h => h.IsActive && h.HoldCategory == "Operational"),
                HasActiveFinancialHold: holds.Any(h => h.IsActive && h.HoldCategory == "Financial"),
                HasActiveComplianceHold: holds.Any(h => h.IsActive && h.HoldCategory == "Compliance_CR"),
                IsCrValid: ownerSummary?.IsCrValid,
                HasCustomCatalogValues: src.HasCustomCatalogValues,
                CustomCatalogSummary: src.CustomCatalogSummary,
                ActiveCycle: activeCycle is null ? null : MapCycleDto(activeCycle),
                Holds: holds.Select(h => new AdminLoadHoldDto(
                    h.HoldId,
                    h.LoadId,
                    h.PublishingCycleId,
                    h.HoldCategory,
                    h.ReasonCode,
                    h.ReasonNotes,
                    h.SourceSystem,
                    h.IsActive,
                    h.PlacedByActorUserId,
                    accounts.TryGetValue(h.PlacedByActorUserId, out var actorInfo) ? actorInfo.DisplayName : null,
                    h.PlacedByRole,
                    h.PlacedAtUtc,
                    h.LiftedByActorUserId,
                    h.LiftedAtUtc,
                    h.LiftNotes,
                    h.ConcurrencyVersion)).ToList(),
                Cycles: cycles.Select(MapCycleDto).ToList(),
                Bids: loadBids.Select(b =>
                {
                    var bidderName = accounts.TryGetValue(b.BidderAccountId, out var bidderInfo)
                        ? bidderInfo.DisplayName
                        : $"ناقل #{b.BidderAccountId.ToString("N")[..8].ToUpperInvariant()}";

                    IReadOnlyList<AdminBidRevisionSummaryDto>? revs = canViewBidRevisions
                        ? (revisionsByBid.TryGetValue(b.BidId, out var rList)
                            ? rList.Select(r => new AdminBidRevisionSummaryDto(
                                r.RevisionId,
                                r.RevisionNumber,
                                r.PreviousAmount,
                                r.NewAmount,
                                r.ChangeReason,
                                r.RevisedAtUtc)).ToList()
                            : [])
                        : null;

                    return new AdminLoadBidSummaryDto(
                        b.BidId,
                        b.PublishingCycleId,
                        b.BidderAccountId,
                        bidderName,
                        b.BidderType,
                        b.SubmittedInPhase,
                        b.BidStatus,
                        b.BidVersion,
                        b.OfferedAmount,
                        b.LoadCurrency,
                        b.ProposedVehicleSummary,
                        b.IsEdited,
                        b.ModerationReason,
                        b.CreatedAtUtc,
                        revs);
                }).ToList(),
                Attachments: src.Attachments.Select(a => new AdminLoadAttachmentModerationDto(
                    a.AttachmentId,
                    a.AttachmentCategory,
                    a.CustomDocumentTypeName
                        ?? (a.DocumentTypeId.HasValue && labels.DocumentTypesAr.TryGetValue(a.DocumentTypeId.Value, out var docName) ? docName : null),
                    a.OriginalFileName,
                    a.FileSizeBytes,
                    a.UploadStatus,
                    a.ScanStatus,
                    a.QuarantinedReason,
                    a.ModeratedAtUtc,
                    a.CreatedAtUtc,
                    a.LegalHoldActive,
                    a.LegalHoldReason)).ToList(),
                StatusHistory: src.StatusHistory.Select(sh => new AdminLoadStatusHistoryItemDto(
                    sh.HistoryId,
                    sh.FromStatus,
                    sh.ToStatus,
                    sh.ActorRole,
                    sh.ReasonCode,
                    sh.ReasonNotes,
                    sh.OccurredAtUtc)).ToList(),
                CreatedAtUtc: src.CreatedAtUtc,
                UpdatedAtUtc: src.UpdatedAtUtc,
                IsRestrictedOrHazardous: (src.PrimaryCargoCategoryId.HasValue
                    && (publicCargoFlags?.RestrictedOrHazardousCargoCategoryIds?.Contains(src.PrimaryCargoCategoryId.Value) ?? false))
                    || src.HasRestrictedOrHazardousItem,
                RequiresSpecialPermit: src.RequiresSpecialPermit,
                CargoPhotoCount: src.CargoPhotoCount,
                RequiresDisclosure: src.RequiresSpecialPermit
                    || src.HasRestrictedOrHazardousItem
                    || (src.PrimaryCargoCategoryId.HasValue
                        && (publicCargoFlags?.RestrictedOrHazardousCargoCategoryIds?.Contains(src.PrimaryCargoCategoryId.Value) ?? false)),
                ShipperReferenceNumber: src.ShipperReferenceNumber,
                DeliveryDeadlineUtc: src.DeliveryDeadlineUtc,
                EstimatedTotalVolumeCbm: src.EstimatedTotalVolumeCbm,
                EstimatedDistanceKm: src.EstimatedDistanceKm,
                TempControlMode: src.TempControlMode,
                RequiredTempMinC: src.RequiredTempMinC,
                RequiredTempMaxC: src.RequiredTempMaxC,
                HandlingInstructions: src.HandlingInstructions,
                Stops: src.Stops?.Select(st => new AdminLoadStopDto(
                    st.LoadLocationId,
                    st.LocationType,
                    st.SequenceOrder,
                    ResolveStopLabel(st.LogisticsHubId, st.CustomCityName, st.CityId, st.RegionId, labels),
                    !string.IsNullOrWhiteSpace(st.CustomDistrictName)
                        ? st.CustomDistrictName
                        : (st.DistrictId.HasValue && (labels.DistrictsAr?.TryGetValue(st.DistrictId.Value, out var dName) ?? false) ? dName : null),
                    st.FacilityName,
                    st.AddressLine,
                    st.Latitude,
                    st.Longitude,
                    st.CoordinatePrecision,
                    st.WindowStartUtc,
                    st.WindowEndUtc)).ToList(),
                Items: src.Items?.Select(it => new AdminLoadItemDto(
                    it.LoadItemId,
                    it.ItemOrder,
                    it.CargoItemTypeId.HasValue && (labels.CargoItemTypesAr?.TryGetValue(it.CargoItemTypeId.Value, out var citName) ?? false) ? citName : null,
                    it.ItemDescription,
                    it.Quantity,
                    !string.IsNullOrWhiteSpace(it.CustomPackagingUnitName)
                        ? it.CustomPackagingUnitName
                        : (it.PackagingUnitId.HasValue && (labels.PackagingUnitsAr?.TryGetValue(it.PackagingUnitId.Value, out var puName) ?? false) ? puName : null),
                    it.UnitWeightKg,
                    it.TotalItemWeightKg,
                    it.LengthCm,
                    it.WidthCm,
                    it.HeightCm,
                    it.UnitVolumeCbm,
                    it.IsStackable,
                    it.IsRestrictedOrHazardous)).ToList(),
                HandlingRequirements: src.HandlingRequirements?.Select(hr => new AdminLoadHandlingDto(
                    hr.RequirementId,
                    labels.HandlingRequirementsAr?.TryGetValue(hr.RequirementId, out var hrName) ?? false ? hrName : "—",
                    hr.IsMandatory,
                    hr.CustomDescription)).ToList(),
                ActiveAward: awardsByLoad.TryGetValue(src.LoadId, out var award)
                    ? new AdminLoadAwardSummaryDto(
                        award.AwardId,
                        award.AwardSource,
                        award.AwardStatus,
                        award.WinningProviderAccountId,
                        accounts.TryGetValue(award.WinningProviderAccountId, out var wpInfo)
                            ? wpInfo.DisplayName
                            : $"ناقل #{award.WinningProviderAccountId.ToString("N")[..8].ToUpperInvariant()}",
                        award.WinningProviderType,
                        award.AgreedFreightAmount,
                        award.OwnerFeeAmount,
                        award.TotalOwnerEscrowAmount,
                        award.EstimatedProviderCommissionAmount,
                        award.EstimatedNetPayoutAmount,
                        award.LoadCurrency,
                        award.EscrowOperationId,
                        award.AwardedAtUtc,
                        award.CompletedAtUtc)
                    : null,
                LinkedReversals: reversalsByLoad.TryGetValue(src.LoadId, out var revList)
                    ? revList.Select(r => new AdminLoadLinkedCaseSummaryDto(
                        r.ReversalRequestId,
                        null,
                        r.RequestStatus,
                        r.ReasonCode,
                        r.UpdatedAtUtc)).ToList()
                    : [],
                LinkedDisputes: disputesByLoad.TryGetValue(src.LoadId, out var dispList)
                    ? dispList.Select(d => new AdminLoadLinkedCaseSummaryDto(
                        d.DisputeId,
                        d.DisputeCode,
                        d.DisputeStatus,
                        d.DisputeCategory,
                        d.UpdatedAtUtc)).ToList()
                    : [],
                CreationBatchId: src.CreationBatchId,
                BatchSequenceNumber: src.BatchSequenceNumber,
                HasActivePreHold: activeCycle?.PreHoldOperationId.HasValue == true);
        }).ToList();
    }

    private static string ResolveStopLabel(
        Guid? hubId,
        string? customCityName,
        Guid? cityId,
        Guid? regionId,
        CatalogDisplayLabelsDto labels)
    {
        if (hubId.HasValue && labels.LogisticsHubsAr.TryGetValue(hubId.Value, out var hubName))
            return hubName;
        if (!string.IsNullOrWhiteSpace(customCityName))
            return customCityName;
        if (cityId.HasValue && labels.CitiesAr.TryGetValue(cityId.Value, out var cityName))
            return cityName;
        if (regionId.HasValue && labels.RegionsAr.TryGetValue(regionId.Value, out var regionName))
            return regionName;
        return "—";
    }

    private static AdminLoadPublishingCycleSummaryDto MapCycleDto(LoadPublishingCycle c) => new(
        c.PublishingCycleId,
        c.CycleNumber,
        c.CycleVersion,
        c.CycleStatus,
        c.PricingMode,
        c.Audience,
        c.DistributionScope,
        c.CurrentDistributionPhase,
        c.OriginalBiddingDeadlineUtc,
        c.BiddingDeadlineUtc,
        c.BiddingExtensionCount,
        c.PublishedAtUtc,
        c.ClosedAtUtc,
        c.CloseReasonCode);
}
