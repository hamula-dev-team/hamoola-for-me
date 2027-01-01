using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;

/// <summary>Creates, lists, updates, soft-deletes, and queries shipper/partner load drafts and locations.</summary>
internal sealed class LoadDraftsService(
    ITransportRequestsDbContext db,
    ICurrentActorContext actor,
    IGeographyReferenceReader geoReader,
    IGovernancePolicyReader governanceReader,
    LoadLocationResolver locationResolver,
    LoadItemsProcessor itemsProcessor,
    ILoadAttachmentStorage attachmentStorage,
    TimeProvider timeProvider)
{
    public async Task<Result<PagedLoadsDto>> ListAsync(
        string? status,
        string? search,
        string? sortBy,
        int? page,
        int? pageSize,
        CancellationToken ct,
        Guid? batchId = null,
        string? loadSource = null)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<PagedLoadsDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var (normalizedPage, normalizedSize) = PaginationMeta.Normalize(page, pageSize);
        var query = db.Loads.AsNoTracking().Where(x => !x.IsDeleted);

        var requestedSource = string.IsNullOrWhiteSpace(loadSource) ? null : loadSource.Trim();
        if (requestedSource is not null
            && !string.Equals(requestedSource, "ShipperLoad", StringComparison.Ordinal)
            && !string.Equals(requestedSource, "Outbound", StringComparison.Ordinal))
        {
            return Result<PagedLoadsDto>.Failure(
                new DomainError("TransportRequests.Loads.InvalidSource", ErrorKind.Validation));
        }

        // Enforce strict Owner-Only and source-role isolation for shippers & transport partners (PH01-F02 / DB-PH01-048)
        var isAdmin = actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin);
        if (!isAdmin)
        {
            var isPartner = actor.IsInAnyRole(HamoolaActorRoles.PartnerDispatcher);
            var isShipper = actor.IsInAnyRole(HamoolaActorRoles.ShipperOwner);

            var effectiveSource = requestedSource
                ?? (isPartner && !isShipper ? "Outbound" : "ShipperLoad");

            if (effectiveSource == "Outbound" && !isPartner)
            {
                return Result<PagedLoadsDto>.Failure(
                    new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
            }

            if (effectiveSource == "ShipperLoad" && !isShipper)
            {
                return Result<PagedLoadsDto>.Failure(
                    new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
            }

            var ownerAccountId = actor.AccountId ?? actor.ActorUserId.Value;
            query = query.Where(x => x.OwnerAccountId == ownerAccountId && x.LoadSource == effectiveSource);
        }
        else if (requestedSource is not null)
        {
            query = query.Where(x => x.LoadSource == requestedSource);
        }

        var trimmedStatus = status?.Trim();
        if (!string.IsNullOrWhiteSpace(trimmedStatus)
            && !string.Equals(trimmedStatus, "All", StringComparison.OrdinalIgnoreCase))
        {
            var statuses = trimmedStatus.Split(
                ',',
                StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            if (statuses.Length == 1)
            {
                var singleStatus = statuses[0];
                query = query.Where(x => x.LoadStatus == singleStatus);
            }
            else if (statuses.Length > 1)
            {
                query = query.Where(x => statuses.Contains(x.LoadStatus));
            }
        }

        if (batchId.HasValue)
        {
            query = query.Where(x => x.CreationBatchId == batchId.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            var catalogMatches = await geoReader.FindCatalogIdsBySearchTermAsync(term, ct);
            var matchedRegions = catalogMatches.RegionIds;
            var matchedCities = catalogMatches.CityIds;
            var matchedHubs = catalogMatches.LogisticsHubIds;
            var matchedCategories = catalogMatches.CargoCategoryIds;
            var matchedItemTypes = catalogMatches.CargoItemTypeIds;

            query = query.Where(x =>
                x.PublicLoadNumber.Contains(term)
                || (x.ShipperReferenceNumber != null && x.ShipperReferenceNumber.Contains(term))
                || (x.LoadSource == "Outbound" && x.ExternalClientName != null && x.ExternalClientName.Contains(term))
                || (x.LoadSource == "Outbound" && x.ExternalClientReference != null && x.ExternalClientReference.Contains(term))
                || (x.CustomCargoCategoryName != null && x.CustomCargoCategoryName.Contains(term))
                || (x.PrimaryCargoCategoryId.HasValue && matchedCategories.Contains(x.PrimaryCargoCategoryId.Value))
                || db.LoadItems.Any(i =>
                    i.LoadId == x.LoadId
                    && ((i.ItemDescription != null && i.ItemDescription.Contains(term))
                        || (i.CargoItemTypeId.HasValue && matchedItemTypes.Contains(i.CargoItemTypeId.Value))))
                || db.LoadLocations.Any(l =>
                    l.LoadId == x.LoadId
                    && ((l.CustomCityName != null && l.CustomCityName.Contains(term))
                        || (l.FacilityName != null && l.FacilityName.Contains(term))
                        || (l.AddressLine != null && l.AddressLine.Contains(term))
                        || (l.RegionId.HasValue && matchedRegions.Contains(l.RegionId.Value))
                        || (l.CityId.HasValue && matchedCities.Contains(l.CityId.Value))
                        || (l.LogisticsHubId.HasValue && matchedHubs.Contains(l.LogisticsHubId.Value)))));
        }

        query = (sortBy?.Trim().ToLowerInvariant()) switch
        {
            "updatedasc" => query.OrderBy(x => x.UpdatedAtUtc),
            "createddesc" => query.OrderByDescending(x => x.CreatedAtUtc),
            _ => query.OrderByDescending(x => x.UpdatedAtUtc),
        };

        var totalCount = await query.CountAsync(ct);
        var pageLoads = await query
            .Skip((normalizedPage - 1) * normalizedSize)
            .Take(normalizedSize)
            .ToListAsync(ct);

        var loadIds = pageLoads.Select(x => x.LoadId).ToList();
        var stopsByLoad = (await db.LoadLocations
                .AsNoTracking()
                .Where(l => loadIds.Contains(l.LoadId))
                .OrderBy(l => l.SequenceOrder)
                .ToListAsync(ct))
            .GroupBy(l => l.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var itemsByLoad = (await db.LoadItems
                .AsNoTracking()
                .Where(i => loadIds.Contains(i.LoadId))
                .OrderBy(i => i.ItemOrder)
                .ToListAsync(ct))
            .GroupBy(i => i.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var attachmentsByLoad = (await db.LoadAttachments
                .AsNoTracking()
                .Where(a => loadIds.Contains(a.LoadId) && !a.IsDeleted && a.UploadStatus == "Uploaded")
                .ToListAsync(ct))
            .GroupBy(a => a.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var photoRequiredByCategory = await BuildPhotoRequiredMapAsync(
            pageLoads.Select(l => l.PrimaryCargoCategoryId),
            ct);

        var handlingByLoad = (await db.LoadHandlingRequirements
                .AsNoTracking()
                .Where(h => loadIds.Contains(h.LoadId))
                .ToListAsync(ct))
            .GroupBy(h => h.LoadId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var allHandlingReqIds = handlingByLoad.Values
            .SelectMany(list => list)
            .Select(h => h.RequirementId)
            .Distinct()
            .ToArray();
        var handlingCustomReqIds = allHandlingReqIds.Length == 0
            ? new HashSet<Guid>()
            : (await geoReader.GetActiveHandlingRequirementsAsync(allHandlingReqIds, ct))
                .Where(r => r.RequiresCustomDescription)
                .Select(r => r.RequirementId)
                .ToHashSet();

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();

        var items = pageLoads.Select(load =>
        {
            var stops = stopsByLoad.TryGetValue(load.LoadId, out var list) ? list : [];
            var loadItems = itemsByLoad.TryGetValue(load.LoadId, out var itemList) ? itemList : [];
            var loadAttachments = attachmentsByLoad.TryGetValue(load.LoadId, out var attList) ? attList : [];
            var loadHandling = handlingByLoad.TryGetValue(load.LoadId, out var hList) ? hList : [];
            var hasActiveCategory = load.PrimaryCargoCategoryId.HasValue
                && photoRequiredByCategory.ContainsKey(load.PrimaryCargoCategoryId.Value);
            var isPhotoRequired = load.PrimaryCargoCategoryId.HasValue
                && photoRequiredByCategory.TryGetValue(load.PrimaryCargoCategoryId.Value, out var req)
                && req;
            var missingHandlingCustomDesc = loadHandling.Any(h =>
                handlingCustomReqIds.Contains(h.RequirementId)
                && string.IsNullOrWhiteSpace(h.CustomDescription));
            var roleCode = GovernancePolicyEnforcement.ResolveActorRoleCode(actor, load.LoadSource);
            var stopGovErr = stops.Count >= 2
                ? GovernancePolicyEnforcement.ValidateStopsGovernance(gov.SystemSettings, roleCode, stops.Count)
                : null;
            var readiness = EvaluatePublishReadiness(
                load,
                stops,
                loadItems,
                loadAttachments,
                isPhotoRequired,
                nowUtc: nowUtc,
                minPickupLeadMinutes: gov.SystemSettings.MinPickupLeadMinutes,
                maxPickupAdvanceDays: gov.SystemSettings.MaxPickupAdvanceDays,
                hasActiveCategory: load.PrimaryCargoCategoryId is null || hasActiveCategory,
                missingHandlingCustomDescription: missingHandlingCustomDesc,
                stopsCountOutOfRange: stopGovErr is not null);
            var origin = stops.FirstOrDefault(s => s.LocationType == "Pickup");
            var dest = stops.LastOrDefault(s => s.LocationType == "Dropoff");

            return new LoadListItemDto(
                load.LoadId,
                load.PublicLoadNumber ?? string.Empty,
                load.OwnerAccountId,
                load.LoadSource,
                load.BookingModel,
                load.LoadStatus,
                load.DraftVersion,
                load.ShipperReferenceNumber,
                load.PrimaryCargoCategoryId,
                load.CustomCargoCategoryName,
                load.EstimatedTotalWeightKg,
                load.PickupWindowStartUtc,
                load.PickupWindowEndUtc,
                load.IsNegotiable,
                load.FreightPriceAmount,
                load.LoadCurrency,
                load.EstimatedDistanceKm,
                stops.Count,
                origin?.RegionId,
                origin?.CityId,
                origin?.LogisticsHubId,
                origin?.CustomCityName,
                dest?.RegionId,
                dest?.CityId,
                dest?.LogisticsHubId,
                dest?.CustomCityName,
                readiness.IsReady,
                load.CreatedAtUtc,
                load.UpdatedAtUtc,
                load.RowVersion.ToString(),
                loadItems.Count,
                readiness.Issues,
                load.CreationBatchId,
                load.BatchSequenceNumber,
                load.LoadSource == "Outbound" ? load.ExternalClientName : null,
                load.LoadSource == "Outbound" ? load.ExternalClientReference : null,
                load.DraftAudience);
        }).ToList();

        var hasNextPage = (normalizedPage * normalizedSize) < totalCount;
        return Result<PagedLoadsDto>.Success(new PagedLoadsDto(
            items,
            new PaginationMeta(normalizedPage, normalizedSize, totalCount, hasNextPage)));
    }

    public async Task<Result<LoadDetailDto>> CreateDraftAsync(
        UpsertLoadDraftRequest request,
        CancellationToken ct)
    {
        if (EnsureCreatorAuthorized(request.LoadSource) is { } authErr)
        {
            return Result<LoadDetailDto>.Failure(authErr);
        }

        if (ValidateDraftConstraints(request, request.LoadSource) is { } constraintErr)
        {
            return Result<LoadDetailDto>.Failure(constraintErr);
        }

        if (await ValidateCatalogReferencesAsync(request, ct) is { } catalogErr)
        {
            return Result<LoadDetailDto>.Failure(catalogErr);
        }

        var ownerAccountId = actor.AccountId ?? actor.ActorUserId!.Value;
        var source = request.LoadSource.Trim();
        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var roleCode = GovernancePolicyEnforcement.ResolveActorRoleCode(actor, source);

        if (request.Locations is { Count: > 0 }
            && GovernancePolicyEnforcement.ValidateStopsGovernance(gov.SystemSettings, roleCode, request.Locations.Count) is { } stopGovErr)
        {
            return Result<LoadDetailDto>.Failure(stopGovErr);
        }

        var lockKey = $"transport-requests:draft-cap:{ownerAccountId:N}";
        return await db.ExecuteWithAdvisoryLockAsync(
            lockKey,
            async lockedCt =>
            {
                if (!string.IsNullOrWhiteSpace(request.IdempotencyKey))
                {
                    var existing = await db.Loads
                        .AsNoTracking()
                        .FirstOrDefaultAsync(
                            x => x.OwnerAccountId == ownerAccountId
                              && x.IdempotencyKey == request.IdempotencyKey.Trim()
                              && !x.IsDeleted,
                            lockedCt);
                    if (existing is not null)
                    {
                        return await GetByIdAsync(existing.LoadId, draftOnly: false, lockedCt);
                    }
                }

                var activeDraftCount = await db.Loads
                    .AsNoTracking()
                    .CountAsync(x => x.OwnerAccountId == ownerAccountId && !x.IsDeleted && x.LoadStatus == "Draft", lockedCt);
                if (activeDraftCount >= gov.SystemSettings.MaxActiveDraftsPerOwner)
                {
                    return Result<LoadDetailDto>.Failure(
                        new DomainError("TransportRequests.Loads.MaxDraftsReached", ErrorKind.Unprocessable));
                }

                var nowUtc = timeProvider.GetUtcNow();
                var load = Load.CreateDraft(
                    ownerAccountId,
                    source,
                    request.BookingModel,
                    request.IdempotencyKey,
                    nowUtc);

                List<LoadLocation> resolvedLocations = [];
                if (request.Locations is { Count: > 0 })
                {
                    var locResult = await locationResolver.ResolveStopsAsync(load.LoadId, request.Locations, lockedCt, isPublish: false);
                    if (!locResult.IsSuccess)
                    {
                        return Result<LoadDetailDto>.Failure(locResult.Error!);
                    }
                    resolvedLocations = locResult.Value!.Select(b => b.Entity).ToList();
                }

                List<LoadItem> resolvedItems = [];
                if (request.Items is { Count: > 0 })
                {
                    var itemsResult = await itemsProcessor.BuildValidatedItemsAsync(
                        load.LoadId,
                        request.Items,
                        resolvedLocations,
                        gov.SystemSettings.MaxItemsPerLoad,
                        lockedCt,
                        request.PrimaryCargoCategoryId,
                        IsCommercialShipperEligible(load.LoadSource));
                    if (!itemsResult.IsSuccess)
                    {
                        return Result<LoadDetailDto>.Failure(itemsResult.Error!);
                    }
                    resolvedItems = itemsResult.Value!;
                }

                var distanceKm = LoadLocationResolver.ComputeApproximateDistanceKm(resolvedLocations);
                load.UpdateDraftDetails(
                    request.ShipperReferenceNumber,
                    request.ExternalClientName,
                    request.ExternalClientReference,
                    request.PrimaryCargoCategoryId,
                    request.CustomCargoCategoryName,
                    request.WeightInputMode,
                    request.EnteredWeightValue,
                    request.PreferredWeightUnitId,
                    request.EstimatedTotalWeightKg,
                    request.EstimatedTotalVolumeCbm,
                    request.PickupWindowStartUtc,
                    request.PickupWindowEndUtc,
                    request.DeliveryDeadlineUtc,
                    distanceKm,
                    request.TruckTypeSelectionMode,
                    request.SelectedPresetId,
                    request.TruckTypeId,
                    request.CustomTruckSpecification,
                    request.BodyTypeId,
                    request.TrailerTypeId,
                    request.RequiredTempMinC,
                    request.RequiredTempMaxC,
                    request.TempControlMode,
                    request.RequiresSpecialPermit,
                    request.HandlingInstructions,
                    request.DeclaredCargoValue,
                    request.DeclaredCargoCurrencyCode,
                    request.IsNegotiable,
                    request.FreightPriceAmount,
                    request.LoadCurrency,
                    nowUtc,
                    isInitialCreate: true,
                    draftAudience: request.DraftAudience);

                var (itemWeightKg, itemVolumeCbm) = LoadItemsProcessor.ComputeAggregates(resolvedItems);
                load.ApplyItemAggregates(itemWeightKg, itemVolumeCbm);

                var handlingResult = await BuildValidatedHandlingRequirementsAsync(
                    load.LoadId,
                    request.HandlingRequirements,
                    load.BodyTypeId,
                    load.TrailerTypeId,
                    geoReader,
                    isPublish: false,
                    nowUtc,
                    lockedCt);
                if (!handlingResult.IsSuccess)
                {
                    return Result<LoadDetailDto>.Failure(handlingResult.Error!);
                }
                var resolvedHandling = handlingResult.Value!.Entities;

                db.Loads.Add(load);
                db.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
                    load.LoadId,
                    fromStatus: null,
                    toStatus: load.LoadStatus,
                    changedByAccountId: ownerAccountId,
                    changedByActorUserId: actor.ActorUserId,
                    actorRole: actor.ActorRole ?? string.Empty,
                    reasonCode: "DRAFT_CREATED",
                    reasonNotes: null,
                    occurredAtUtc: nowUtc));
                if (resolvedLocations.Count > 0)
                {
                    db.LoadLocations.AddRange(resolvedLocations);
                }
                if (resolvedItems.Count > 0)
                {
                    db.LoadItems.AddRange(resolvedItems);
                }
                if (resolvedHandling.Count > 0)
                {
                    db.LoadHandlingRequirements.AddRange(resolvedHandling);
                }

                await db.SaveChangesAsync(lockedCt);

                var isPhotoRequired = await IsCategoryPhotoRequiredAsync(load.PrimaryCargoCategoryId, lockedCt);
                return Result<LoadDetailDto>.Success(ToDto(load, resolvedLocations, resolvedItems, [], isPhotoRequired, resolvedHandling));
            },
            res => res.IsSuccess,
            ct);
    }

    /// <summary>
    /// Creates an independent Draft copy of an owner's load (locations, items, handling requirements,
    /// and physical copies of active attachments) with orphan file cleanup on failure.
    /// </summary>
    public async Task<Result<LoadDetailDto>> DuplicateDraftAsync(
        Guid sourceLoadId,
        CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var source = await db.Loads
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.LoadId == sourceLoadId && !x.IsDeleted, ct);
        if (source is null)
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var isAdmin = actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin);
        var ownerAccountId = actor.AccountId ?? actor.ActorUserId.Value;
        if (!isAdmin && source.OwnerAccountId != ownerAccountId)
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (!isAdmin && EnsureOwnerAuthorized(source) is { } roleSourceErr)
        {
            return Result<LoadDetailDto>.Failure(roleSourceErr);
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var dupLockKey = $"transport-requests:draft-cap:{source.OwnerAccountId:N}";
        return await db.ExecuteWithAdvisoryLockAsync(
            dupLockKey,
            async lockedCt =>
            {
                var activeDraftCount = await db.Loads
                    .AsNoTracking()
                    .CountAsync(x => x.OwnerAccountId == source.OwnerAccountId && !x.IsDeleted && x.LoadStatus == "Draft", lockedCt);
                if (activeDraftCount >= gov.SystemSettings.MaxActiveDraftsPerOwner)
                {
                    return Result<LoadDetailDto>.Failure(
                        new DomainError("TransportRequests.Loads.MaxDraftsReached", ErrorKind.Unprocessable));
                }

                var sourceLocations = await db.LoadLocations
                    .AsNoTracking()
                    .Where(l => l.LoadId == sourceLoadId)
                    .OrderBy(l => l.SequenceOrder)
                    .ToListAsync(lockedCt);
                var sourceItems = await db.LoadItems
                    .AsNoTracking()
                    .Where(i => i.LoadId == sourceLoadId)
                    .OrderBy(i => i.ItemOrder)
                    .ToListAsync(lockedCt);
                var sourceHandling = await db.LoadHandlingRequirements
                    .AsNoTracking()
                    .Where(h => h.LoadId == sourceLoadId)
                    .ToListAsync(lockedCt);
                var sourceAttachments = await db.LoadAttachments
                    .AsNoTracking()
                    .Where(a => a.LoadId == sourceLoadId && !a.IsDeleted && a.UploadStatus == "Uploaded" && a.ScanStatus == "Clean")
                    .OrderBy(a => a.AttachmentCategory)
                    .ThenBy(a => a.DisplayOrder)
                    .ToListAsync(lockedCt);

                var nowUtc = timeProvider.GetUtcNow();
                var clonedLoad = Load.CreateDraft(
                    source.OwnerAccountId,
                    source.LoadSource,
                    source.BookingModel,
                    idempotencyKey: null,
                    nowUtc);

                clonedLoad.UpdateDraftDetails(
                    source.ShipperReferenceNumber,
                    source.ExternalClientName,
                    source.ExternalClientReference,
                    source.PrimaryCargoCategoryId,
                    source.CustomCargoCategoryName,
                    source.WeightInputMode,
                    source.EnteredWeightValue,
                    source.PreferredWeightUnitId,
                    source.EstimatedTotalWeightKg,
                    source.EstimatedTotalVolumeCbm,
                    source.PickupWindowStartUtc,
                    source.PickupWindowEndUtc,
                    source.DeliveryDeadlineUtc,
                    source.EstimatedDistanceKm,
                    source.TruckTypeSelectionMode,
                    source.SelectedPresetId,
                    source.TruckTypeId,
                    source.CustomTruckSpecification,
                    source.BodyTypeId,
                    source.TrailerTypeId,
                    source.RequiredTempMinC,
                    source.RequiredTempMaxC,
                    source.TempControlMode,
                    source.RequiresSpecialPermit,
                    source.HandlingInstructions,
                    source.DeclaredCargoValue,
                    source.DeclaredCargoCurrencyCode,
                    source.IsNegotiable,
                    source.FreightPriceAmount,
                    source.LoadCurrency,
                    nowUtc,
                    isInitialCreate: true,
                    draftAudience: source.DraftAudience);

                var locIdMap = new Dictionary<Guid, Guid>(sourceLocations.Count);
                var clonedLocations = new List<LoadLocation>(sourceLocations.Count);
                foreach (var loc in sourceLocations)
                {
                    var copy = LoadLocation.Create(
                        clonedLoad.LoadId,
                        loc.LocationType,
                        loc.SequenceOrder,
                        loc.RegionId,
                        loc.CityId,
                        loc.LogisticsHubId,
                        loc.CustomCityName,
                        loc.DistrictId,
                        loc.CustomDistrictName,
                        loc.Latitude,
                        loc.Longitude,
                        loc.CoordinatePrecision,
                        loc.FacilityName,
                        loc.AddressLine,
                        loc.LocationLandmarkNotes,
                        loc.WindowStartUtc,
                        loc.WindowEndUtc,
                        loc.ContactName,
                        loc.ContactPhone,
                        loc.LogisticsHubAccessPointId,
                        loc.SuggestPublicLocation,
                        loc.PublicSuggestionLandmark,
                        loc.PublicSuggestionLatitude,
                        loc.PublicSuggestionLongitude,
                        loc.CitySuggestionLandmark,
                        loc.CitySuggestionLatitude,
                        loc.CitySuggestionLongitude,
                        loc.CitySuggestionRequestId,
                        loc.CitySuggestionSent,
                        loc.DistrictSuggestionLandmark,
                        loc.DistrictSuggestionLatitude,
                        loc.DistrictSuggestionLongitude,
                        loc.DistrictSuggestionRequestId,
                        loc.DistrictSuggestionSent);
                    locIdMap[loc.LoadLocationId] = copy.LoadLocationId;
                    clonedLocations.Add(copy);
                }

                var clonedItems = sourceItems.Select(item => LoadItem.Create(
                    clonedLoad.LoadId,
                    item.ItemOrder,
                    item.PickupLocationId.HasValue && locIdMap.TryGetValue(item.PickupLocationId.Value, out var newP) ? newP : null,
                    item.DropoffLocationId.HasValue && locIdMap.TryGetValue(item.DropoffLocationId.Value, out var newD) ? newD : null,
                    item.ItemDescription,
                    item.Quantity,
                    item.PackagingUnitId,
                    item.CustomPackagingUnitName,
                    item.UnitWeightKg,
                    item.LengthCm,
                    item.WidthCm,
                    item.HeightCm,
                    item.UnitVolumeCbm,
                    item.IsStackable,
                    item.Notes,
                    item.CargoItemTypeId)).ToList();

                var clonedHandling = sourceHandling.Select(h =>
                    LoadHandlingRequirement.Create(clonedLoad.LoadId, h.RequirementId, h.IsMandatory, h.CustomDescription, nowUtc)).ToList();

                var copiedStorageObjects = new List<(string Bucket, string Key)>();
                var clonedAttachments = new List<LoadAttachment>(sourceAttachments.Count);
                try
                {
                    foreach (var att in sourceAttachments)
                    {
                        await using var stream = await attachmentStorage.OpenReadAsync(att.StorageBucket, att.StorageObjectKey, lockedCt);
                        if (stream is null) continue;

                        using var ms = new MemoryStream();
                        await stream.CopyToAsync(ms, lockedCt);
                        var bytes = ms.ToArray();
                        var newAttachmentId = Guid.CreateVersion7();
                        var stored = await attachmentStorage.SaveAsync(clonedLoad.LoadId, newAttachmentId, att.FileExtension, bytes, lockedCt);
                        copiedStorageObjects.Add((stored.Bucket, stored.ObjectKey));

                        clonedAttachments.Add(LoadAttachment.CreateUploadedClean(
                            newAttachmentId,
                            clonedLoad.LoadId,
                            source.OwnerAccountId,
                            att.AttachmentCategory,
                            att.DocumentTypeId,
                            att.CustomDocumentTypeName,
                            att.DisplayOrder,
                            att.OriginalFileName,
                            att.MimeType,
                            att.FileExtension,
                            stored.SizeBytes,
                            stored.Sha256Hex,
                            stored.Bucket,
                            stored.ObjectKey,
                            nowUtc));
                    }

                    db.Loads.Add(clonedLoad);
                    db.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
                        clonedLoad.LoadId,
                        fromStatus: null,
                        toStatus: clonedLoad.LoadStatus,
                        changedByAccountId: source.OwnerAccountId,
                        changedByActorUserId: actor.ActorUserId,
                        actorRole: actor.ActorRole ?? string.Empty,
                        reasonCode: "DRAFT_DUPLICATED",
                        reasonNotes: $"Duplicated from load {source.PublicLoadNumber}.",
                        occurredAtUtc: nowUtc));
                    if (clonedLocations.Count > 0) db.LoadLocations.AddRange(clonedLocations);
                    await db.SaveChangesAsync(lockedCt);

                    if (clonedItems.Count > 0) db.LoadItems.AddRange(clonedItems);
                    if (clonedHandling.Count > 0) db.LoadHandlingRequirements.AddRange(clonedHandling);
                    if (clonedAttachments.Count > 0) db.LoadAttachments.AddRange(clonedAttachments);
                    if (clonedItems.Count > 0 || clonedHandling.Count > 0 || clonedAttachments.Count > 0)
                    {
                        await db.SaveChangesAsync(lockedCt);
                    }
                }
                catch
                {
                    foreach (var (bucket, key) in copiedStorageObjects)
                    {
                        await attachmentStorage.DeleteIfExistsAsync(bucket, key, CancellationToken.None);
                    }
                    throw;
                }

                var isPhotoRequired = await IsCategoryPhotoRequiredAsync(clonedLoad.PrimaryCargoCategoryId, lockedCt);
                return Result<LoadDetailDto>.Success(
                    ToDto(clonedLoad, clonedLocations, clonedItems, clonedAttachments, isPhotoRequired, clonedHandling));
            },
            res => res.IsSuccess,
            ct);
    }

    public async Task<Result<LoadDetailDto>> UpdateDraftAsync(
        Guid loadId,
        UpsertLoadDraftRequest request,
        CancellationToken ct)
    {
        var load = await db.Loads.FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        if (EnsureOwnerAuthorized(load) is { } ownerErr)
        {
            return Result<LoadDetailDto>.Failure(ownerErr);
        }

        if (load.LoadStatus != "Draft")
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("TransportRequests.Loads.DraftNotAvailable", ErrorKind.Conflict));
        }

        if (ValidateDraftConstraints(request, load.LoadSource) is { } constraintErr)
        {
            return Result<LoadDetailDto>.Failure(constraintErr);
        }

        if (await ValidateCatalogReferencesAsync(request, ct) is { } catalogErr)
        {
            return Result<LoadDetailDto>.Failure(catalogErr);
        }

        var gov = (request.Locations is { Count: > 0 } || request.Items is not null)
            ? await governanceReader.GetPublishingContextAsync(ct)
            : null;
        if (request.Locations is { Count: > 0 })
        {
            var roleCode = GovernancePolicyEnforcement.ResolveActorRoleCode(actor, load.LoadSource);
            if (GovernancePolicyEnforcement.ValidateStopsGovernance(gov!.SystemSettings, roleCode, request.Locations.Count) is { } stopGovErr)
            {
                return Result<LoadDetailDto>.Failure(stopGovErr);
            }
        }

        if (!string.IsNullOrWhiteSpace(request.RowVersion) && uint.TryParse(request.RowVersion, out var token))
        {
            db.RowVersionEntry(load).OriginalValue = token;
        }

        var nowUtc = timeProvider.GetUtcNow();
        List<LoadLocation> currentStops;

        if (request.Locations is not null)
        {
            var existingStops = await db.LoadLocations.Where(l => l.LoadId == load.LoadId).ToListAsync(ct);
            db.LoadLocations.RemoveRange(existingStops);

            if (request.Locations.Count > 0)
            {
                var locResult = await locationResolver.ResolveStopsAsync(load.LoadId, request.Locations, ct, isPublish: false);
                if (!locResult.IsSuccess)
                {
                    return Result<LoadDetailDto>.Failure(locResult.Error!);
                }
                currentStops = locResult.Value!.Select(b => b.Entity).ToList();
                db.LoadLocations.AddRange(currentStops);
            }
            else
            {
                currentStops = [];
            }
        }
        else
        {
            currentStops = await db.LoadLocations
                .AsNoTracking()
                .Where(l => l.LoadId == load.LoadId)
                .OrderBy(l => l.SequenceOrder)
                .ToListAsync(ct);
        }

        List<LoadItem> currentItems;
        if (request.Items is not null)
        {
            var existingItems = await db.LoadItems.Where(i => i.LoadId == load.LoadId).ToListAsync(ct);
            db.LoadItems.RemoveRange(existingItems);

            if (request.Items.Count > 0)
            {
                var itemsResult = await itemsProcessor.BuildValidatedItemsAsync(
                    load.LoadId,
                    request.Items,
                    currentStops,
                    gov!.SystemSettings.MaxItemsPerLoad,
                    ct,
                    request.PrimaryCargoCategoryId,
                    IsCommercialShipperEligible(load.LoadSource));
                if (!itemsResult.IsSuccess)
                {
                    return Result<LoadDetailDto>.Failure(itemsResult.Error!);
                }
                currentItems = itemsResult.Value!;
                db.LoadItems.AddRange(currentItems);
            }
            else
            {
                currentItems = [];
            }
        }
        else
        {
            currentItems = await db.LoadItems
                .AsNoTracking()
                .Where(i => i.LoadId == load.LoadId)
                .OrderBy(i => i.ItemOrder)
                .ToListAsync(ct);
        }

        var distanceKm = request.Locations is not null
            ? LoadLocationResolver.ComputeApproximateDistanceKm(currentStops)
            : load.EstimatedDistanceKm;

        load.UpdateDraftDetails(
            request.ShipperReferenceNumber,
            request.ExternalClientName,
            request.ExternalClientReference,
            request.PrimaryCargoCategoryId,
            request.CustomCargoCategoryName,
            request.WeightInputMode,
            request.EnteredWeightValue,
            request.PreferredWeightUnitId,
            request.EstimatedTotalWeightKg,
            request.EstimatedTotalVolumeCbm,
            request.PickupWindowStartUtc,
            request.PickupWindowEndUtc,
            request.DeliveryDeadlineUtc,
            distanceKm,
            request.TruckTypeSelectionMode,
            request.SelectedPresetId,
            request.TruckTypeId,
            request.CustomTruckSpecification,
            request.BodyTypeId,
            request.TrailerTypeId,
            request.RequiredTempMinC,
            request.RequiredTempMaxC,
            request.TempControlMode,
            request.RequiresSpecialPermit,
            request.HandlingInstructions,
            request.DeclaredCargoValue,
            request.DeclaredCargoCurrencyCode,
            request.IsNegotiable,
            request.FreightPriceAmount,
            request.LoadCurrency,
            nowUtc,
            isInitialCreate: false,
            draftAudience: request.DraftAudience);

        var (itemWeightKg, itemVolumeCbm) = LoadItemsProcessor.ComputeAggregates(currentItems);
        load.ApplyItemAggregates(itemWeightKg, itemVolumeCbm);

        List<LoadHandlingRequirement> currentHandling;
        if (request.HandlingRequirements is not null)
        {
            var handlingResult = await BuildValidatedHandlingRequirementsAsync(
                load.LoadId,
                request.HandlingRequirements,
                load.BodyTypeId,
                load.TrailerTypeId,
                geoReader,
                isPublish: false,
                nowUtc,
                ct);
            if (!handlingResult.IsSuccess)
            {
                return Result<LoadDetailDto>.Failure(handlingResult.Error!);
            }

            var existingHandling = await db.LoadHandlingRequirements
                .Where(h => h.LoadId == load.LoadId)
                .ToListAsync(ct);
            db.LoadHandlingRequirements.RemoveRange(existingHandling);

            currentHandling = handlingResult.Value!.Entities;
            if (currentHandling.Count > 0)
            {
                db.LoadHandlingRequirements.AddRange(currentHandling);
            }
        }
        else
        {
            currentHandling = await db.LoadHandlingRequirements
                .AsNoTracking()
                .Where(h => h.LoadId == load.LoadId)
                .ToListAsync(ct);
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var (attachments, isPhotoRequired) = await LoadAttachmentsAndPhotoFlagAsync(load, ct);
        return Result<LoadDetailDto>.Success(ToDto(load, currentStops, currentItems, attachments, isPhotoRequired, currentHandling));
    }

    public async Task<Result> DeleteDraftAsync(
        Guid loadId,
        string? rowVersion,
        string? reason,
        CancellationToken ct)
    {
        var load = await db.Loads.FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        if (EnsureOwnerAuthorized(load) is { } ownerErr)
        {
            return Result.Failure(ownerErr);
        }

        if (load.LoadStatus != "Draft")
        {
            return Result.Failure(
                new DomainError("TransportRequests.Loads.DraftNotAvailable", ErrorKind.Conflict));
        }

        if (!string.IsNullOrWhiteSpace(rowVersion) && uint.TryParse(rowVersion, out var token))
        {
            db.RowVersionEntry(load).OriginalValue = token;
        }

        var nowUtc = timeProvider.GetUtcNow();
        var attachments = await db.LoadAttachments
            .Where(a => a.LoadId == loadId && !a.IsDeleted)
            .ToListAsync(ct);
        foreach (var attachment in attachments)
        {
            attachment.MarkSoftDeleted(nowUtc);
        }

        load.SoftDeleteDraft(actor.ActorUserId!.Value, reason, nowUtc);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        foreach (var attachment in attachments)
        {
            await attachmentStorage.DeleteIfExistsAsync(
                attachment.StorageBucket,
                attachment.StorageObjectKey,
                CancellationToken.None);
        }

        return Result.Success();
    }

    public async Task<Result<LoadDetailDto>> ReplaceLocationsAsync(
        Guid loadId,
        ReplaceLoadLocationsRequest request,
        CancellationToken ct)
    {
        var load = await db.Loads.FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        if (EnsureOwnerAuthorized(load) is { } ownerErr)
        {
            return Result<LoadDetailDto>.Failure(ownerErr);
        }

        if (load.LoadStatus != "Draft")
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("TransportRequests.Loads.DraftNotAvailable", ErrorKind.Conflict));
        }

        if (!string.IsNullOrWhiteSpace(request.RowVersion) && uint.TryParse(request.RowVersion, out var token))
        {
            db.RowVersionEntry(load).OriginalValue = token;
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var roleCode = GovernancePolicyEnforcement.ResolveActorRoleCode(actor, load.LoadSource);
        if (GovernancePolicyEnforcement.ValidateStopsGovernance(gov.SystemSettings, roleCode, request.Locations.Count) is { } stopGovErr)
        {
            return Result<LoadDetailDto>.Failure(stopGovErr);
        }

        var locResult = await locationResolver.ResolveStopsAsync(load.LoadId, request.Locations, ct, isPublish: false);
        if (!locResult.IsSuccess)
        {
            return Result<LoadDetailDto>.Failure(locResult.Error!);
        }

        var existingStops = await db.LoadLocations.Where(l => l.LoadId == load.LoadId).ToListAsync(ct);
        db.LoadLocations.RemoveRange(existingStops);

        var nextStops = locResult.Value!.Select(b => b.Entity).ToList();
        db.LoadLocations.AddRange(nextStops);

        var nowUtc = timeProvider.GetUtcNow();
        load.BumpLocationsUpdated(LoadLocationResolver.ComputeApproximateDistanceKm(nextStops), nowUtc);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var currentItems = await db.LoadItems
            .AsNoTracking()
            .Where(i => i.LoadId == load.LoadId)
            .OrderBy(i => i.ItemOrder)
            .ToListAsync(ct);

        var (attachments, isPhotoRequired) = await LoadAttachmentsAndPhotoFlagAsync(load, ct);
        var handlingRows = await db.LoadHandlingRequirements
            .AsNoTracking()
            .Where(h => h.LoadId == load.LoadId)
            .ToListAsync(ct);
        return Result<LoadDetailDto>.Success(ToDto(load, nextStops, currentItems, attachments, isPhotoRequired, handlingRows));
    }

    public async Task<Result<LoadDetailDto>> ReplaceItemsAsync(
        Guid loadId,
        ReplaceLoadItemsRequest request,
        CancellationToken ct)
    {
        var load = await db.Loads.FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        if (EnsureOwnerAuthorized(load) is { } ownerErr)
        {
            return Result<LoadDetailDto>.Failure(ownerErr);
        }

        if (load.LoadStatus != "Draft")
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("TransportRequests.Loads.DraftNotAvailable", ErrorKind.Conflict));
        }

        if (!string.IsNullOrWhiteSpace(request.RowVersion) && uint.TryParse(request.RowVersion, out var token))
        {
            db.RowVersionEntry(load).OriginalValue = token;
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var currentStops = await db.LoadLocations
            .AsNoTracking()
            .Where(l => l.LoadId == load.LoadId)
            .OrderBy(l => l.SequenceOrder)
            .ToListAsync(ct);

        var itemsResult = await itemsProcessor.BuildValidatedItemsAsync(
            load.LoadId,
            request.Items,
            currentStops,
            gov.SystemSettings.MaxItemsPerLoad,
            ct,
            load.PrimaryCargoCategoryId,
            IsCommercialShipperEligible(load.LoadSource));
        if (!itemsResult.IsSuccess)
        {
            return Result<LoadDetailDto>.Failure(itemsResult.Error!);
        }

        var existingItems = await db.LoadItems.Where(i => i.LoadId == load.LoadId).ToListAsync(ct);
        db.LoadItems.RemoveRange(existingItems);

        var nextItems = itemsResult.Value!;
        if (nextItems.Count > 0)
        {
            db.LoadItems.AddRange(nextItems);
        }

        var (itemWeightKg, itemVolumeCbm) = LoadItemsProcessor.ComputeAggregates(nextItems);
        load.ApplyItemAggregates(itemWeightKg, itemVolumeCbm);
        load.BumpItemsUpdated(timeProvider.GetUtcNow());

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        var (attachments, isPhotoRequired) = await LoadAttachmentsAndPhotoFlagAsync(load, ct);
        var handlingRows = await db.LoadHandlingRequirements
            .AsNoTracking()
            .Where(h => h.LoadId == load.LoadId)
            .ToListAsync(ct);
        return Result<LoadDetailDto>.Success(ToDto(load, currentStops, nextItems, attachments, isPhotoRequired, handlingRows));
    }

    public async Task<Result<LoadDetailDto>> GetByIdAsync(Guid loadId, bool draftOnly, CancellationToken ct)
    {
        var load = await db.Loads.AsNoTracking().FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        if (EnsureOwnerOrAdminAuthorized(load) is { } authErr)
        {
            return Result<LoadDetailDto>.Failure(authErr);
        }

        if (draftOnly && load.LoadStatus != "Draft")
        {
            return Result<LoadDetailDto>.Failure(
                new DomainError("TransportRequests.Loads.DraftNotAvailable", ErrorKind.Conflict));
        }

        var stops = await db.LoadLocations
            .AsNoTracking()
            .Where(l => l.LoadId == loadId)
            .OrderBy(l => l.SequenceOrder)
            .ToListAsync(ct);

        var loadItems = await db.LoadItems
            .AsNoTracking()
            .Where(i => i.LoadId == loadId)
            .OrderBy(i => i.ItemOrder)
            .ToListAsync(ct);

        var (attachments, isPhotoRequired) = await LoadAttachmentsAndPhotoFlagAsync(load, ct);
        var handlingRows = await db.LoadHandlingRequirements
            .AsNoTracking()
            .Where(h => h.LoadId == loadId)
            .ToListAsync(ct);
        var handlingReqIds = handlingRows.Select(h => h.RequirementId).Distinct().ToArray();
        var missingHandlingCustomDesc = false;
        if (handlingReqIds.Length > 0)
        {
            var reqMeta = await geoReader.GetActiveHandlingRequirementsAsync(handlingReqIds, ct);
            var customReqIds = reqMeta.Where(r => r.RequiresCustomDescription).Select(r => r.RequirementId).ToHashSet();
            missingHandlingCustomDesc = handlingRows.Any(h =>
                customReqIds.Contains(h.RequirementId) && string.IsNullOrWhiteSpace(h.CustomDescription));
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var activeCategory = load.PrimaryCargoCategoryId.HasValue
            ? await geoReader.GetActiveCargoCategoryAsync(load.PrimaryCargoCategoryId.Value, ct)
            : null;
        var hasActiveCategory = !load.PrimaryCargoCategoryId.HasValue || activeCategory is not null;
        var roleCode = GovernancePolicyEnforcement.ResolveActorRoleCode(actor, load.LoadSource);
        var stopGovErr = stops.Count >= 2
            ? GovernancePolicyEnforcement.ValidateStopsGovernance(gov.SystemSettings, roleCode, stops.Count)
            : null;
        var readiness = EvaluatePublishReadiness(
            load,
            stops,
            loadItems,
            attachments,
            isPhotoRequired,
            nowUtc: timeProvider.GetUtcNow(),
            minPickupLeadMinutes: gov.SystemSettings.MinPickupLeadMinutes,
            maxPickupAdvanceDays: gov.SystemSettings.MaxPickupAdvanceDays,
            hasActiveCategory: hasActiveCategory,
            missingHandlingCustomDescription: missingHandlingCustomDesc,
            stopsCountOutOfRange: stopGovErr is not null);
        var mergedIssues = new List<string>(readiness.Issues);
        var docEval = await DocumentRequirementRuleEvaluator.EvaluateAsync(
            geoReader,
            load,
            stops,
            loadItems,
            activeCategory,
            attachments,
            ct,
            isCommercialShipper: LoadAttachmentsService.IsCommercialShipperEligible(actor, load.LoadSource));
        foreach (var blockedRule in docEval.BlockedCommercialOnly)
        {
            mergedIssues.Add($"CommercialAccountRequiredForDocument:{blockedRule.DocumentTypeCode}");
        }
        foreach (var reqRule in docEval.MissingBeforePublish)
        {
            mergedIssues.Add($"MissingRequiredDoc:{reqRule.DocumentTypeCode}");
        }
        foreach (var dispRule in docEval.MissingBeforeDispatch)
        {
            mergedIssues.Add($"MissingDispatchDoc:{dispRule.DocumentTypeCode}");
        }
        return Result<LoadDetailDto>.Success(
            ToDto(load, stops, loadItems, attachments, isPhotoRequired, handlingRows, mergedIssues));
    }

    private bool IsCommercialShipperEligible(string loadSource) =>
        LoadAttachmentsService.IsCommercialShipperEligible(actor, loadSource);

    private async Task<bool> IsCategoryPhotoRequiredAsync(Guid? cargoCategoryId, CancellationToken ct)
    {
        if (!cargoCategoryId.HasValue) return false;
        var cat = await geoReader.GetActiveCargoCategoryAsync(cargoCategoryId.Value, ct);
        return cat?.IsPhotoRequired ?? false;
    }

    private async Task<Dictionary<Guid, bool>> BuildPhotoRequiredMapAsync(
        IEnumerable<Guid?> categoryIds,
        CancellationToken ct)
    {
        var map = new Dictionary<Guid, bool>();
        foreach (var id in categoryIds.Where(x => x.HasValue).Select(x => x!.Value).Distinct())
        {
            var cat = await geoReader.GetActiveCargoCategoryAsync(id, ct);
            if (cat is not null)
            {
                map[id] = cat.IsPhotoRequired;
            }
        }
        return map;
    }

    private async Task<(IReadOnlyList<LoadAttachment> Attachments, bool IsPhotoRequired)> LoadAttachmentsAndPhotoFlagAsync(
        Load load,
        CancellationToken ct)
    {
        var attachments = await db.LoadAttachments
            .AsNoTracking()
            .Where(a => a.LoadId == load.LoadId && !a.IsDeleted && a.UploadStatus == "Uploaded")
            .OrderBy(a => a.AttachmentCategory)
            .ThenBy(a => a.DisplayOrder)
            .ThenBy(a => a.CreatedAtUtc)
            .ToListAsync(ct);

        var isPhotoRequired = await IsCategoryPhotoRequiredAsync(load.PrimaryCargoCategoryId, ct);
        return (attachments, isPhotoRequired);
    }

    private DomainError? EnsureCreatorAuthorized(string loadSource)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized);
        }

        var source = loadSource.Trim();
        if (source == "ShipperLoad" && !actor.IsInAnyRole(HamoolaActorRoles.ShipperOwner))
        {
            return new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        if (source == "Outbound" && !actor.IsInAnyRole(HamoolaActorRoles.PartnerDispatcher))
        {
            return new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        if (source != "ShipperLoad" && source != "Outbound")
        {
            return new DomainError("TransportRequests.Loads.InvalidSource", ErrorKind.Validation);
        }

        return null;
    }

    private DomainError? EnsureOwnerAuthorized(Load load)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized);
        }

        var actorAccount = actor.AccountId ?? actor.ActorUserId.Value;
        if (load.OwnerAccountId != actorAccount)
        {
            return new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        if (load.LoadSource == "ShipperLoad" && !actor.IsInAnyRole(HamoolaActorRoles.ShipperOwner))
        {
            return new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        if (load.LoadSource == "Outbound" && !actor.IsInAnyRole(HamoolaActorRoles.PartnerDispatcher))
        {
            return new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden);
        }

        return null;
    }

    private DomainError? EnsureOwnerOrAdminAuthorized(Load load)
    {
        if (actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin))
        {
            return null;
        }
        return EnsureOwnerAuthorized(load);
    }

    private static DomainError? ValidateDraftConstraints(UpsertLoadDraftRequest request, string? loadSource)
    {
        if (!string.IsNullOrWhiteSpace(request.DraftAudience)
            && request.DraftAudience.Trim() is not ("AllProviders" or "IndependentDriversOnly" or "TransportPartnersOnly"))
        {
            return new DomainError("TransportRequests.Loads.PolicyOptionNotAllowed", ErrorKind.Unprocessable);
        }

        if (string.Equals(loadSource?.Trim(), "Outbound", StringComparison.OrdinalIgnoreCase)
            && !string.IsNullOrWhiteSpace(request.DraftAudience)
            && !string.Equals(request.DraftAudience.Trim(), "IndependentDriversOnly", StringComparison.Ordinal))
        {
            return new DomainError("TransportRequests.Loads.PolicyOptionNotAllowed", ErrorKind.Unprocessable);
        }

        if ((request.PickupWindowStartUtc.HasValue && request.PickupWindowEndUtc.HasValue
                && request.PickupWindowEndUtc.Value < request.PickupWindowStartUtc.Value)
            || (request.PickupWindowStartUtc.HasValue && request.DeliveryDeadlineUtc.HasValue
                && request.DeliveryDeadlineUtc.Value < request.PickupWindowStartUtc.Value))
        {
            return new DomainError("TransportRequests.Loads.InvalidTimeWindows", ErrorKind.Unprocessable);
        }

        var hasAnyTemp = request.RequiredTempMinC.HasValue
            || request.RequiredTempMaxC.HasValue
            || !string.IsNullOrWhiteSpace(request.TempControlMode);

        if (hasAnyTemp)
        {
            var mode = request.TempControlMode?.Trim();
            if (!request.RequiredTempMinC.HasValue
                || (mode != "Continuous" && mode != "StartStop")
                || (request.RequiredTempMaxC.HasValue && request.RequiredTempMaxC.Value < request.RequiredTempMinC.Value))
            {
                return new DomainError("TransportRequests.Loads.InvalidTemperatureRange", ErrorKind.Unprocessable);
            }
        }

        return null;
    }

    private async Task<DomainError?> ValidateCatalogReferencesAsync(UpsertLoadDraftRequest request, CancellationToken ct)
    {
        if (request.PrimaryCargoCategoryId.HasValue
            && !await geoReader.IsActiveCargoCategoryAsync(request.PrimaryCargoCategoryId.Value, ct))
        {
            return new DomainError("TransportRequests.Loads.CargoCategoryNotActive", ErrorKind.Unprocessable);
        }

        if (request.PreferredWeightUnitId.HasValue
            && !await geoReader.IsActiveWeightUnitAsync(request.PreferredWeightUnitId.Value, ct))
        {
            return new DomainError("TransportRequests.Loads.WeightUnitNotActive", ErrorKind.Unprocessable);
        }

        if (request.SelectedPresetId.HasValue
            && !await geoReader.IsActiveVehiclePresetAsync(request.SelectedPresetId.Value, ct))
        {
            return new DomainError("TransportRequests.Loads.VehiclePresetNotActive", ErrorKind.Unprocessable);
        }

        if (request.TruckTypeId.HasValue
            && !await geoReader.IsActiveTruckSpecAsync(request.TruckTypeId.Value, request.BodyTypeId, request.TrailerTypeId, ct))
        {
            return new DomainError("TransportRequests.Loads.TruckSpecNotActive", ErrorKind.Unprocessable);
        }

        if (!string.IsNullOrWhiteSpace(request.LoadCurrency)
            && !await geoReader.IsActiveCurrencyAsync(request.LoadCurrency, ct))
        {
            return new DomainError("TransportRequests.Loads.CurrencyNotActive", ErrorKind.Unprocessable);
        }

        if (!string.IsNullOrWhiteSpace(request.DeclaredCargoCurrencyCode)
            && !await geoReader.IsActiveCurrencyAsync(request.DeclaredCargoCurrencyCode, ct))
        {
            return new DomainError("TransportRequests.Loads.CurrencyNotActive", ErrorKind.Unprocessable);
        }

        return null;
    }

    internal sealed record PublishReadinessResult(bool IsReady, IReadOnlyList<string> Issues);

    internal static PublishReadinessResult EvaluatePublishReadiness(
        Load load,
        IReadOnlyList<LoadLocation> stops,
        IReadOnlyList<LoadItem> items,
        IReadOnlyList<LoadAttachment>? attachments = null,
        bool isPhotoRequired = false,
        DateTimeOffset? nowUtc = null,
        int? minPickupLeadMinutes = null,
        int? maxPickupAdvanceDays = null,
        bool hasActiveCategory = true,
        bool missingHandlingCustomDescription = false,
        bool stopsCountOutOfRange = false)
    {
        var issues = new List<string>();
        if (load.LoadStatus != "Draft")
        {
            issues.Add("NotInDraftStatus");
        }

        if (stops.Count < 2
            || !stops.Any(s => s.LocationType == "Pickup")
            || !stops.Any(s => s.LocationType == "Dropoff"))
        {
            issues.Add("MissingStops");
        }
        else if (stops.Any(s =>
            s.CityId is null
            && s.LogisticsHubId is null
            && !(s.Latitude.HasValue
                && s.Longitude.HasValue
                && (string.IsNullOrWhiteSpace(s.CoordinatePrecision)
                    || string.Equals(s.CoordinatePrecision, "ExactPin", StringComparison.Ordinal)))))
        {
            issues.Add("MissingStops");
        }
        else if (stopsCountOutOfRange)
        {
            issues.Add("StopsCountOutOfRange");
        }

        if (!LoadItemsProcessor.AreItemsReadyForPublish(load.WeightInputMode, items))
        {
            issues.Add("MissingItems");
        }

        if (load.PrimaryCargoCategoryId is null)
        {
            issues.Add("MissingCargoCategory");
        }
        else if (!hasActiveCategory)
        {
            issues.Add("CargoCategoryInactive");
        }

        if (isPhotoRequired)
        {
            var hasCleanPhoto = (attachments ?? []).Any(a =>
                !a.IsDeleted
                && a.AttachmentCategory == "CargoPhoto"
                && a.UploadStatus == "Uploaded"
                && a.ScanStatus == "Clean");
            if (!hasCleanPhoto)
            {
                issues.Add("CargoPhotoRequired");
            }
        }

        if (string.IsNullOrWhiteSpace(load.WeightInputMode) || load.EstimatedTotalWeightKg is null or <= 0)
        {
            issues.Add("MissingWeight");
        }

        if (load.PickupWindowStartUtc is null || load.PickupWindowEndUtc is null)
        {
            issues.Add("MissingPickupWindow");
        }
        else if (nowUtc.HasValue)
        {
            if (minPickupLeadMinutes.HasValue
                && load.PickupWindowStartUtc.Value < nowUtc.Value.AddMinutes(minPickupLeadMinutes.Value))
            {
                issues.Add("PickupLeadTimeTooShort");
            }
            if (maxPickupAdvanceDays.HasValue
                && load.PickupWindowStartUtc.Value > nowUtc.Value.AddDays(maxPickupAdvanceDays.Value))
            {
                issues.Add("PickupTooFarInAdvance");
            }
        }

        if (string.IsNullOrWhiteSpace(load.LoadCurrency))
        {
            issues.Add("MissingCurrency");
        }

        if (!load.IsNegotiable
            && (load.FreightPriceAmount is null or <= 0
                || load.TruckTypeId is null
                || (load.BodyTypeId is null && load.TrailerTypeId is null && string.IsNullOrWhiteSpace(load.CustomTruckSpecification))))
        {
            issues.Add("FixedPriceIncomplete");
        }

        if (missingHandlingCustomDescription)
        {
            issues.Add("MissingHandlingCustomDescription");
        }

        return new PublishReadinessResult(issues.Count == 0, issues);
    }

    internal static bool IsReadyToPublish(
        Load load,
        IReadOnlyList<LoadLocation> stops,
        IReadOnlyList<LoadItem> items,
        IReadOnlyList<LoadAttachment>? attachments = null,
        bool isPhotoRequired = false) =>
        EvaluatePublishReadiness(load, stops, items, attachments, isPhotoRequired).IsReady;

    internal sealed record ValidatedHandlingBundle(
        List<LoadHandlingRequirement> Entities,
        List<Hamoola.BuildingBlocks.Marketplace.PublishedHandlingRequirementSnapshot> Snapshots);

    internal static async Task<Result<ValidatedHandlingBundle>> BuildValidatedHandlingRequirementsAsync(
        Guid loadId,
        IReadOnlyList<UpsertLoadHandlingRequirementItem>? requested,
        Guid? bodyTypeId,
        Guid? trailerTypeId,
        IGeographyReferenceReader geoReader,
        bool isPublish,
        DateTimeOffset nowUtc,
        CancellationToken ct)
    {
        var requestedMap = new Dictionary<Guid, UpsertLoadHandlingRequirementItem>();
        foreach (var item in requested ?? [])
        {
            if (item.RequirementId == Guid.Empty) continue;
            requestedMap[item.RequirementId] = item;
        }

        var mandatoryDefaults = await geoReader.GetMandatoryHandlingRequirementsForSpecAsync(
            bodyTypeId, trailerTypeId, ct);
        var mandatoryIds = mandatoryDefaults.Select(m => m.RequirementId).ToHashSet();

        var allIds = requestedMap.Keys.Union(mandatoryIds).ToArray();
        if (allIds.Length == 0)
        {
            return Result<ValidatedHandlingBundle>.Success(new ValidatedHandlingBundle([], []));
        }

        var activeReqs = await geoReader.GetActiveHandlingRequirementsAsync(allIds, ct);
        var activeMap = activeReqs.ToDictionary(r => r.RequirementId);

        foreach (var reqId in requestedMap.Keys)
        {
            if (!activeMap.ContainsKey(reqId))
            {
                return Result<ValidatedHandlingBundle>.Failure(
                    new DomainError("TransportRequests.Loads.HandlingRequirementNotActive", ErrorKind.Unprocessable));
            }
        }

        var checkCompat = bodyTypeId.HasValue || trailerTypeId.HasValue || isPublish;
        var entities = new List<LoadHandlingRequirement>(activeMap.Count);
        var snapshots = new List<Hamoola.BuildingBlocks.Marketplace.PublishedHandlingRequirementSnapshot>(activeMap.Count);

        foreach (var req in activeReqs)
        {
            var isMandatoryAuto = mandatoryIds.Contains(req.RequirementId);
            if (!isMandatoryAuto && checkCompat && !req.AppliesToAllVehicles)
            {
                var matchesBody = bodyTypeId.HasValue && req.CompatibleBodyTypeIds.Contains(bodyTypeId.Value);
                var matchesTrailer = trailerTypeId.HasValue && req.CompatibleTrailerTypeIds.Contains(trailerTypeId.Value);
                if (!matchesBody && !matchesTrailer)
                {
                    return Result<ValidatedHandlingBundle>.Failure(
                        new DomainError("TransportRequests.Loads.HandlingRequirementIncompatible", ErrorKind.Unprocessable));
                }
            }

            requestedMap.TryGetValue(req.RequirementId, out var reqItem);
            var customDesc = string.IsNullOrWhiteSpace(reqItem?.CustomDescription)
                ? null
                : reqItem!.CustomDescription!.Trim();

            if (isPublish && req.RequiresCustomDescription && customDesc is null)
            {
                return Result<ValidatedHandlingBundle>.Failure(
                    new DomainError("TransportRequests.Loads.HandlingCustomDescriptionRequired", ErrorKind.Unprocessable));
            }

            var isMandatory = isMandatoryAuto || (reqItem?.IsMandatory ?? true);
            entities.Add(LoadHandlingRequirement.Create(loadId, req.RequirementId, isMandatory, customDesc, nowUtc));
            snapshots.Add(new Hamoola.BuildingBlocks.Marketplace.PublishedHandlingRequirementSnapshot(
                req.RequirementId,
                req.Code,
                req.NameAr,
                req.NameEn,
                isMandatory,
                customDesc));
        }

        return Result<ValidatedHandlingBundle>.Success(new ValidatedHandlingBundle(entities, snapshots));
    }

    internal static LoadDetailDto ToDto(
        Load load,
        IReadOnlyList<LoadLocation> stops,
        IReadOnlyList<LoadItem> items,
        IReadOnlyList<LoadAttachment>? attachments = null,
        bool isPhotoRequired = false,
        IReadOnlyList<LoadHandlingRequirement>? handlingRequirements = null,
        IReadOnlyList<string>? readinessIssues = null) => new(
        LoadId: load.LoadId,
        PublicLoadNumber: load.PublicLoadNumber ?? string.Empty,
        OwnerAccountId: load.OwnerAccountId,
        LoadSource: load.LoadSource,
        BookingModel: load.BookingModel,
        LoadStatus: load.LoadStatus,
        DraftVersion: load.DraftVersion,
        EstimatedDistanceKm: load.EstimatedDistanceKm,
        FirstPublishedAtUtc: load.FirstPublishedAtUtc,
        CreatedAtUtc: load.CreatedAtUtc,
        UpdatedAtUtc: load.UpdatedAtUtc,
        RowVersion: load.RowVersion.ToString(),
        Locations: stops.OrderBy(s => s.SequenceOrder).Select(s => new LoadLocationDto(
            s.LoadLocationId,
            s.LocationType,
            s.SequenceOrder,
            s.RegionId,
            s.CityId,
            s.LogisticsHubId,
            s.DistrictId,
            s.CustomCityName,
            s.CustomDistrictName,
            s.Latitude,
            s.Longitude,
            s.CoordinatePrecision,
            s.FacilityName,
            s.AddressLine,
            s.LocationLandmarkNotes,
            s.WindowStartUtc,
            s.WindowEndUtc,
            s.ContactName,
            s.ContactPhone,
            s.LogisticsHubAccessPointId,
            s.SuggestPublicLocation,
            s.PublicSuggestionLandmark,
            s.PublicSuggestionLatitude,
            s.PublicSuggestionLongitude,
            s.CitySuggestionLandmark,
            s.CitySuggestionLatitude,
            s.CitySuggestionLongitude,
            s.CitySuggestionRequestId,
            s.CitySuggestionSent,
            s.DistrictSuggestionLandmark,
            s.DistrictSuggestionLatitude,
            s.DistrictSuggestionLongitude,
            s.DistrictSuggestionRequestId,
            s.DistrictSuggestionSent)).ToList(),
        ShipperReferenceNumber: load.ShipperReferenceNumber,
        ExternalClientName: load.ExternalClientName,
        ExternalClientReference: load.ExternalClientReference,
        PrimaryCargoCategoryId: load.PrimaryCargoCategoryId,
        CustomCargoCategoryName: load.CustomCargoCategoryName,
        WeightInputMode: load.WeightInputMode,
        EnteredWeightValue: load.EnteredWeightValue,
        PreferredWeightUnitId: load.PreferredWeightUnitId,
        EstimatedTotalWeightKg: load.EstimatedTotalWeightKg,
        EstimatedTotalVolumeCbm: load.EstimatedTotalVolumeCbm,
        PickupWindowStartUtc: load.PickupWindowStartUtc,
        PickupWindowEndUtc: load.PickupWindowEndUtc,
        DeliveryDeadlineUtc: load.DeliveryDeadlineUtc,
        TruckTypeSelectionMode: load.TruckTypeSelectionMode,
        SelectedPresetId: load.SelectedPresetId,
        TruckTypeId: load.TruckTypeId,
        CustomTruckSpecification: load.CustomTruckSpecification,
        BodyTypeId: load.BodyTypeId,
        TrailerTypeId: load.TrailerTypeId,
        RequiredTempMinC: load.RequiredTempMinC,
        RequiredTempMaxC: load.RequiredTempMaxC,
        TempControlMode: load.TempControlMode,
        RequiresSpecialPermit: load.RequiresSpecialPermit,
        HandlingInstructions: load.HandlingInstructions,
        DeclaredCargoValue: load.DeclaredCargoValue,
        DeclaredCargoCurrencyCode: load.DeclaredCargoCurrencyCode,
        IsNegotiable: load.IsNegotiable,
        FreightPriceAmount: load.FreightPriceAmount,
        LoadCurrency: load.LoadCurrency,
        DraftAudience: load.DraftAudience,
        IsReadyToPublish: readinessIssues is not null
            ? readinessIssues.All(i => i.StartsWith("MissingDispatchDoc:", StringComparison.Ordinal))
            : IsReadyToPublish(load, stops, items, attachments, isPhotoRequired),
        Items: items.OrderBy(i => i.ItemOrder).Select(LoadItemsProcessor.ToDto).ToList(),
        Attachments: (attachments ?? []).Select(LoadAttachmentsService.ToDto).ToList(),
        HandlingRequirements: (handlingRequirements ?? [])
            .Select(h => new LoadHandlingRequirementDto(h.RequirementId, h.IsMandatory, h.CustomDescription))
            .ToList(),
        ReadinessIssues: readinessIssues ?? EvaluatePublishReadiness(load, stops, items, attachments, isPhotoRequired).Issues);
}
