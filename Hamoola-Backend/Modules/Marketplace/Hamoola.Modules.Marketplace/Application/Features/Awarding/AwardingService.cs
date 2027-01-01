using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Eligibility;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Application.Features.Outbox;
using Hamoola.Modules.Marketplace.Domain.Awarding;
using Hamoola.Modules.Marketplace.Domain.Outbox;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Marketplace.Application.Features.Awarding;

/// <summary>
/// Orchestrates instant-funded load awarding (<c>BidAcceptance</c> and <c>InstantBook</c>),
/// coordinating 100% escrow holds via <see cref="IFinanceEscrowGateway"/> and compensating on failure.
/// </summary>
internal sealed class AwardingService(
    IMarketplaceDbContext db,
    ICurrentActorContext actor,
    IFinanceEscrowGateway escrowGateway,
    ITransportLoadOperationsGateway transportGateway,
    IProviderEligibilityGate eligibilityGate,
    INetworkMembershipReader networkMembershipReader,
    TimeProvider timeProvider,
    ISecurityDepositEligibilityReader securityDepositReader,
    IGovernancePolicyReader? governanceReader = null,
    ILogger<AwardingService>? logger = null,
    ICatalogDisplayReader? catalogDisplay = null,
    IAccountDisplayReader? accountDisplay = null,
    INotificationPublisher? notifications = null,
    ICapacityCommitmentGuard? capacityGuard = null)
{
    public async Task<Result<LoadAwardDto>> AcceptBidAsync(
        Guid publishingCycleId,
        Guid bidId,
        AcceptBidRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue || !actor.AccountId.HasValue
            || !actor.IsInAnyRole(HamoolaActorRoles.ShipperOwner, HamoolaActorRoles.PartnerDispatcher))
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var actorUserId = actor.ActorUserId.Value;
        var actorAccountId = actor.AccountId.Value;

        var idempotencyKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
            ? $"accept-bid:{publishingCycleId:N}:{bidId:N}"
            : request.IdempotencyKey.Trim();

        var existingAward = await db.LoadAwards
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.AwardedByActorUserId == actorUserId && x.IdempotencyKey == idempotencyKey, ct);
        if (existingAward is not null)
        {
            return Result<LoadAwardDto>.Success(MapAward(existingAward));
        }

        var cycle = await db.LoadPublishingCycles
            .FirstOrDefaultAsync(x => x.PublishingCycleId == publishingCycleId, ct);
        if (cycle is null)
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        if (cycle.OwnerAccountId != actorAccountId)
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (cycle.PricingMode != "OpenBidding")
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.Awards.OpenBiddingOnly", ErrorKind.Unprocessable));
        }

        var hasActiveAward = await db.LoadAwards
            .AnyAsync(x => x.LoadId == cycle.LoadId && x.AwardStatus == "ActiveEscrowFunded", ct);
        if (hasActiveAward)
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.Awards.AlreadyAwarded", ErrorKind.Conflict));
        }

        var bid = await db.Bids
            .FirstOrDefaultAsync(x => x.BidId == bidId && x.PublishingCycleId == publishingCycleId, ct);
        if (bid is null)
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.Bids.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var depositErr = await SecurityDepositEligibilityGuard.CheckProviderEligibilityAsync(
            securityDepositReader,
            bid.BidderAccountId,
            bid.BidderType,
            bid.LoadCurrency,
            nowUtc,
            isShipperFacingAction: true,
            logger,
            ct);
        if (depositErr is not null)
        {
            return Result<LoadAwardDto>.Failure(depositErr);
        }

        var acceptSnapMeta = await db.LoadPublishingSnapshots
            .AsNoTracking()
            .Where(s => s.PublishingCycleId == publishingCycleId)
            .Select(s => new { s.PublicLoadNumber, s.PickupWindowStartUtc, s.DeliveryDeadlineUtc })
            .FirstOrDefaultAsync(ct);

        if (capacityGuard is not null)
        {
            var capPreCheck = await capacityGuard.CheckAvailabilityForAwardAsync(
                bid.BidderAccountId,
                bid.BidderType,
                bid.ProposedVehicleId,
                acceptSnapMeta?.PickupWindowStartUtc ?? nowUtc,
                acceptSnapMeta?.DeliveryDeadlineUtc,
                isShipperFacingAction: true,
                excludeAwardId: null,
                ct: ct);
            if (!capPreCheck.IsSuccess)
            {
                return Result<LoadAwardDto>.Failure(capPreCheck.Error!);
            }
        }

        var cycleAwardRes = cycle.MarkAwarded(request.ExpectedCycleVersion, nowUtc);
        if (!cycleAwardRes.IsSuccess)
        {
            return Result<LoadAwardDto>.Failure(cycleAwardRes.Error!);
        }

        var acceptBidRes = bid.AcceptForAward(request.ExpectedBidVersion, actorUserId, nowUtc);
        if (!acceptBidRes.IsSuccess)
        {
            return Result<LoadAwardDto>.Failure(acceptBidRes.Error!);
        }

        var awardId = Guid.CreateVersion7();
        var ownerFee = decimal.Round(bid.OfferedAmount * cycle.OwnerCommissionRateSnapshot, 2, MidpointRounding.AwayFromZero);
        var providerCommission = decimal.Round(bid.OfferedAmount * cycle.ProviderCommissionRateSnapshot, 2, MidpointRounding.AwayFromZero);

        var escrowRes = await escrowGateway.ExecuteAwardEscrowHoldAsync(new ExecuteAwardEscrowHoldCommand(
            LoadId: cycle.LoadId,
            PublishingCycleId: cycle.PublishingCycleId,
            LoadAwardId: awardId,
            OwnerAccountId: cycle.OwnerAccountId,
            ConfirmedByActorUserId: actorUserId,
            CurrencyCode: bid.LoadCurrency,
            FreightAmount: bid.OfferedAmount,
            OwnerFeeAmount: ownerFee,
            ProviderCommissionAmount: providerCommission,
            SettingsSnapshotVersion: cycle.SettingsVersionSnapshot,
            OwnerCommissionRateSnapshot: cycle.OwnerCommissionRateSnapshot,
            ProviderCommissionRateSnapshot: cycle.ProviderCommissionRateSnapshot,
            ExistingPreHoldOperationId: null,
            IdempotencyKey: idempotencyKey), ct);

        if (!escrowRes.IsSuccess)
        {
            return Result<LoadAwardDto>.Failure(escrowRes.Error!);
        }

        var commitmentJson = JsonSerializer.Serialize(new
        {
            awardSource = "BidAcceptance",
            publishingCycleId = cycle.PublishingCycleId,
            winningBidId = bid.BidId,
            agreedFreightAmount = bid.OfferedAmount,
            loadCurrency = bid.LoadCurrency,
            awardedAtUtc = nowUtc,
        });

        var awardRes = LoadAward.CreateActiveFunded(
            awardId: awardId,
            loadId: cycle.LoadId,
            publishingCycleId: cycle.PublishingCycleId,
            awardSource: "BidAcceptance",
            winningBidId: bid.BidId,
            ownerAccountId: cycle.OwnerAccountId,
            awardedByActorUserId: actorUserId,
            winningProviderAccountId: bid.BidderAccountId,
            winningProviderType: bid.BidderType,
            winningVehicleId: bid.ProposedVehicleId,
            agreedFreightAmount: bid.OfferedAmount,
            loadCurrency: bid.LoadCurrency,
            settingsVersionSnapshot: cycle.SettingsVersionSnapshot,
            ownerCommissionRateSnapshot: cycle.OwnerCommissionRateSnapshot,
            providerCommissionRateSnapshot: cycle.ProviderCommissionRateSnapshot,
            escrowOperationId: escrowRes.Value!.EscrowOperationId,
            escrowFundedAtUtc: escrowRes.Value.HeldAtUtc,
            operationalCommitmentSnapshotJson: commitmentJson,
            idempotencyKey: idempotencyKey,
            nowUtc: nowUtc);

        if (!awardRes.IsSuccess)
        {
            await escrowGateway.TriggerEscrowCompensationAsync(new TriggerEscrowCompensationCommand(
                escrowRes.Value!.EscrowOperationId,
                actorUserId,
                awardRes.Error!.Code,
                "LoadAward domain validation failed after escrow hold."), ct);
            return Result<LoadAwardDto>.Failure(awardRes.Error!);
        }

        // Auto-reject all other competing pending bids in the same cycle.
        var competingBids = await db.Bids
            .Where(x => x.PublishingCycleId == publishingCycleId && x.BidId != bid.BidId && x.BidStatus == "Pending")
            .ToListAsync(ct);
        foreach (var other in competingBids)
        {
            other.MarkRejectedByAnotherAward(actorUserId, nowUtc);
        }

        var acceptSyncCommand = new AdminLoadStatusSyncCommand(
            LoadId: cycle.LoadId,
            TargetLoadStatus: "EscrowFunded",
            ExpectedDraftVersion: null,
            ActorUserId: actorUserId,
            ActorRole: actor.ActorRole ?? HamoolaActorRoles.ShipperOwner,
            ReasonCode: "BID_ACCEPTED_ESCROW_FUNDED",
            ReasonNotes: $"Bid {bid.BidId} accepted and escrow {escrowRes.Value!.EscrowOperationId} funded.");

        var acceptOutbox = MarketplaceOutboxMessage.CreatePending(
            MarketplaceOutboxDispatcher.LoadStatusSyncEventType,
            "LoadAward",
            awardRes.Value!.AwardId,
            JsonSerializer.Serialize(new LoadStatusSyncOutboxPayload(
                acceptSyncCommand.LoadId,
                acceptSyncCommand.TargetLoadStatus,
                acceptSyncCommand.ActorUserId,
                acceptSyncCommand.ActorRole,
                acceptSyncCommand.ReasonCode,
                acceptSyncCommand.ReasonNotes)),
            nowUtc,
            idempotencyKey: $"award-sync:{awardRes.Value!.AwardId:N}");

        if (capacityGuard is not null)
        {
            var commitCapRes = await capacityGuard.CommitForFundedAwardAsync(
                new CapacityCommitOnAwardRequest(
                    AwardId: awardRes.Value!.AwardId,
                    LoadId: cycle.LoadId,
                    EscrowOperationId: escrowRes.Value!.EscrowOperationId,
                    OwnerAccountId: cycle.OwnerAccountId,
                    ProviderAccountId: bid.BidderAccountId,
                    ProviderType: bid.BidderType,
                    PublicLoadNumber: acceptSnapMeta?.PublicLoadNumber ?? cycle.LoadId.ToString("N")[..12],
                    VehicleId: bid.ProposedVehicleId,
                    PickupWindowStartUtc: acceptSnapMeta?.PickupWindowStartUtc,
                    DeliveryDeadlineUtc: acceptSnapMeta?.DeliveryDeadlineUtc,
                    AwardedAtUtc: nowUtc,
                    IsShipperFacingAction: true),
                ct);
            if (!commitCapRes.IsSuccess)
            {
                await escrowGateway.TriggerEscrowCompensationAsync(new TriggerEscrowCompensationCommand(
                    escrowRes.Value!.EscrowOperationId,
                    actorUserId,
                    commitCapRes.Error!.Code,
                    "Capacity conflict detected under lock after escrow hold; triggering automatic compensation."), ct);
                return Result<LoadAwardDto>.Failure(commitCapRes.Error!);
            }
        }

        db.LoadAwards.Add(awardRes.Value!);
        db.OutboxMessages.Add(acceptOutbox);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (Exception)
        {
            if (capacityGuard is not null)
            {
                await capacityGuard.ReleaseForAwardAsync(
                    awardRes.Value!.AwardId,
                    "ReleasedByAdmin",
                    "Award persistence conflict rollback.",
                    timeProvider.GetUtcNow(),
                    ct);
            }

            await escrowGateway.TriggerEscrowCompensationAsync(new TriggerEscrowCompensationCommand(
                escrowRes.Value!.EscrowOperationId,
                actorUserId,
                "AWARD_PERSISTENCE_CONFLICT",
                "Failed to persist LoadAward after escrow hold; triggering automatic compensation."), ct);
            return Result<LoadAwardDto>.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (await SyncAwardedLoadStatusWithRetryAsync(
            awardId: awardRes.Value!.AwardId,
            escrowOperationId: escrowRes.Value!.EscrowOperationId,
            command: acceptSyncCommand,
            ct: ct))
        {
            acceptOutbox.MarkPublished(timeProvider.GetUtcNow());
            await db.SaveChangesAsync(ct);
        }

        if (notifications is not null)
        {
            var award = awardRes.Value!;
            var batch = new List<NotificationPublishRequest>
            {
                new(
                    PortalScope: NotificationPortalScopes.PartnerWeb,
                    RecipientAccountId: award.WinningProviderAccountId,
                    RecipientStaffId: null,
                    TargetStaffRole: null,
                    Category: NotificationCategories.Marketplace,
                    Severity: NotificationSeverities.Success,
                    EventCode: "Marketplace.BidAccepted",
                    TitleAr: "تم قبول عرضك وإسناد الحمولة",
                    TitleEn: "Your Bid Was Accepted & Awarded",
                    BodyAr: "مبروك! تم تأكيد إسناد الحمولة وحجز أجرة النقل بالكامل. يرجى تكليف السائق والمركبة لبدء التنفيذ.",
                    BodyEn: "Congratulations! The load award is funded and confirmed. Assign a driver and vehicle to begin dispatch.",
                    ActionRoute: $"/execution/{award.LoadId}",
                    EntityType: "Award",
                    EntityId: award.AwardId,
                    DedupeKey: $"bid-accepted:{award.AwardId:N}:{award.WinningProviderAccountId:N}"),
            };

            foreach (var other in competingBids)
            {
                batch.Add(new NotificationPublishRequest(
                    PortalScope: NotificationPortalScopes.PartnerWeb,
                    RecipientAccountId: other.BidderAccountId,
                    RecipientStaffId: null,
                    TargetStaffRole: null,
                    Category: NotificationCategories.Marketplace,
                    Severity: NotificationSeverities.Info,
                    EventCode: "Marketplace.BidNotSelected",
                    TitleAr: "تم إسناد الحمولة لناقل آخر",
                    TitleEn: "Load Awarded to Another Carrier",
                    BodyAr: "تم إغلاق دورة المزايدة على إحدى الحمولات التي قدمت عليها عرضاً. تصفح حمولات أخرى متاحة في السوق.",
                    BodyEn: "Bidding closed on a load you bid on. Browse other available loads in the marketplace.",
                    ActionRoute: "/marketplace/my-bids",
                    EntityType: "Bid",
                    EntityId: other.BidId,
                    DedupeKey: $"bid-not-selected:{award.AwardId:N}:{other.BidId:N}"));
            }

            await notifications.PublishBatchAsync(batch, ct);
        }

        return Result<LoadAwardDto>.Success(MapAward(awardRes.Value!));
    }

    public async Task<Result<bool>> RejectBidByOwnerAsync(
        Guid publishingCycleId,
        Guid bidId,
        RejectBidRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue || !actor.AccountId.HasValue
            || !actor.IsInAnyRole(HamoolaActorRoles.ShipperOwner, HamoolaActorRoles.PartnerDispatcher))
        {
            return Result<bool>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var cycle = await db.LoadPublishingCycles
            .FirstOrDefaultAsync(x => x.PublishingCycleId == publishingCycleId, ct);
        if (cycle is null)
        {
            return Result<bool>.Failure(new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        if (cycle.OwnerAccountId != actor.AccountId.Value)
        {
            return Result<bool>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (cycle.PricingMode != "OpenBidding")
        {
            return Result<bool>.Failure(new DomainError("Marketplace.Awards.OpenBiddingOnly", ErrorKind.Unprocessable));
        }

        if (cycle.CycleStatus != "Published")
        {
            return Result<bool>.Failure(new DomainError("Marketplace.Bids.CycleNotOpen", ErrorKind.Conflict));
        }

        var hasActiveAward = await db.LoadAwards
            .AsNoTracking()
            .AnyAsync(x => x.LoadId == cycle.LoadId && x.AwardStatus == "ActiveEscrowFunded", ct);
        if (hasActiveAward)
        {
            return Result<bool>.Failure(new DomainError("Marketplace.Awards.AlreadyAwarded", ErrorKind.Conflict));
        }

        var bid = await db.Bids
            .FirstOrDefaultAsync(x => x.BidId == bidId && x.PublishingCycleId == publishingCycleId, ct);
        if (bid is null)
        {
            return Result<bool>.Failure(new DomainError("Marketplace.Bids.NotFound", ErrorKind.NotFound));
        }

        var rejectRes = bid.RejectByOwner(
            request.ExpectedBidVersion,
            actor.ActorUserId.Value,
            request.RejectionReason,
            timeProvider.GetUtcNow());
        if (!rejectRes.IsSuccess)
        {
            return Result<bool>.Failure(rejectRes.Error!);
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<bool>.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (notifications is not null)
        {
            await notifications.PublishAsync(new NotificationPublishRequest(
                PortalScope: NotificationPortalScopes.PartnerWeb,
                RecipientAccountId: bid.BidderAccountId,
                RecipientStaffId: null,
                TargetStaffRole: null,
                Category: NotificationCategories.Marketplace,
                Severity: NotificationSeverities.Info,
                EventCode: "Marketplace.BidRejected",
                TitleAr: "لم يتم قبول عرضك",
                TitleEn: "Bid Was Not Accepted",
                BodyAr: "رفض صاحب الحمولة عرضك المقدم. يمكنك مراجعة حالة عروضك وتقديم عروض على حمولات أخرى.",
                BodyEn: "The load owner declined your submitted bid. Review your bids or explore other marketplace loads.",
                ActionRoute: "/marketplace/my-bids",
                EntityType: "Bid",
                EntityId: bid.BidId,
                DedupeKey: $"bid-rejected:{bid.BidId:N}:v{bid.BidVersion}"), ct);
        }

        return Result<bool>.Success(true);
    }

    public async Task<Result<LoadAwardDto>> InstantBookAsync(
        Guid publishingCycleId,
        InstantBookRequest request,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue || !actor.AccountId.HasValue
            || !actor.IsInAnyRole(HamoolaActorRoles.PartnerDispatcher, HamoolaActorRoles.IndependentDriver))
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var actorUserId = actor.ActorUserId.Value;
        var actorAccountId = actor.AccountId.Value;

        var idempotencyKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
            ? $"instant-book:{publishingCycleId:N}:{actorAccountId:N}"
            : request.IdempotencyKey.Trim();

        var existingAward = await db.LoadAwards
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.AwardedByActorUserId == actorUserId && x.IdempotencyKey == idempotencyKey, ct);
        if (existingAward is not null)
        {
            return Result<LoadAwardDto>.Success(MapAward(existingAward));
        }

        var cycle = await db.LoadPublishingCycles
            .FirstOrDefaultAsync(x => x.PublishingCycleId == publishingCycleId, ct);
        if (cycle is null)
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        if (cycle.PricingMode != "FixedPriceInstantBook")
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.Awards.InstantBookOnly", ErrorKind.Unprocessable));
        }

        if (cycle.OwnerAccountId == actorAccountId)
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.Awards.CannotBookOwnLoad", ErrorKind.Forbidden));
        }

        var nowUtc = timeProvider.GetUtcNow();
        cycle.TryTransitionPhaseToOpenMarketIfDue(nowUtc);

        var providerType = actor.IsInRole(HamoolaActorRoles.IndependentDriver) ? "IndependentDriver" : "TransportPartner";
        var vehicleId = providerType == "IndependentDriver" ? request.VehicleId : null;

        if (governanceReader is not null)
        {
            var gov = await governanceReader.GetPublishingContextAsync(ct);
            var actorPolicy = gov.ActorPolicies.FirstOrDefault(a => a.ActorRoleCode == providerType);
            if (actorPolicy is null || !actorPolicy.IsActive || !actorPolicy.CanInstantBook)
            {
                return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.Awards.InstantBookNotAllowed", ErrorKind.Forbidden));
            }
        }

        var eligibility = await eligibilityGate.EnsureCanSubmitBidAsync(
            actorUserId,
            actorAccountId,
            providerType,
            vehicleId,
            cycle.DistributionScope,
            cycle.CurrentDistributionPhase,
            cycle.NetworkOwnerAccountId,
            ct);
        if (!eligibility.IsSuccess)
        {
            return Result<LoadAwardDto>.Failure(eligibility.Error!);
        }

        if (cycle.CurrentDistributionPhase == "PrivateNetwork")
        {
            var isMember = cycle.NetworkOwnerAccountId.HasValue
                && await networkMembershipReader.IsNetworkMemberAsync(actorAccountId, cycle.NetworkOwnerAccountId.Value, ct);
            if (!isMember)
            {
                return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.PrivateNetwork.AccessDenied", ErrorKind.Forbidden));
            }
        }

        var snapshot = await db.LoadPublishingSnapshots
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.PublishingCycleId == publishingCycleId, ct);
        if (snapshot is null || !snapshot.FreightPriceAmount.HasValue || snapshot.FreightPriceAmount.Value <= 0m)
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.Awards.FixedPriceMissing", ErrorKind.Unprocessable));
        }

        var depositErr = await SecurityDepositEligibilityGuard.CheckProviderEligibilityAsync(
            securityDepositReader,
            actorAccountId,
            providerType,
            snapshot.LoadCurrency,
            nowUtc,
            isShipperFacingAction: false,
            logger,
            ct);
        if (depositErr is not null)
        {
            return Result<LoadAwardDto>.Failure(depositErr);
        }

        var itemTypeIds = DisclosurePolicyEvaluator.ReadCargoItemTypeIds(snapshot.SnapshotPayload);
        var handlingIds = DisclosurePolicyEvaluator.ReadHandlingRequirementIds(snapshot.SnapshotPayload);
        var isCategoryRestricted = false;
        IReadOnlyCollection<Guid> restrictedItemIds = [];
        if (catalogDisplay is not null)
        {
            var labels = await catalogDisplay.GetPublicLabelsAsync(new CatalogDisplayLookupRequest(
                [], [], [], [snapshot.PrimaryCargoCategoryId], [], [], [], [], null, null, itemTypeIds), ct);
            isCategoryRestricted = labels.RestrictedOrHazardousCargoCategoryIds?.Contains(snapshot.PrimaryCargoCategoryId) ?? false;
            restrictedItemIds = labels.RestrictedOrHazardousCargoItemTypeIds is null
                ? []
                : itemTypeIds.Where(id => labels.RestrictedOrHazardousCargoItemTypeIds.Contains(id)).ToArray();
        }

        var disclosure = DisclosurePolicyEvaluator.Evaluate(
            snapshot.LoadId,
            cycle.PublishingCycleId,
            snapshot.PrimaryCargoCategoryId,
            isCategoryRestricted,
            itemTypeIds,
            restrictedItemIds,
            snapshot.RequiresSpecialPermit,
            handlingIds,
            snapshot.RequiredTempMinC,
            snapshot.RequiredTempMaxC,
            DisclosurePolicyEvaluator.CountCargoPhotos(snapshot.SnapshotPayload),
            cycle.PricingMode,
            hasAnyItemizedDeclaration: DisclosurePolicyEvaluator.CountItems(snapshot.SnapshotPayload) > 0);

        if (disclosure.InstantBookBlockedForReview)
        {
            return Result<LoadAwardDto>.Failure(
                new DomainError(disclosure.InstantBookBlockReasonCode ?? "Marketplace.Awards.RestrictedLoadRequiresReview", ErrorKind.Unprocessable));
        }

        if (disclosure.RequiresDisclosureAcknowledgement)
        {
            if (!request.DisclosureAcknowledged)
            {
                return Result<LoadAwardDto>.Failure(
                    new DomainError("Marketplace.Disclosure.AcknowledgementRequired", ErrorKind.Unprocessable));
            }

            if (string.IsNullOrWhiteSpace(request.DisclosureSnapshotHash))
            {
                return Result<LoadAwardDto>.Failure(
                    new DomainError("Marketplace.Disclosure.SnapshotHashRequired", ErrorKind.Unprocessable));
            }

            if (!string.Equals(request.DisclosureSnapshotHash.Trim(), disclosure.DisclosureSnapshotHash, StringComparison.OrdinalIgnoreCase))
            {
                return Result<LoadAwardDto>.Failure(
                    new DomainError("Marketplace.Disclosure.SnapshotMismatch", ErrorKind.Conflict));
            }
        }

        var hasActiveAward = await db.LoadAwards
            .AnyAsync(x => x.LoadId == cycle.LoadId && x.AwardStatus == "ActiveEscrowFunded", ct);
        if (hasActiveAward)
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.Awards.AlreadyAwarded", ErrorKind.Conflict));
        }

        if (capacityGuard is not null)
        {
            var capPreCheck = await capacityGuard.CheckAvailabilityForAwardAsync(
                actorAccountId,
                providerType,
                vehicleId,
                snapshot.PickupWindowStartUtc,
                snapshot.DeliveryDeadlineUtc,
                isShipperFacingAction: false,
                excludeAwardId: null,
                ct: ct);
            if (!capPreCheck.IsSuccess)
            {
                return Result<LoadAwardDto>.Failure(capPreCheck.Error!);
            }
        }

        var cycleAwardRes = cycle.MarkAwarded(request.ExpectedCycleVersion, nowUtc);
        if (!cycleAwardRes.IsSuccess)
        {
            return Result<LoadAwardDto>.Failure(cycleAwardRes.Error!);
        }

        var awardId = Guid.CreateVersion7();
        var freight = snapshot.FreightPriceAmount.Value;
        var ownerFee = decimal.Round(freight * cycle.OwnerCommissionRateSnapshot, 2, MidpointRounding.AwayFromZero);
        var providerCommission = decimal.Round(freight * cycle.ProviderCommissionRateSnapshot, 2, MidpointRounding.AwayFromZero);

        var escrowRes = await escrowGateway.ExecuteAwardEscrowHoldAsync(new ExecuteAwardEscrowHoldCommand(
            LoadId: cycle.LoadId,
            PublishingCycleId: cycle.PublishingCycleId,
            LoadAwardId: awardId,
            OwnerAccountId: cycle.OwnerAccountId,
            ConfirmedByActorUserId: actorUserId,
            CurrencyCode: snapshot.LoadCurrency,
            FreightAmount: freight,
            OwnerFeeAmount: ownerFee,
            ProviderCommissionAmount: providerCommission,
            SettingsSnapshotVersion: cycle.SettingsVersionSnapshot,
            OwnerCommissionRateSnapshot: cycle.OwnerCommissionRateSnapshot,
            ProviderCommissionRateSnapshot: cycle.ProviderCommissionRateSnapshot,
            ExistingPreHoldOperationId: cycle.PreHoldOperationId,
            IdempotencyKey: idempotencyKey), ct);

        if (!escrowRes.IsSuccess)
        {
            return Result<LoadAwardDto>.Failure(escrowRes.Error!);
        }

        var commitmentJson = JsonSerializer.Serialize(new
        {
            awardSource = "InstantBook",
            publishingCycleId = cycle.PublishingCycleId,
            agreedFreightAmount = freight,
            loadCurrency = snapshot.LoadCurrency,
            awardedAtUtc = nowUtc,
        });

        var awardRes = LoadAward.CreateActiveFunded(
            awardId: awardId,
            loadId: cycle.LoadId,
            publishingCycleId: cycle.PublishingCycleId,
            awardSource: "InstantBook",
            winningBidId: null,
            ownerAccountId: cycle.OwnerAccountId,
            awardedByActorUserId: actorUserId,
            winningProviderAccountId: actorAccountId,
            winningProviderType: providerType,
            winningVehicleId: vehicleId,
            agreedFreightAmount: freight,
            loadCurrency: snapshot.LoadCurrency,
            settingsVersionSnapshot: cycle.SettingsVersionSnapshot,
            ownerCommissionRateSnapshot: cycle.OwnerCommissionRateSnapshot,
            providerCommissionRateSnapshot: cycle.ProviderCommissionRateSnapshot,
            escrowOperationId: escrowRes.Value!.EscrowOperationId,
            escrowFundedAtUtc: escrowRes.Value.HeldAtUtc,
            operationalCommitmentSnapshotJson: commitmentJson,
            idempotencyKey: idempotencyKey,
            nowUtc: nowUtc,
            disclosureAcknowledged: disclosure.RequiresDisclosureAcknowledgement && request.DisclosureAcknowledged,
            disclosureSnapshotHash: disclosure.RequiresDisclosureAcknowledgement ? disclosure.DisclosureSnapshotHash : null);

        if (!awardRes.IsSuccess)
        {
            await escrowGateway.TriggerEscrowCompensationAsync(new TriggerEscrowCompensationCommand(
                escrowRes.Value!.EscrowOperationId,
                actorUserId,
                awardRes.Error!.Code,
                "InstantBook LoadAward validation failed after escrow hold."), ct);
            return Result<LoadAwardDto>.Failure(awardRes.Error!);
        }

        var instantSyncCommand = new AdminLoadStatusSyncCommand(
            LoadId: cycle.LoadId,
            TargetLoadStatus: "EscrowFunded",
            ExpectedDraftVersion: null,
            ActorUserId: actorUserId,
            ActorRole: actor.ActorRole ?? providerType,
            ReasonCode: "INSTANT_BOOK_ESCROW_FUNDED",
            ReasonNotes: $"InstantBook confirmed by {actorAccountId} with escrow {escrowRes.Value!.EscrowOperationId}.");

        var instantOutbox = MarketplaceOutboxMessage.CreatePending(
            MarketplaceOutboxDispatcher.LoadStatusSyncEventType,
            "LoadAward",
            awardRes.Value!.AwardId,
            JsonSerializer.Serialize(new LoadStatusSyncOutboxPayload(
                instantSyncCommand.LoadId,
                instantSyncCommand.TargetLoadStatus,
                instantSyncCommand.ActorUserId,
                instantSyncCommand.ActorRole,
                instantSyncCommand.ReasonCode,
                instantSyncCommand.ReasonNotes)),
            nowUtc,
            idempotencyKey: $"award-sync:{awardRes.Value!.AwardId:N}");

        if (capacityGuard is not null)
        {
            var commitCapRes = await capacityGuard.CommitForFundedAwardAsync(
                new CapacityCommitOnAwardRequest(
                    AwardId: awardRes.Value!.AwardId,
                    LoadId: cycle.LoadId,
                    EscrowOperationId: escrowRes.Value!.EscrowOperationId,
                    OwnerAccountId: cycle.OwnerAccountId,
                    ProviderAccountId: actorAccountId,
                    ProviderType: providerType,
                    PublicLoadNumber: snapshot.PublicLoadNumber,
                    VehicleId: vehicleId,
                    PickupWindowStartUtc: snapshot.PickupWindowStartUtc,
                    DeliveryDeadlineUtc: snapshot.DeliveryDeadlineUtc,
                    AwardedAtUtc: nowUtc,
                    IsShipperFacingAction: false),
                ct);
            if (!commitCapRes.IsSuccess)
            {
                await escrowGateway.TriggerEscrowCompensationAsync(new TriggerEscrowCompensationCommand(
                    escrowRes.Value!.EscrowOperationId,
                    actorUserId,
                    commitCapRes.Error!.Code,
                    "InstantBook capacity conflict detected under lock after escrow hold."), ct);
                return Result<LoadAwardDto>.Failure(commitCapRes.Error!);
            }
        }

        db.LoadAwards.Add(awardRes.Value!);
        db.OutboxMessages.Add(instantOutbox);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (Exception)
        {
            if (capacityGuard is not null)
            {
                await capacityGuard.ReleaseForAwardAsync(
                    awardRes.Value!.AwardId,
                    "ReleasedByAdmin",
                    "InstantBook persistence conflict rollback.",
                    timeProvider.GetUtcNow(),
                    ct);
            }

            await escrowGateway.TriggerEscrowCompensationAsync(new TriggerEscrowCompensationCommand(
                escrowRes.Value!.EscrowOperationId,
                actorUserId,
                "INSTANT_BOOK_CONFLICT",
                "Failed to persist InstantBook LoadAward after escrow hold."), ct);
            return Result<LoadAwardDto>.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (await SyncAwardedLoadStatusWithRetryAsync(
            awardId: awardRes.Value!.AwardId,
            escrowOperationId: escrowRes.Value!.EscrowOperationId,
            command: instantSyncCommand,
            ct: ct))
        {
            instantOutbox.MarkPublished(timeProvider.GetUtcNow());
            await db.SaveChangesAsync(ct);
        }

        if (notifications is not null)
        {
            var award = awardRes.Value!;
            var loadSource = await db.LoadPublishingSnapshots.AsNoTracking()
                .Where(s => s.PublishingCycleId == award.PublishingCycleId)
                .Select(s => s.LoadSource)
                .FirstOrDefaultAsync(ct);
            var isOutbound = string.Equals(loadSource, "Outbound", StringComparison.OrdinalIgnoreCase);

            await notifications.PublishAsync(new NotificationPublishRequest(
                PortalScope: isOutbound ? NotificationPortalScopes.PartnerWeb : NotificationPortalScopes.ShipperWeb,
                RecipientAccountId: award.OwnerAccountId,
                RecipientStaffId: null,
                TargetStaffRole: null,
                Category: NotificationCategories.Marketplace,
                Severity: NotificationSeverities.Success,
                EventCode: "Marketplace.InstantBookConfirmed",
                TitleAr: "تم الحجز الفوري لحمولتك",
                TitleEn: "Instant Book Confirmed on Your Load",
                BodyAr: "قام شريك نقل بحجز حمولتك فوراً وتم تثبيت أجرة النقل المحجوزة. يمكنك متابعة التعيين والتنفيذ الآن.",
                BodyEn: "A transport partner instant-booked your load and escrow is funded. Track dispatch and execution now.",
                ActionRoute: isOutbound ? $"/outbound-loads/{award.LoadId}" : $"/loads/active/{award.LoadId}",
                EntityType: "Award",
                EntityId: award.AwardId,
                DedupeKey: $"instant-book:{award.AwardId:N}:{award.OwnerAccountId:N}"), ct);
        }

        return Result<LoadAwardDto>.Success(MapAward(awardRes.Value!));
    }

    /// <summary>
    /// Synchronizes <c>TransportRequests</c> status to <c>EscrowFunded</c> with one immediate retry.
    /// Never blindly compensates a valid funded escrow on a transient status sync failure; instead
    /// records a high-severity structured error for operator reconciliation.
    /// </summary>
    internal async Task<bool> SyncAwardedLoadStatusWithRetryAsync(
        Guid awardId,
        Guid escrowOperationId,
        AdminLoadStatusSyncCommand command,
        CancellationToken ct)
    {
        for (var attempt = 1; attempt <= 2; attempt++)
        {
            try
            {
                var syncRes = await transportGateway.SyncLoadStatusAsync(command, ct);
                if (syncRes.IsSuccess)
                {
                    return true;
                }

                if (attempt == 2)
                {
                    logger?.LogError(
                        "MARKETPLACE_LOAD_STATUS_SYNC_FAILED: Failed to sync Load {LoadId} to {TargetStatus} after Award {AwardId} / Escrow {EscrowOperationId}. Error={ErrorCode}",
                        command.LoadId,
                        command.TargetLoadStatus,
                        awardId,
                        escrowOperationId,
                        syncRes.Error?.Code ?? "UNKNOWN");
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                if (attempt == 2)
                {
                    logger?.LogError(
                        ex,
                        "MARKETPLACE_LOAD_STATUS_SYNC_FAILED: Exception syncing Load {LoadId} to {TargetStatus} after Award {AwardId} / Escrow {EscrowOperationId}.",
                        command.LoadId,
                        command.TargetLoadStatus,
                        awardId,
                        escrowOperationId);
                }
            }
        }

        return false;
    }

    public async Task<Result<LoadAwardDto>> GetActiveAwardByLoadAsync(Guid loadId, CancellationToken ct = default)
    {
        var award = await db.LoadAwards
            .AsNoTracking()
            .OrderByDescending(x => x.AwardedAtUtc)
            .FirstOrDefaultAsync(x => x.LoadId == loadId, ct);

        if (award is null)
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Marketplace.Awards.NotFound", ErrorKind.NotFound));
        }

        var isAdmin = actor.IsInAnyRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.FinanceAdmin);
        if (!isAdmin && award.OwnerAccountId != actor.AccountId && award.WinningProviderAccountId != actor.AccountId)
        {
            return Result<LoadAwardDto>.Failure(new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var enriched = await EnrichAwardsAsync([award], ct);
        return Result<LoadAwardDto>.Success(enriched[0]);
    }

    public async Task<Result<OperationalLocationRevealDto>> GetOperationalLocationsByAwardAsync(
        Guid awardId,
        CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.ActorUserId.HasValue)
        {
            return Result<OperationalLocationRevealDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var award = await db.LoadAwards
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.AwardId == awardId, ct);

        if (award is null)
        {
            return Result<OperationalLocationRevealDto>.Failure(
                new DomainError("Marketplace.Awards.NotFound", ErrorKind.NotFound));
        }

        var isAdmin = actor.IsInAnyRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin);
        var callerAccountId = actor.AccountId;
        var isAuthorizedParty = isAdmin
            || (callerAccountId.HasValue && (award.OwnerAccountId == callerAccountId.Value || award.WinningProviderAccountId == callerAccountId.Value));

        if (!isAuthorizedParty)
        {
            return Result<OperationalLocationRevealDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (award.AwardStatus != "ActiveEscrowFunded")
        {
            return Result<OperationalLocationRevealDto>.Failure(
                new DomainError("Marketplace.Awards.RevealNotAllowed", ErrorKind.Forbidden));
        }

        var loadDetails = await transportGateway.GetOperationalLoadByIdAsync(award.LoadId, ct);
        if (loadDetails is null)
        {
            return Result<OperationalLocationRevealDto>.Failure(
                new DomainError("Marketplace.Operations.LoadNotFound", ErrorKind.NotFound));
        }

        var stops = (loadDetails.Stops ?? [])
            .OrderBy(s => s.SequenceOrder)
            .Select(s => new OperationalStopLocationDto(
                s.LocationType,
                s.SequenceOrder,
                s.FacilityName,
                s.AddressLine,
                s.LocationLandmarkNotes,
                s.Latitude,
                s.Longitude,
                s.CoordinatePrecision,
                s.ContactName,
                s.ContactPhone,
                s.WindowStartUtc,
                s.WindowEndUtc))
            .ToList();

        return Result<OperationalLocationRevealDto>.Success(
            new OperationalLocationRevealDto(
                award.AwardId,
                award.LoadId,
                award.AwardStatus,
                timeProvider.GetUtcNow(),
                stops));
    }

    public async Task<Result<(IReadOnlyList<LoadAwardDto> Items, PaginationMeta Meta)>> ListMyAwardsAsync(
        string? status,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 100);

        var query = db.LoadAwards.AsNoTracking();
        var isAdmin = actor.IsInAnyRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.FinanceAdmin);
        if (!isAdmin)
        {
            query = query.Where(x => x.OwnerAccountId == actor.AccountId || x.WinningProviderAccountId == actor.AccountId);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var trimmed = status.Trim();
            query = query.Where(x => x.AwardStatus == trimmed);
        }

        var total = await query.CountAsync(ct);
        var items = await query
            .OrderByDescending(x => x.AwardedAtUtc)
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .ToListAsync(ct);

        var enriched = await EnrichAwardsAsync(items, ct);
        return Result<(IReadOnlyList<LoadAwardDto>, PaginationMeta)>.Success(
            (enriched, new PaginationMeta(safePage, safeSize, total, (safePage * safeSize) < total)));
    }

    private async Task<IReadOnlyList<LoadAwardDto>> EnrichAwardsAsync(
        IReadOnlyList<LoadAward> awards,
        CancellationToken ct)
    {
        if (awards.Count == 0)
        {
            return [];
        }

        var awardIds = awards.Select(a => a.AwardId).Distinct().ToArray();
        var cycleIds = awards.Select(a => a.PublishingCycleId).Distinct().ToArray();
        var loadIds = awards.Select(a => a.LoadId).Distinct().ToArray();

        var snapshots = await db.LoadPublishingSnapshots
            .AsNoTracking()
            .Where(s => cycleIds.Contains(s.PublishingCycleId) || loadIds.Contains(s.LoadId))
            .OrderByDescending(s => s.CreatedAtUtc)
            .ToListAsync(ct);

        var snapByCycle = new Dictionary<Guid, Domain.Publishing.LoadPublishingSnapshot>();
        var snapByLoad = new Dictionary<Guid, Domain.Publishing.LoadPublishingSnapshot>();
        foreach (var snap in snapshots)
        {
            snapByCycle.TryAdd(snap.PublishingCycleId, snap);
            snapByLoad.TryAdd(snap.LoadId, snap);
        }

        var activeReversals = (await db.LoadReversalRequests
                .AsNoTracking()
                .Where(r => awardIds.Contains(r.AwardId) && LoadReversalRequest.ActiveStatuses.Contains(r.RequestStatus))
                .OrderByDescending(r => r.CreatedAtUtc)
                .ToListAsync(ct))
            .GroupBy(r => r.AwardId)
            .ToDictionary(g => g.Key, g => g.First());

        var activeDisputeStatuses = new[] { "OpenPendingAdminReview", "UnderInvestigation", "RecommendedForSuperAdmin" };
        var activeDisputes = (await db.LoadDisputes
                .AsNoTracking()
                .Where(d => awardIds.Contains(d.AwardId) && activeDisputeStatuses.Contains(d.DisputeStatus))
                .OrderByDescending(d => d.CreatedAtUtc)
                .ToListAsync(ct))
            .GroupBy(d => d.AwardId)
            .ToDictionary(g => g.Key, g => g.First());

        var accountIds = awards
            .SelectMany(a => new[] { a.OwnerAccountId, a.WinningProviderAccountId })
            .Distinct()
            .ToArray();
        var accounts = accountDisplay is not null && accountIds.Length > 0
            ? await accountDisplay.GetAccountSummariesAsync(accountIds, ct)
            : new Dictionary<Guid, AccountDisplaySummary>();

        PublicCatalogLabels? catalogLabels = null;
        if (catalogDisplay is not null && snapshots.Count > 0)
        {
            var regionIds = snapshots
                .SelectMany(s => new[] { s.OriginRegionId, s.DestinationRegionId })
                .Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToArray();
            var cityIds = snapshots
                .SelectMany(s => new[] { s.OriginCityId, s.DestinationCityId })
                .Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToArray();
            var hubIds = snapshots
                .SelectMany(s => new[] { s.OriginLogisticsHubId, s.DestinationLogisticsHubId })
                .Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToArray();
            var categoryIds = snapshots
                .Select(s => s.PrimaryCargoCategoryId)
                .Where(id => id != Guid.Empty).Distinct().ToArray();

            catalogLabels = await catalogDisplay.GetPublicLabelsAsync(
                new CatalogDisplayLookupRequest(regionIds, cityIds, hubIds, categoryIds, [], [], [], []),
                ct);
        }

        return awards.Select(a =>
        {
            if (!snapByCycle.TryGetValue(a.PublishingCycleId, out var snap))
            {
                snapByLoad.TryGetValue(a.LoadId, out snap);
            }

            activeReversals.TryGetValue(a.AwardId, out var reversal);
            activeDisputes.TryGetValue(a.AwardId, out var dispute);
            accounts.TryGetValue(a.WinningProviderAccountId, out var providerSummary);
            accounts.TryGetValue(a.OwnerAccountId, out var ownerSummary);

            string? originAr = null;
            string? originEn = null;
            string? destAr = null;
            string? destEn = null;
            string? cargoAr = null;
            string? cargoEn = null;

            if (snap is not null)
            {
                (originAr, originEn) = ResolveStopDisplay(snap.SnapshotPayload, "origin", snap.OriginLogisticsHubId, snap.OriginCityId, snap.OriginRegionId, catalogLabels);
                (destAr, destEn) = ResolveStopDisplay(snap.SnapshotPayload, "destination", snap.DestinationLogisticsHubId, snap.DestinationCityId, snap.DestinationRegionId, catalogLabels);

                if (catalogLabels is not null && catalogLabels.CargoCategories.TryGetValue(snap.PrimaryCargoCategoryId, out var cat))
                {
                    cargoAr = cat.Ar;
                    cargoEn = cat.En;
                }
                else if (!string.IsNullOrWhiteSpace(snap.CustomCargoCategoryName))
                {
                    cargoAr = snap.CustomCargoCategoryName;
                    cargoEn = snap.CustomCargoCategoryName;
                }
            }

            return MapAward(
                a,
                publicLoadNumber: snap?.PublicLoadNumber,
                originDisplayAr: originAr,
                originDisplayEn: originEn,
                destinationDisplayAr: destAr,
                destinationDisplayEn: destEn,
                cargoCategoryAr: cargoAr,
                cargoCategoryEn: cargoEn,
                estimatedTotalWeightKg: snap?.EstimatedTotalWeightKg,
                pickupWindowStartUtc: snap?.PickupWindowStartUtc,
                winningProviderDisplayName: providerSummary?.DisplayName,
                ownerDisplayName: ownerSummary?.DisplayName,
                activeReversal: reversal,
                activeDispute: dispute);
        }).ToList();
    }

    private static (string? Ar, string? En) ResolveStopDisplay(
        string? snapshotPayload,
        string stopKey,
        Guid? hubId,
        Guid? cityId,
        Guid? regionId,
        PublicCatalogLabels? labels)
    {
        if (labels is not null)
        {
            if (hubId.HasValue && labels.LogisticsHubs.TryGetValue(hubId.Value, out var hub))
            {
                return (hub.Ar, hub.En);
            }
            if (cityId.HasValue && labels.Cities.TryGetValue(cityId.Value, out var city))
            {
                return (city.Ar, city.En);
            }
            if (regionId.HasValue && labels.Regions.TryGetValue(regionId.Value, out var region))
            {
                return (region.Ar, region.En);
            }
        }

        if (string.IsNullOrWhiteSpace(snapshotPayload))
        {
            return (null, null);
        }

        try
        {
            using var doc = JsonDocument.Parse(snapshotPayload);
            if (!doc.RootElement.TryGetProperty(stopKey, out var loc) || loc.ValueKind != JsonValueKind.Object)
            {
                return (null, null);
            }

            static string? ReadStr(JsonElement el, string name)
                => el.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.String
                    ? p.GetString()
                    : null;

            var ar = ReadStr(loc, "publicDisplayNameAr")
                ?? ReadStr(loc, "hubNameAr")
                ?? ReadStr(loc, "cityNameAr")
                ?? ReadStr(loc, "customCityName")
                ?? ReadStr(loc, "regionNameAr");
            var en = ReadStr(loc, "publicDisplayNameEn")
                ?? ReadStr(loc, "hubNameEn")
                ?? ReadStr(loc, "cityNameEn")
                ?? ReadStr(loc, "customCityName")
                ?? ReadStr(loc, "regionNameEn");
            return (ar, en ?? ar);
        }
        catch
        {
            return (null, null);
        }
    }

    internal static LoadAwardDto MapAward(
        LoadAward x,
        string? publicLoadNumber = null,
        string? originDisplayAr = null,
        string? originDisplayEn = null,
        string? destinationDisplayAr = null,
        string? destinationDisplayEn = null,
        string? cargoCategoryAr = null,
        string? cargoCategoryEn = null,
        decimal? estimatedTotalWeightKg = null,
        DateTimeOffset? pickupWindowStartUtc = null,
        string? winningProviderDisplayName = null,
        string? ownerDisplayName = null,
        LoadReversalRequest? activeReversal = null,
        LoadDispute? activeDispute = null) => new(
        x.AwardId,
        x.LoadId,
        x.PublishingCycleId,
        x.AwardSource,
        x.WinningBidId,
        x.OwnerAccountId,
        x.WinningProviderAccountId,
        x.WinningProviderType,
        x.WinningVehicleId,
        x.AwardStatus,
        x.AgreedFreightAmount,
        x.LoadCurrency,
        x.OwnerFeeAmount,
        x.TotalOwnerEscrowAmount,
        x.EstimatedProviderCommissionAmount,
        x.EstimatedNetPayoutAmount,
        x.EscrowOperationId,
        x.EscrowFundedAtUtc,
        x.AwardedAtUtc,
        x.ExpiredOrCancelledAtUtc,
        x.CancellationReason,
        x.ReversalRequestId ?? activeReversal?.ReversalRequestId,
        x.CompletedAtUtc,
        x.AwardVersion,
        publicLoadNumber,
        originDisplayAr,
        originDisplayEn,
        destinationDisplayAr,
        destinationDisplayEn,
        cargoCategoryAr,
        cargoCategoryEn,
        estimatedTotalWeightKg,
        pickupWindowStartUtc,
        winningProviderDisplayName,
        ownerDisplayName,
        activeReversal?.ReversalRequestId,
        activeReversal?.RequestStatus,
        activeReversal?.RequestedByRole,
        activeReversal?.ReasonCode,
        activeReversal?.ReasonDetails,
        activeReversal?.RequestVersion,
        activeReversal?.ResponseDeadlineUtc,
        activeDispute?.DisputeId,
        activeDispute?.DisputeCode,
        activeDispute?.DisputeStatus);
}
