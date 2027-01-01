using System.Text.Json;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Domain.Outbox;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Publishing;

/// <summary>
/// Publishes a validated Draft load into <c>Marketplace</c> (freezing an immutable route/geography snapshot)
/// and enqueues <c>CustomLocationSuggestedV1</c> Outbox events in the same transaction on publish.
/// </summary>
internal sealed class PublishLoadService(
    ITransportRequestsDbContext db,
    ICurrentActorContext actor,
    IShipperVerificationGate verificationGate,
    IGeographyReferenceReader geoReader,
    IGovernancePolicyReader governanceReader,
    LoadLocationResolver locationResolver,
    LoadItemsProcessor itemsProcessor,
    ILoadPublishingCoordinator marketplaceCoordinator,
    IMarketplaceCycleManagementGateway cycleGateway,
    TimeProvider timeProvider,
    ILogger<PublishLoadService>? logger = null)
{
    public const string CustomLocationSuggestedEventType = "CustomLocationSuggestedV1";

    public async Task<Result<OwnerMarketplaceOverviewDto>> GetMarketplaceOverviewAsync(
        Guid loadId,
        CancellationToken ct = default)
    {
        var ownerCheck = await LoadOwnedLoadAsync(loadId, ct);
        if (!ownerCheck.IsSuccess)
        {
            return Result<OwnerMarketplaceOverviewDto>.Failure(ownerCheck.Error!);
        }

        var load = ownerCheck.Value!;
        if (load.LoadStatus == "Draft")
        {
            return Result<OwnerMarketplaceOverviewDto>.Failure(
                new DomainError("TransportRequests.Loads.NotPublishedYet", ErrorKind.Conflict));
        }

        return await cycleGateway.GetOwnerMarketplaceOverviewAsync(loadId, ct);
    }

    public async Task<Result<OwnerCycleStatusResult>> CloseBiddingAsync(
        Guid loadId,
        CloseLoadBiddingRequest request,
        CancellationToken ct = default)
    {
        var ownerCheck = await LoadOwnedLoadAsync(loadId, ct);
        if (!ownerCheck.IsSuccess)
        {
            return Result<OwnerCycleStatusResult>.Failure(ownerCheck.Error!);
        }

        var load = ownerCheck.Value!;
        if (load.LoadStatus == "Draft")
        {
            return Result<OwnerCycleStatusResult>.Failure(
                new DomainError("TransportRequests.Loads.NotPublishedYet", ErrorKind.Conflict));
        }

        var closeRes = await cycleGateway.CloseBiddingByOwnerAsync(
            loadId,
            actor.ActorUserId!.Value,
            request.CycleVersion,
            request.ReasonNotes,
            ct);
        if (!closeRes.IsSuccess)
        {
            return closeRes;
        }

        var nowUtc = timeProvider.GetUtcNow();
        db.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
            load.LoadId,
            fromStatus: load.LoadStatus,
            toStatus: load.LoadStatus,
            changedByAccountId: load.OwnerAccountId,
            changedByActorUserId: actor.ActorUserId,
            actorRole: actor.ActorRole ?? string.Empty,
            reasonCode: "BIDDING_CLOSED_BY_OWNER",
            reasonNotes: request.ReasonNotes,
            occurredAtUtc: nowUtc));
        await db.SaveChangesAsync(ct);

        return closeRes;
    }

    public async Task<Result<PublishLoadResponseDto>> PublishAsync(
        Guid loadId,
        PublishLoadRequest request,
        CancellationToken ct)
    {
        var prepRes = await PreparePublishAsync(loadId, request, isRepublish: false, ct);
        if (!prepRes.IsSuccess)
        {
            return Result<PublishLoadResponseDto>.Failure(prepRes.Error!);
        }

        var (load, storedStops, bundles, publishCmd, _, matchedRules, nowUtc) = prepRes.Value!;
        var marketResult = await marketplaceCoordinator.PublishCycleAsync(publishCmd, ct);
        if (!marketResult.IsSuccess)
        {
            return Result<PublishLoadResponseDto>.Failure(marketResult.Error!);
        }

        // Capture immutable document requirement snapshot for this publishing cycle (1C.1 / DEC-PROD-026)
        CaptureDocumentRuleSnapshots(
            load,
            marketResult.Value!.PublishingCycleId,
            marketResult.Value.CycleNumber,
            matchedRules,
            nowUtc);

        // Enqueue custom location suggestion events strictly upon Publish in the same transaction
        var outboxQueuedCount = QueueCustomLocationOutboxEvents(load.LoadId, storedStops, bundles, nowUtc);
        var previousStatus = load.LoadStatus;
        load.SetDraftAudience(publishCmd.Audience);
        load.MarkPublished(nowUtc);
        db.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
            load.LoadId,
            fromStatus: previousStatus,
            toStatus: load.LoadStatus,
            changedByAccountId: load.OwnerAccountId,
            changedByActorUserId: actor.ActorUserId,
            actorRole: actor.ActorRole ?? string.Empty,
            reasonCode: "LOAD_PUBLISHED",
            reasonNotes: null,
            occurredAtUtc: nowUtc));

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            await RollbackOrphanedCycleSafeAsync(
                marketResult.Value!.PublishingCycleId,
                load.LoadId,
                actor.ActorUserId!.Value,
                "PUBLISH_CONCURRENCY_ROLLBACK",
                ex.Message,
                ct);
            return Result<PublishLoadResponseDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            await RollbackOrphanedCycleSafeAsync(
                marketResult.Value!.PublishingCycleId,
                load.LoadId,
                actor.ActorUserId!.Value,
                "PUBLISH_PERSISTENCE_ROLLBACK",
                ex.Message,
                ct);
            throw;
        }

        return Result<PublishLoadResponseDto>.Success(new PublishLoadResponseDto(
            load.LoadId,
            load.PublicLoadNumber,
            marketResult.Value!.PublishingCycleId,
            marketResult.Value.CycleNumber,
            outboxQueuedCount,
            marketResult.Value.PublishedAtUtc));
    }

    public async Task<Result<PublishLoadResponseDto>> RepublishAsync(
        Guid loadId,
        PublishLoadRequest request,
        CancellationToken ct)
    {
        var prepRes = await PreparePublishAsync(loadId, request, isRepublish: true, ct);
        if (!prepRes.IsSuccess)
        {
            return Result<PublishLoadResponseDto>.Failure(prepRes.Error!);
        }

        var (load, storedStops, bundles, publishCmd, maxCyclesPerLoad, matchedRules, nowUtc) = prepRes.Value!;
        var marketResult = await cycleGateway.RepublishCycleAsync(publishCmd, maxCyclesPerLoad, ct);
        if (!marketResult.IsSuccess)
        {
            return Result<PublishLoadResponseDto>.Failure(marketResult.Error!);
        }

        // Capture immutable document requirement snapshot for the new publishing cycle (1C.1 / DEC-PROD-026)
        CaptureDocumentRuleSnapshots(
            load,
            marketResult.Value!.PublishingCycleId,
            marketResult.Value.CycleNumber,
            matchedRules,
            nowUtc);

        // Only enqueue new custom City/District suggestions (never private FacilityName/AddressLine).
        var existingKeys = await LoadExistingSuggestionKeysAsync(load.LoadId, ct);
        var outboxQueuedCount = QueueCustomLocationOutboxEvents(load.LoadId, storedStops, bundles, nowUtc, existingKeys);

        load.SetDraftAudience(publishCmd.Audience);
        db.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
            load.LoadId,
            fromStatus: load.LoadStatus,
            toStatus: "Published",
            changedByAccountId: load.OwnerAccountId,
            changedByActorUserId: actor.ActorUserId,
            actorRole: actor.ActorRole ?? string.Empty,
            reasonCode: "LOAD_REPUBLISHED",
            reasonNotes: null,
            occurredAtUtc: nowUtc));

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException ex)
        {
            await RollbackOrphanedCycleSafeAsync(
                marketResult.Value!.PublishingCycleId,
                load.LoadId,
                actor.ActorUserId!.Value,
                "REPUBLISH_CONCURRENCY_ROLLBACK",
                ex.Message,
                ct);
            return Result<PublishLoadResponseDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            await RollbackOrphanedCycleSafeAsync(
                marketResult.Value!.PublishingCycleId,
                load.LoadId,
                actor.ActorUserId!.Value,
                "REPUBLISH_PERSISTENCE_ROLLBACK",
                ex.Message,
                ct);
            throw;
        }

        return Result<PublishLoadResponseDto>.Success(new PublishLoadResponseDto(
            load.LoadId,
            load.PublicLoadNumber,
            marketResult.Value!.PublishingCycleId,
            marketResult.Value.CycleNumber,
            outboxQueuedCount,
            marketResult.Value.PublishedAtUtc));
    }

    private async Task<Result<Load>> LoadOwnedLoadAsync(Guid loadId, CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<Load>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var load = await db.Loads.FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result<Load>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var actorAccount = actor.AccountId ?? actor.ActorUserId.Value;
        if (load.OwnerAccountId != actorAccount)
        {
            return Result<Load>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (string.Equals(load.LoadSource, "Outbound", StringComparison.Ordinal)
            && !actor.IsInAnyRole(HamoolaActorRoles.PartnerDispatcher))
        {
            return Result<Load>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (string.Equals(load.LoadSource, "ShipperLoad", StringComparison.Ordinal)
            && !actor.IsInAnyRole(HamoolaActorRoles.ShipperOwner))
        {
            return Result<Load>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        return Result<Load>.Success(load);
    }

    private sealed record PreparedPublishContext(
        Load Load,
        IReadOnlyList<LoadLocation> StoredStops,
        IReadOnlyList<ResolvedStopBundle> Bundles,
        PublishLoadCycleCommand Command,
        int MaxPublishingCyclesPerLoad,
        IReadOnlyList<CatalogDocumentRequirementRuleSummary> MatchedRules,
        DateTimeOffset NowUtc);

    private async Task<Result<PreparedPublishContext>> PreparePublishAsync(
        Guid loadId,
        PublishLoadRequest request,
        bool isRepublish,
        CancellationToken ct)
    {
        var ownerCheck = await LoadOwnedLoadAsync(loadId, ct);
        if (!ownerCheck.IsSuccess)
        {
            return Result<PreparedPublishContext>.Failure(ownerCheck.Error!);
        }

        var load = ownerCheck.Value!;
        if (!isRepublish && load.LoadStatus != "Draft")
        {
            return Result<PreparedPublishContext>.Failure(
                new DomainError("TransportRequests.Loads.NotInDraftStatus", ErrorKind.Conflict));
        }

        if (isRepublish)
        {
            if (load.LoadStatus == "Suspended")
            {
                return Result<PreparedPublishContext>.Failure(
                    new DomainError("TransportRequests.Loads.CannotRepublishWhileSuspended", ErrorKind.Conflict));
            }

            if (load.LoadStatus != "Published")
            {
                return Result<PreparedPublishContext>.Failure(
                    new DomainError("TransportRequests.Loads.CannotRepublishInCurrentStatus", ErrorKind.Conflict));
            }
        }

        var verifyResult = await verificationGate.EnsureCanPublishLoadAsync(
            actor.ActorUserId!.Value,
            load.OwnerAccountId,
            load.LoadSource,
            ct);
        if (!verifyResult.IsSuccess)
        {
            return Result<PreparedPublishContext>.Failure(verifyResult.Error!);
        }

        var storedItems = await db.LoadItems
            .AsNoTracking()
            .Where(i => i.LoadId == load.LoadId)
            .OrderBy(i => i.ItemOrder)
            .ToListAsync(ct);

        var itemsValidation = await itemsProcessor.ValidateAndSnapshotForPublishAsync(load, storedItems, ct);
        if (!itemsValidation.IsSuccess)
        {
            return Result<PreparedPublishContext>.Failure(itemsValidation.Error!);
        }

        var (itemWeightKg, itemVolumeCbm) = LoadItemsProcessor.ComputeAggregates(storedItems);
        load.ApplyItemAggregates(itemWeightKg, itemVolumeCbm);

        if (ValidatePublishReadiness(load) is { } readyErr)
        {
            return Result<PreparedPublishContext>.Failure(readyErr);
        }

        var cargoCat = await geoReader.GetActiveCargoCategoryAsync(load.PrimaryCargoCategoryId!.Value, ct);
        if (cargoCat is null)
        {
            return Result<PreparedPublishContext>.Failure(
                new DomainError("TransportRequests.Loads.CargoCategoryNotActive", ErrorKind.Unprocessable));
        }

        var allCleanAttachments = await db.LoadAttachments
            .AsNoTracking()
            .Where(a => a.LoadId == load.LoadId
                     && !a.IsDeleted
                     && a.UploadStatus == "Uploaded"
                     && a.ScanStatus == "Clean")
            .OrderBy(a => a.DisplayOrder)
            .ToListAsync(ct);

        var cleanPhotos = allCleanAttachments
            .Where(a => a.AttachmentCategory == "CargoPhoto")
            .ToList();

        if (cargoCat.IsPhotoRequired && cleanPhotos.Count == 0)
        {
            return Result<PreparedPublishContext>.Failure(
                new DomainError("TransportRequests.Loads.CargoPhotoRequiredForCategory", ErrorKind.Unprocessable));
        }

        var stopsForRules = await db.LoadLocations
            .AsNoTracking()
            .Where(l => l.LoadId == load.LoadId)
            .OrderBy(l => l.SequenceOrder)
            .ToListAsync(ct);

        var evaluatedDocs = await DocumentRequirementRuleEvaluator.EvaluateAsync(
            geoReader,
            load,
            stopsForRules,
            storedItems,
            cargoCat,
            allCleanAttachments,
            ct,
            isCommercialShipper: LoadAttachmentsService.IsCommercialShipperEligible(actor, load.LoadSource));
        if (evaluatedDocs.BlockedCommercialOnly.Count > 0)
        {
            return Result<PreparedPublishContext>.Failure(
                new DomainError("TransportRequests.Loads.DocumentTypeCommercialOnly", ErrorKind.Forbidden));
        }
        if (evaluatedDocs.MissingBeforePublish.Count > 0)
        {
            var codes = string.Join(", ", evaluatedDocs.MissingBeforePublish.Select(r => r.DocumentTypeCode));
            return Result<PreparedPublishContext>.Failure(
                new DomainError("TransportRequests.Loads.RequiredDocumentMissingForPublish", ErrorKind.Unprocessable, null, codes));
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var roleCode = GovernancePolicyEnforcement.ResolveActorRoleCode(actor, load.LoadSource);
        var actorPolicy = gov.ActorPolicies.FirstOrDefault(a => a.ActorRoleCode == roleCode);
        if (actorPolicy is null || !actorPolicy.IsActive || !actorPolicy.CanCreateAndPublishLoads)
        {
            return Result<PreparedPublishContext>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (!string.Equals(request.DistributionScope, "OpenMarketplaceOnly", StringComparison.Ordinal)
            && !actorPolicy.CanUsePrivateNetwork)
        {
            return Result<PreparedPublishContext>.Failure(
                new DomainError("TransportRequests.Loads.PolicyOptionNotAllowed", ErrorKind.Unprocessable));
        }

        var pricingPolicy = gov.PricingModePolicies.FirstOrDefault(p => p.Code == request.PricingMode);
        var requestedAudience = string.IsNullOrWhiteSpace(request.Audience) ? null : request.Audience.Trim();
        var audiencePolicy = ResolveAudiencePolicy(
            gov,
            roleCode,
            requestedAudience,
            load.DraftAudience,
            isOutbound: string.Equals(load.LoadSource, "Outbound", StringComparison.Ordinal));
        var distributionPolicy = gov.DistributionPolicies.FirstOrDefault(p => p.Code == request.DistributionScope);
        if (pricingPolicy is null || !GovernancePolicyEnforcement.IsAllowedForRole(pricingPolicy, roleCode)
            || audiencePolicy is null
            || distributionPolicy is null || !GovernancePolicyEnforcement.IsAllowedForRole(distributionPolicy, roleCode))
        {
            return Result<PreparedPublishContext>.Failure(
                new DomainError("TransportRequests.Loads.PolicyOptionNotAllowed", ErrorKind.Unprocessable));
        }

        var maxPublished = actorPolicy.MaxPublishedLoadsOverride ?? gov.SystemSettings.MaxActivePublishedLoadsPerOwner;
        var activePublishedCount = await db.Loads
            .AsNoTracking()
            .CountAsync(x => x.OwnerAccountId == load.OwnerAccountId
                          && !x.IsDeleted
                          && x.LoadStatus == "Published"
                          && (!isRepublish || x.LoadId != load.LoadId), ct);
        if (activePublishedCount >= maxPublished)
        {
            return Result<PreparedPublishContext>.Failure(
                new DomainError("TransportRequests.Loads.MaxPublishedLoadsReached", ErrorKind.Unprocessable));
        }

        var nowUtc = timeProvider.GetUtcNow();
        if (load.PickupWindowStartUtc!.Value < nowUtc.AddMinutes(gov.SystemSettings.MinPickupLeadMinutes))
        {
            return Result<PreparedPublishContext>.Failure(
                new DomainError("TransportRequests.Loads.PickupLeadTimeTooShort", ErrorKind.Unprocessable));
        }
        if (load.PickupWindowStartUtc.Value > nowUtc.AddDays(gov.SystemSettings.MaxPickupAdvanceDays))
        {
            return Result<PreparedPublishContext>.Failure(
                new DomainError("TransportRequests.Loads.PickupTooFarInAdvance", ErrorKind.Unprocessable));
        }

        if (!string.IsNullOrWhiteSpace(request.RowVersion) && uint.TryParse(request.RowVersion, out var token))
        {
            db.RowVersionEntry(load).OriginalValue = token;
        }

        var storedStops = await db.LoadLocations
            .AsNoTracking()
            .Where(l => l.LoadId == load.LoadId)
            .OrderBy(l => l.SequenceOrder)
            .ToListAsync(ct);

        var stopItems = storedStops.Select(s => new UpsertLoadLocationItem(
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
            s.DistrictSuggestionSent)).ToList();

        var resolvedResult = await locationResolver.ResolveStopsAsync(load.LoadId, stopItems, ct);
        if (!resolvedResult.IsSuccess)
        {
            return Result<PreparedPublishContext>.Failure(resolvedResult.Error!);
        }

        var bundles = resolvedResult.Value!;
        if (GovernancePolicyEnforcement.ValidateStopsGovernance(gov.SystemSettings, roleCode, bundles.Count) is { } stopGovErr)
        {
            return Result<PreparedPublishContext>.Failure(stopGovErr);
        }

        var originBundle = bundles.First(b => b.Entity.LocationType == "Pickup");
        var destBundle = bundles.Last(b => b.Entity.LocationType == "Dropoff");

        DateTimeOffset? deadline = null;
        if (request.PricingMode == "OpenBidding")
        {
            if (request.BiddingDeadlineUtc.HasValue)
            {
                var minDeadline = nowUtc.AddMinutes(gov.SystemSettings.MinBiddingWindowMinutes);
                var maxDeadline = nowUtc.AddMinutes(gov.SystemSettings.MaxBiddingWindowMinutes);
                if (request.BiddingDeadlineUtc.Value < minDeadline || request.BiddingDeadlineUtc.Value > maxDeadline)
                {
                    return Result<PreparedPublishContext>.Failure(
                        new DomainError("TransportRequests.Loads.BiddingWindowOutOfRange", ErrorKind.Unprocessable));
                }
                deadline = request.BiddingDeadlineUtc.Value;
            }
            else
            {
                var defaultMinutes = Math.Clamp(
                    4320,
                    gov.SystemSettings.MinBiddingWindowMinutes,
                    gov.SystemSettings.MaxBiddingWindowMinutes);
                deadline = nowUtc.AddMinutes(defaultMinutes);
            }
        }

        var storedHandling = await db.LoadHandlingRequirements
            .AsNoTracking()
            .Where(h => h.LoadId == load.LoadId)
            .ToListAsync(ct);

        var handlingInputs = storedHandling
            .Select(h => new UpsertLoadHandlingRequirementItem(h.RequirementId, h.IsMandatory, h.CustomDescription))
            .ToList();

        var handlingValidation = await LoadDraftsService.BuildValidatedHandlingRequirementsAsync(
            load.LoadId,
            handlingInputs,
            load.BodyTypeId,
            load.TrailerTypeId,
            geoReader,
            isPublish: true,
            nowUtc,
            ct);
        if (!handlingValidation.IsSuccess)
        {
            return Result<PreparedPublishContext>.Failure(handlingValidation.Error!);
        }

        var publishCmd = new PublishLoadCycleCommand(
            LoadId: load.LoadId,
            OwnerAccountId: load.OwnerAccountId,
            PublishedByActorUserId: actor.ActorUserId.Value,
            PublicLoadNumber: load.PublicLoadNumber,
            LoadSource: load.LoadSource,
            BookingModel: load.BookingModel,
            PrimaryCargoCategoryId: load.PrimaryCargoCategoryId!.Value,
            CustomCargoCategoryName: load.CustomCargoCategoryName,
            EstimatedTotalWeightKg: load.EstimatedTotalWeightKg!.Value,
            EstimatedTotalVolumeCbm: load.EstimatedTotalVolumeCbm,
            TruckTypeSelectionMode: load.TruckTypeSelectionMode,
            TruckTypeId: load.TruckTypeId,
            CustomTruckSpecification: load.CustomTruckSpecification,
            BodyTypeId: load.BodyTypeId,
            TrailerTypeId: load.TrailerTypeId,
            RequiredTempMinC: load.RequiredTempMinC,
            RequiredTempMaxC: load.RequiredTempMaxC,
            TempControlMode: load.TempControlMode,
            RequiresSpecialPermit: load.RequiresSpecialPermit,
            PricingMode: request.PricingMode,
            FreightPriceAmount: load.FreightPriceAmount,
            LoadCurrency: load.LoadCurrency!,
            Audience: audiencePolicy.Code,
            DistributionScope: request.DistributionScope,
            BiddingDeadlineUtc: deadline,
            PickupWindowStartUtc: load.PickupWindowStartUtc!.Value,
            PickupWindowEndUtc: load.PickupWindowEndUtc!.Value,
            DeliveryDeadlineUtc: load.DeliveryDeadlineUtc,
            EstimatedDistanceKm: load.EstimatedDistanceKm,
            EstimatedDurationMinutes: load.EstimatedDurationMinutes,
            StopCount: bundles.Count,
            Origin: originBundle.Snapshot,
            Destination: destBundle.Snapshot,
            Stops: bundles.Select(b => b.Snapshot).ToList(),
            IdempotencyKey: request.IdempotencyKey,
            SettingsVersionSnapshot: gov.SystemSettings.SettingsVersion,
            OwnerCommissionRateSnapshot: actorPolicy.OwnerCommissionRate,
            ProviderCommissionRateSnapshot: actorPolicy.ProviderCommissionRate,
            DefaultNetworkPhaseMinutes: gov.SystemSettings.DefaultNetworkPhaseMinutes,
            RequirePreHoldOnInstantBookPublish: gov.SystemSettings.RequirePreHoldOnInstantBookPublish,
            Items: itemsValidation.Value!,
            CargoPhotos: cleanPhotos.Select(p => new PublishedPhotoSnapshot(p.AttachmentId, p.DisplayOrder, p.MimeType)).ToList(),
            HandlingRequirements: handlingValidation.Value!.Snapshots);

        return Result<PreparedPublishContext>.Success(new PreparedPublishContext(
            load,
            storedStops,
            bundles,
            publishCmd,
            gov.SystemSettings.MaxPublishingCyclesPerLoad,
            evaluatedDocs.MatchedRules,
            nowUtc));
    }

    private static GovernanceMatrixPolicyDto? ResolveAudiencePolicy(
        GovernancePublishingContextDto governance,
        string roleCode,
        string? requestedAudience,
        string? savedAudience,
        bool isOutbound)
    {
        var allowed = governance.AudiencePolicies
            .Where(policy => GovernancePolicyEnforcement.IsAllowedForRole(policy, roleCode))
            .ToArray();

        if (isOutbound)
        {
            if (requestedAudience is not null && requestedAudience != "IndependentDriversOnly")
            {
                return null;
            }

            return allowed.FirstOrDefault(policy => policy.Code == "IndependentDriversOnly");
        }

        if (requestedAudience is not null)
        {
            return allowed.FirstOrDefault(policy => policy.Code == requestedAudience);
        }

        var saved = string.IsNullOrWhiteSpace(savedAudience)
            ? null
            : allowed.FirstOrDefault(policy => policy.Code == savedAudience.Trim());
        if (saved is not null)
        {
            return saved;
        }

        return allowed.FirstOrDefault(policy => IsDefaultForRole(policy, roleCode));
    }

    private static bool IsDefaultForRole(GovernanceMatrixPolicyDto policy, string roleCode) => roleCode switch
    {
        GovernancePolicyEnforcement.IndividualShipper => policy.IsDefaultForIndividualShipper,
        GovernancePolicyEnforcement.CommercialShipper => policy.IsDefaultForCommercialShipper,
        GovernancePolicyEnforcement.TransportPartner => policy.IsDefaultForOutboundPartner,
        _ => false,
    };

    private void CaptureDocumentRuleSnapshots(
        Load load,
        Guid publishingCycleId,
        int cycleNumber,
        IReadOnlyList<CatalogDocumentRequirementRuleSummary> matchedRules,
        DateTimeOffset nowUtc)
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var rule in matchedRules)
        {
            var key = $"{rule.DocumentTypeId:N}|{rule.TriggerKind}|{rule.TriggerRefId?.ToString("N") ?? "NULL"}";
            if (!seen.Add(key)) continue;

            db.LoadDocumentRequirementSnapshots.Add(LoadDocumentRequirementSnapshot.Capture(
                loadId: load.LoadId,
                publishingCycleId: publishingCycleId,
                cycleNumber: cycleNumber,
                ruleId: rule.RuleId,
                documentTypeId: rule.DocumentTypeId,
                documentTypeCode: rule.DocumentTypeCode,
                documentTypeNameAr: rule.DocumentTypeNameAr,
                documentTypeNameEn: rule.DocumentTypeNameEn,
                triggerKind: rule.TriggerKind,
                triggerRefId: rule.TriggerRefId,
                requirementStage: rule.RequirementStage,
                notesAr: rule.NotesAr,
                notesEn: rule.NotesEn,
                visibleToIndividualShipper: rule.VisibleToIndividualShipper,
                capturedAtUtc: nowUtc));
        }

        load.MarkDocRulesSnapshotCaptured(cycleNumber);
    }

    private async Task<HashSet<string>> LoadExistingSuggestionKeysAsync(Guid loadId, CancellationToken ct)
    {
        var payloads = await db.OutboxMessages
            .AsNoTracking()
            .Where(m => m.SourceOperationId == loadId && m.EventType == CustomLocationSuggestedEventType)
            .Select(m => m.PayloadJson)
            .ToListAsync(ct);

        var keys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var raw in payloads)
        {
            try
            {
                var evt = JsonSerializer.Deserialize<CustomLocationSuggestedEvent>(raw);
                if (evt is not null && !string.IsNullOrWhiteSpace(evt.EnteredName))
                {
                    keys.Add($"{evt.TargetLevel}|{evt.SourceLoadLocationId:N}|{evt.EnteredName.Trim()}");
                }
            }
            catch (JsonException)
            {
                // Ignore malformed historical payload while deduplicating valid suggestions.
            }
        }
        return keys;
    }

    private int QueueCustomLocationOutboxEvents(
        Guid loadId,
        IReadOnlyList<LoadLocation> storedStops,
        IReadOnlyList<ResolvedStopBundle> bundles,
        DateTimeOffset nowUtc,
        HashSet<string>? existingKeys = null)
    {
        var count = 0;
        for (var i = 0; i < storedStops.Count; i++)
        {
            var sourceStop = storedStops[i];
            var resolved = bundles[i];

            var hasCustomCity = !string.IsNullOrWhiteSpace(sourceStop.CustomCityName);
            var hasCustomDistrict = !string.IsNullOrWhiteSpace(sourceStop.CustomDistrictName);
            var legacyLat = sourceStop.SuggestPublicLocation ? sourceStop.PublicSuggestionLatitude : null;
            var legacyLng = sourceStop.SuggestPublicLocation ? sourceStop.PublicSuggestionLongitude : null;
            var legacyLandmark = sourceStop.SuggestPublicLocation ? sourceStop.PublicSuggestionLandmark : null;

            // Keep City and District public suggestion coordinates/landmarks strictly independent.
            // Only fall back to legacy single tuple when no dedicated per-level fields were stored.
            var hasDedicatedCityTuple = sourceStop.CitySuggestionLandmark is not null
                || sourceStop.CitySuggestionLatitude.HasValue
                || sourceStop.CitySuggestionLongitude.HasValue;
            var cityLat = hasDedicatedCityTuple ? sourceStop.CitySuggestionLatitude : legacyLat;
            var cityLng = hasDedicatedCityTuple ? sourceStop.CitySuggestionLongitude : legacyLng;
            var cityLandmark = hasDedicatedCityTuple ? sourceStop.CitySuggestionLandmark : legacyLandmark;

            var hasDedicatedDistrictTuple = sourceStop.DistrictSuggestionLandmark is not null
                || sourceStop.DistrictSuggestionLatitude.HasValue
                || sourceStop.DistrictSuggestionLongitude.HasValue;
            var districtLat = hasDedicatedDistrictTuple ? sourceStop.DistrictSuggestionLatitude : (hasCustomCity ? null : legacyLat);
            var districtLng = hasDedicatedDistrictTuple ? sourceStop.DistrictSuggestionLongitude : (hasCustomCity ? null : legacyLng);
            var districtLandmark = hasDedicatedDistrictTuple ? sourceStop.DistrictSuggestionLandmark : (hasCustomCity ? null : legacyLandmark);

            if (hasCustomCity
                && !sourceStop.CitySuggestionSent
                && resolved.CountryId.HasValue
                && resolved.Snapshot.RegionId.HasValue)
            {
                var trimmedCity = sourceStop.CustomCityName!.Trim();
                var citySourceId = sourceStop.CitySuggestionRequestId ?? sourceStop.LoadLocationId;
                var cityKey = $"City|{citySourceId:N}|{trimmedCity}";
                if (existingKeys is null || existingKeys.Add(cityKey))
                {
                    var evt = new CustomLocationSuggestedEvent(
                        SourceLoadLocationId: citySourceId,
                        CountryId: resolved.CountryId.Value,
                        ParentRegionId: resolved.Snapshot.RegionId.Value,
                        ParentCityId: null,
                        TargetLevel: "City",
                        EnteredName: trimmedCity,
                        SampleLatitude: cityLat,
                        SampleLongitude: cityLng,
                        OccurredAtUtc: nowUtc,
                        PendingParentCityName: null,
                        SampleLandmark: cityLandmark);

                    db.OutboxMessages.Add(OutboxMessage.CreatePending(
                        CustomLocationSuggestedEventType,
                        "Administration",
                        "LOAD_PUBLISH",
                        loadId,
                        JsonSerializer.Serialize(evt),
                        nowUtc));
                    count++;
                }
            }

            if (hasCustomDistrict
                && !sourceStop.DistrictSuggestionSent
                && resolved.CountryId.HasValue
                && resolved.Snapshot.RegionId.HasValue)
            {
                var realParentCityId = sourceStop.CityId.HasValue && !resolved.IsOtherCity
                    ? sourceStop.CityId
                    : null;
                var pendingParentCityName = realParentCityId.HasValue
                    ? null
                    : string.IsNullOrWhiteSpace(sourceStop.CustomCityName)
                        ? null
                        : sourceStop.CustomCityName.Trim();

                if (realParentCityId.HasValue || pendingParentCityName is not null)
                {
                    var trimmedDistrict = sourceStop.CustomDistrictName!.Trim();
                    var districtSourceId = sourceStop.DistrictSuggestionRequestId ?? sourceStop.LoadLocationId;
                    var districtKey = $"District|{districtSourceId:N}|{trimmedDistrict}";
                    if (existingKeys is null || existingKeys.Add(districtKey))
                    {
                        var evt = new CustomLocationSuggestedEvent(
                            SourceLoadLocationId: districtSourceId,
                            CountryId: resolved.CountryId.Value,
                            ParentRegionId: resolved.Snapshot.RegionId.Value,
                            ParentCityId: realParentCityId,
                            TargetLevel: "District",
                            EnteredName: trimmedDistrict,
                            SampleLatitude: districtLat,
                            SampleLongitude: districtLng,
                            OccurredAtUtc: nowUtc,
                            PendingParentCityName: pendingParentCityName,
                            SampleLandmark: districtLandmark);

                        db.OutboxMessages.Add(OutboxMessage.CreatePending(
                            CustomLocationSuggestedEventType,
                            "Administration",
                            "LOAD_PUBLISH",
                            loadId,
                            JsonSerializer.Serialize(evt),
                            nowUtc));
                        count++;
                    }
                }
            }
        }

        return count;
    }

    private static DomainError? ValidatePublishReadiness(Load load)
    {
        if (load.PrimaryCargoCategoryId is null
            || string.IsNullOrWhiteSpace(load.WeightInputMode)
            || load.EstimatedTotalWeightKg is null or <= 0
            || load.PickupWindowStartUtc is null
            || load.PickupWindowEndUtc is null
            || string.IsNullOrWhiteSpace(load.LoadCurrency))
        {
            return new DomainError("TransportRequests.Loads.NotReadyForPublish", ErrorKind.Unprocessable);
        }

        if (!load.IsNegotiable
            && (load.FreightPriceAmount is null or <= 0
                || load.TruckTypeId is null
                || (load.BodyTypeId is null && load.TrailerTypeId is null && string.IsNullOrWhiteSpace(load.CustomTruckSpecification))))
        {
            return new DomainError("TransportRequests.Loads.FixedPriceRequiresTruckAndAmount", ErrorKind.Unprocessable);
        }

        return null;
    }

    private async Task RollbackOrphanedCycleSafeAsync(
        Guid publishingCycleId,
        Guid loadId,
        Guid actorUserId,
        string reasonCode,
        string reasonNotes,
        CancellationToken ct)
    {
        try
        {
            var abortRes = await cycleGateway.AbortOrphanedPublishCycleAsync(
                publishingCycleId,
                actorUserId,
                reasonCode,
                reasonNotes,
                ct);
            if (!abortRes.IsSuccess)
            {
                logger?.LogCritical(
                    "ORPHANED_PUBLISH_CYCLE_ROLLBACK_FAILED: Cycle {CycleId} for Load {LoadId} could not be rolled back ({ErrorCode}).",
                    publishingCycleId,
                    loadId,
                    abortRes.Error?.Code ?? "UNKNOWN");
            }
        }
        catch (Exception abortEx) when (abortEx is not OperationCanceledException)
        {
            logger?.LogCritical(
                abortEx,
                "ORPHANED_PUBLISH_CYCLE_ROLLBACK_FAILED: Exception rolling back Cycle {CycleId} for Load {LoadId}.",
                publishingCycleId,
                loadId);
        }
    }
}
