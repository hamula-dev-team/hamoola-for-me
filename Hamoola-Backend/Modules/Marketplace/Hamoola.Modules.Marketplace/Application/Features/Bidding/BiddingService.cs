using System.Text.Json;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Eligibility;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace Hamoola.Modules.Marketplace.Application.Features.Bidding;

/// <summary>
/// Manages OpenBidding submission, optimistic revision history, withdrawal, and bidder queries
/// using <see cref="ICurrentActorContext"/> and pluggable <see cref="IProviderEligibilityGate"/>.
/// </summary>
internal sealed class BiddingService(
    IMarketplaceDbContext db,
    ICurrentActorContext actor,
    IProviderEligibilityGate eligibilityGate,
    IGovernancePolicyReader governanceReader,
    IGeographyReferenceReader geoReader,
    TimeProvider timeProvider,
    ISecurityDepositEligibilityReader securityDepositReader,
    ICatalogDisplayReader? catalogDisplay = null,
    ILogger<BiddingService>? logger = null,
    INotificationPublisher? notifications = null)
{
    public async Task<Result<BidDto>> SubmitBidAsync(
        Guid publishingCycleId,
        SubmitBidRequest request,
        CancellationToken ct = default)
    {
        var bidderCheck = ResolveCarrierActor();
        if (!bidderCheck.IsSuccess)
        {
            return Result<BidDto>.Failure(bidderCheck.Error!);
        }

        var (actorUserId, bidderAccountId, bidderType) = bidderCheck.Value;

        if (!string.IsNullOrWhiteSpace(request.IdempotencyKey))
        {
            var idemCheck = await ResolveIdempotentBidAsync(
                bidderAccountId,
                publishingCycleId,
                request,
                ct);
            if (idemCheck is not null)
            {
                return idemCheck;
            }
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var actorPolicy = gov.ActorPolicies.FirstOrDefault(a => a.ActorRoleCode == bidderType);
        if (actorPolicy is null || !actorPolicy.IsActive || !actorPolicy.CanPlaceBids)
        {
            return Result<BidDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var cyclePreCheck = await db.LoadPublishingCycles
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.PublishingCycleId == publishingCycleId, ct);
        if (cyclePreCheck is null)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        if (cyclePreCheck.OwnerAccountId == bidderAccountId)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.OwnerCannotBidOnOwnLoad", ErrorKind.Forbidden));
        }

        if (cyclePreCheck.PricingMode != "OpenBidding")
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.CycleNotOpenBidding", ErrorKind.Unprocessable));
        }

        if (cyclePreCheck.CycleStatus == "Suspended")
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.CycleSuspended", ErrorKind.Conflict));
        }

        if (cyclePreCheck.CycleStatus != "Published")
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.CycleNotOpen", ErrorKind.Conflict));
        }

        var preNowUtc = timeProvider.GetUtcNow();
        if (cyclePreCheck.BiddingDeadlineUtc.HasValue && cyclePreCheck.BiddingDeadlineUtc.Value <= preNowUtc)
        {
            var cycleToExpire = await db.LoadPublishingCycles
                .FirstOrDefaultAsync(c => c.PublishingCycleId == publishingCycleId, ct);
            if (cycleToExpire is not null && cycleToExpire.ExpireIfPastDeadline(preNowUtc))
            {
                await db.SaveChangesAsync(ct);
            }

            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.BiddingDeadlineExpired", ErrorKind.Conflict));
        }

        if (!IsAudienceAllowedForBidder(cyclePreCheck.Audience, bidderType))
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.AudienceNotAllowed", ErrorKind.Forbidden));
        }

        var effectivePhase = cyclePreCheck.DistributionScope == "NetworkThenMarketplace"
            && cyclePreCheck.CurrentDistributionPhase == "PrivateNetwork"
            && cyclePreCheck.NetworkPhaseDeadlineUtc.HasValue
            && cyclePreCheck.NetworkPhaseDeadlineUtc.Value <= preNowUtc
                ? "OpenMarketplace"
                : cyclePreCheck.CurrentDistributionPhase;

        var eligibility = await eligibilityGate.EnsureCanSubmitBidAsync(
            actorUserId,
            bidderAccountId,
            bidderType,
            request.ProposedVehicleId,
            cyclePreCheck.DistributionScope,
            effectivePhase,
            cyclePreCheck.NetworkOwnerAccountId,
            ct);
        if (!eligibility.IsSuccess)
        {
            return Result<BidDto>.Failure(eligibility.Error!);
        }

        if (effectivePhase == "PrivateNetwork" && !eligibility.Value!.IsNetworkMemberAtSubmission)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.PrivateNetworkMembersOnly", ErrorKind.Forbidden));
        }

        var snapshot = await db.LoadPublishingSnapshots
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.PublishingCycleId == publishingCycleId, ct);
        if (snapshot is null)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        var disclosureResult = await ValidateDisclosureAcknowledgementAsync(
            cyclePreCheck,
            snapshot,
            request.DisclosureAcknowledged,
            request.DisclosureSnapshotHash,
            ct);
        if (!disclosureResult.IsSuccess)
        {
            return Result<BidDto>.Failure(disclosureResult.Error!);
        }

        var truckValidationErr = await ValidateTruckProposalAsync(
            snapshot,
            request.ProposedTruckTypeId,
            request.ProposedBodyTypeId,
            request.ProposedTrailerTypeId,
            ct);
        if (truckValidationErr is not null)
        {
            return Result<BidDto>.Failure(truckValidationErr);
        }

        var lockKey = $"marketplace:bid-cap:{bidderAccountId:N}";
        return await db.ExecuteWithAdvisoryLockAsync(
            lockKey,
            async innerCt =>
            {
                if (!string.IsNullOrWhiteSpace(request.IdempotencyKey))
                {
                    var lockedIdemCheck = await ResolveIdempotentBidAsync(
                        bidderAccountId,
                        publishingCycleId,
                        request,
                        innerCt);
                    if (lockedIdemCheck is not null)
                    {
                        return lockedIdemCheck;
                    }
                }

                var freshGov = await governanceReader.GetPublishingContextAsync(innerCt);
                var freshActorPolicy = freshGov.ActorPolicies.FirstOrDefault(a => a.ActorRoleCode == bidderType);
                if (freshActorPolicy is null || !freshActorPolicy.IsActive || !freshActorPolicy.CanPlaceBids)
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
                }

                var cycle = await db.LoadPublishingCycles
                    .FirstOrDefaultAsync(c => c.PublishingCycleId == publishingCycleId, innerCt);
                if (cycle is null)
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
                }

                if (cycle.OwnerAccountId == bidderAccountId)
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Bids.OwnerCannotBidOnOwnLoad", ErrorKind.Forbidden));
                }

                if (cycle.PricingMode != "OpenBidding")
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Bids.CycleNotOpenBidding", ErrorKind.Unprocessable));
                }

                if (cycle.CycleStatus == "Suspended")
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Bids.CycleSuspended", ErrorKind.Conflict));
                }

                if (cycle.CycleStatus != "Published")
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Bids.CycleNotOpen", ErrorKind.Conflict));
                }

                var nowUtc = timeProvider.GetUtcNow();
                if (cycle.BiddingDeadlineUtc.HasValue && cycle.BiddingDeadlineUtc.Value <= nowUtc)
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Bids.BiddingDeadlineExpired", ErrorKind.Conflict));
                }

                if (!IsAudienceAllowedForBidder(cycle.Audience, bidderType))
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Bids.AudienceNotAllowed", ErrorKind.Forbidden));
                }

                cycle.TryTransitionPhaseToOpenMarketIfDue(nowUtc);

                // Re-verify provider eligibility, employee/account status, vehicle validity, and
                // private network membership inside the lock to eliminate TOCTOU races while waiting.
                var freshEligibility = await eligibilityGate.EnsureCanSubmitBidAsync(
                    actorUserId,
                    bidderAccountId,
                    bidderType,
                    request.ProposedVehicleId,
                    cycle.DistributionScope,
                    cycle.CurrentDistributionPhase,
                    cycle.NetworkOwnerAccountId,
                    innerCt);
                if (!freshEligibility.IsSuccess)
                {
                    return Result<BidDto>.Failure(freshEligibility.Error!);
                }

                if (cycle.CurrentDistributionPhase == "PrivateNetwork" && !freshEligibility.Value!.IsNetworkMemberAtSubmission)
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Bids.PrivateNetworkMembersOnly", ErrorKind.Forbidden));
                }

                var freshSnapshot = await db.LoadPublishingSnapshots
                    .AsNoTracking()
                    .FirstOrDefaultAsync(s => s.PublishingCycleId == publishingCycleId, innerCt);
                if (freshSnapshot is null)
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
                }

                var freshDisclosureResult = await ValidateDisclosureAcknowledgementAsync(
                    cycle,
                    freshSnapshot,
                    request.DisclosureAcknowledged,
                    request.DisclosureSnapshotHash,
                    innerCt);
                if (!freshDisclosureResult.IsSuccess)
                {
                    return Result<BidDto>.Failure(freshDisclosureResult.Error!);
                }

                var (effectiveDisclosureAck, effectiveDisclosureHash) = freshDisclosureResult.Value;

                var freshTruckErr = await ValidateTruckProposalAsync(
                    freshSnapshot,
                    request.ProposedTruckTypeId,
                    request.ProposedBodyTypeId,
                    request.ProposedTrailerTypeId,
                    innerCt);
                if (freshTruckErr is not null)
                {
                    return Result<BidDto>.Failure(freshTruckErr);
                }

                var wasDisqualified = await db.Bids
                    .AsNoTracking()
                    .AnyAsync(b => b.PublishingCycleId == publishingCycleId
                                && b.BidderAccountId == bidderAccountId
                                && b.BidStatus == "DisqualifiedByAdmin", innerCt);
                if (wasDisqualified)
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Bids.BidderDisqualifiedOnCycle", ErrorKind.Forbidden));
                }

                var hasActivePending = await db.Bids
                    .AsNoTracking()
                    .AnyAsync(b => b.PublishingCycleId == publishingCycleId
                                && b.BidderAccountId == bidderAccountId
                                && b.BidStatus == "Pending", innerCt);
                if (hasActivePending)
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Bids.ActivePendingBidAlreadyExists", ErrorKind.Conflict));
                }

                var roleDefaultCap = bidderType == "TransportPartner"
                    ? freshGov.SystemSettings.MaxPendingBidsPerTransportPartner
                    : freshGov.SystemSettings.MaxPendingBidsPerIndependentDriver;

                var effectiveMaxPending = MaxPendingBidsModes.ResolveEffectiveLimit(
                    freshActorPolicy.MaxPendingBidsMode,
                    freshActorPolicy.MaxPendingBidsOverride,
                    roleDefaultCap);

                if (effectiveMaxPending.HasValue)
                {
                    var currentPendingCount = await db.Bids
                        .AsNoTracking()
                        .CountAsync(b => b.BidderAccountId == bidderAccountId && b.BidStatus == "Pending", innerCt);
                    if (currentPendingCount >= effectiveMaxPending.Value)
                    {
                        return Result<BidDto>.Failure(
                            new DomainError("Marketplace.Bids.MaxPendingBidsReached", ErrorKind.Unprocessable));
                    }
                }

                var depositErr = await SecurityDepositEligibilityGuard.CheckProviderEligibilityAsync(
                    securityDepositReader,
                    bidderAccountId,
                    bidderType,
                    freshSnapshot.LoadCurrency,
                    nowUtc,
                    isShipperFacingAction: false,
                    logger,
                    innerCt);
                if (depositErr is not null)
                {
                    return Result<BidDto>.Failure(depositErr);
                }

                var bidRes = Bid.Submit(
                    publishingCycleId: publishingCycleId,
                    loadId: cycle.LoadId,
                    bidderAccountId: bidderAccountId,
                    submittedByActorUserId: actorUserId,
                    bidderType: bidderType,
                    submittedInPhase: cycle.CurrentDistributionPhase,
                    isNetworkMemberAtSubmission: freshEligibility.Value!.IsNetworkMemberAtSubmission,
                    offeredAmount: request.OfferedAmount,
                    loadCurrency: freshSnapshot.LoadCurrency,
                    proposedVehicleId: request.ProposedVehicleId,
                    proposedTruckTypeId: request.ProposedTruckTypeId,
                    proposedBodyTypeId: request.ProposedBodyTypeId,
                    proposedTrailerTypeId: request.ProposedTrailerTypeId,
                    proposedVehicleSummary: request.ProposedVehicleSummary,
                    driverNotes: request.DriverNotes,
                    idempotencyKey: request.IdempotencyKey,
                    nowUtc: nowUtc,
                    disclosureAcknowledged: effectiveDisclosureAck,
                    disclosureSnapshotHash: effectiveDisclosureHash);
                if (!bidRes.IsSuccess)
                {
                    return Result<BidDto>.Failure(bidRes.Error!);
                }

                cycle.TryExtendDeadlineAntiSniping(
                    freshGov.SystemSettings.BiddingAntiSnipingThresholdMinutes,
                    freshGov.SystemSettings.BiddingAntiSnipingExtendMinutes,
                    freshGov.SystemSettings.BiddingAntiSnipingMaxExtensions,
                    nowUtc);

                db.Bids.Add(bidRes.Value!);
                try
                {
                    await db.SaveChangesAsync(innerCt);
                }
                catch (DbUpdateConcurrencyException)
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
                }
                catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } pgEx)
                {
                    if (string.Equals(pgEx.ConstraintName, "uq_bids_bidder_idempotency", StringComparison.Ordinal)
                        && !string.IsNullOrWhiteSpace(request.IdempotencyKey))
                    {
                        var raced = await ResolveIdempotentBidAsync(
                            bidderAccountId,
                            publishingCycleId,
                            request with
                            {
                                DisclosureAcknowledged = effectiveDisclosureAck,
                                DisclosureSnapshotHash = effectiveDisclosureHash,
                            },
                            innerCt);
                        if (raced is not null)
                        {
                            return raced;
                        }
                    }

                    if (string.Equals(pgEx.ConstraintName, "uq_bids_active_pending_per_bidder", StringComparison.Ordinal))
                    {
                        return Result<BidDto>.Failure(
                            new DomainError("Marketplace.Bids.ActivePendingBidAlreadyExists", ErrorKind.Conflict));
                    }

                    throw;
                }

                if (notifications is not null)
                {
                    var loadSource = await db.LoadPublishingSnapshots.AsNoTracking()
                        .Where(s => s.PublishingCycleId == cycle.PublishingCycleId)
                        .Select(s => s.LoadSource)
                        .FirstOrDefaultAsync(innerCt);
                    var isOutbound = string.Equals(loadSource, "Outbound", StringComparison.OrdinalIgnoreCase);

                    await notifications.PublishAsync(new NotificationPublishRequest(
                        PortalScope: isOutbound ? NotificationPortalScopes.PartnerWeb : NotificationPortalScopes.ShipperWeb,
                        RecipientAccountId: cycle.OwnerAccountId,
                        RecipientStaffId: null,
                        TargetStaffRole: null,
                        Category: NotificationCategories.Marketplace,
                        Severity: NotificationSeverities.Info,
                        EventCode: "Marketplace.BidSubmitted",
                        TitleAr: "عرض سعر جديد على حمولتك",
                        TitleEn: "New Bid Received on Your Load",
                        BodyAr: "تم تقديم عرض نقل جديد على إحدى حمولاتك المنشورة. راجع العروض المتاحة لاتخاذ القرار.",
                        BodyEn: "A transport partner submitted a new bid on your published load. Review available bids to decide.",
                        ActionRoute: isOutbound ? $"/outbound-loads/{cycle.LoadId}" : $"/loads/active/{cycle.LoadId}",
                        EntityType: "Bid",
                        EntityId: bidRes.Value!.BidId,
                        DedupeKey: $"bid-submitted:{bidRes.Value!.BidId:N}"), innerCt);
                }

                return Result<BidDto>.Success(MapDto(bidRes.Value!, []));
            },
            shouldCommit: static res => res.IsSuccess,
            ct);
    }

    public async Task<Result<BidDto>> ReviseBidAsync(
        Guid bidId,
        ReviseBidRequest request,
        CancellationToken ct = default)
    {
        var bidderCheck = ResolveCarrierActor();
        if (!bidderCheck.IsSuccess)
        {
            return Result<BidDto>.Failure(bidderCheck.Error!);
        }

        var (actorUserId, bidderAccountId, _) = bidderCheck.Value;
        var bid = await db.Bids.FirstOrDefaultAsync(b => b.BidId == bidId, ct);
        if (bid is null)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.NotFound", ErrorKind.NotFound));
        }

        if (bid.BidderAccountId != bidderAccountId)
        {
            return Result<BidDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var cycle = await db.LoadPublishingCycles
            .FirstOrDefaultAsync(c => c.PublishingCycleId == bid.PublishingCycleId, ct);
        if (cycle is null)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        if (cycle.CycleStatus == "Suspended")
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.CycleSuspended", ErrorKind.Conflict));
        }

        if (cycle.CycleStatus != "Published")
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.CycleNotOpen", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        if (cycle.ExpireIfPastDeadline(nowUtc))
        {
            await db.SaveChangesAsync(ct);
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.BiddingDeadlineExpired", ErrorKind.Conflict));
        }

        var depositErr = await SecurityDepositEligibilityGuard.CheckProviderEligibilityAsync(
            securityDepositReader,
            bid.BidderAccountId,
            bid.BidderType,
            bid.LoadCurrency,
            nowUtc,
            isShipperFacingAction: false,
            logger,
            ct);
        if (depositErr is not null)
        {
            return Result<BidDto>.Failure(depositErr);
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var existingRevisionsCount = await db.BidRevisionHistory
            .AsNoTracking()
            .CountAsync(r => r.BidId == bidId, ct);
        if (existingRevisionsCount >= gov.SystemSettings.MaxBidRevisionsPerBid)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.MaxRevisionsReached", ErrorKind.Unprocessable));
        }

        var snapshot = await db.LoadPublishingSnapshots
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.PublishingCycleId == bid.PublishingCycleId, ct);
        if (snapshot is not null)
        {
            var truckValidationErr = await ValidateTruckProposalAsync(
                snapshot,
                request.ProposedTruckTypeId,
                request.ProposedBodyTypeId,
                request.ProposedTrailerTypeId,
                ct);
            if (truckValidationErr is not null)
            {
                return Result<BidDto>.Failure(truckValidationErr);
            }
        }

        var reviseRes = bid.Revise(
            expectedBidVersion: request.BidVersion,
            nextRevisionNumber: existingRevisionsCount + 1,
            newOfferedAmount: request.OfferedAmount,
            newProposedTruckTypeId: request.ProposedTruckTypeId,
            newProposedBodyTypeId: request.ProposedBodyTypeId,
            newProposedTrailerTypeId: request.ProposedTrailerTypeId,
            newProposedVehicleSummary: request.ProposedVehicleSummary,
            newDriverNotes: request.DriverNotes,
            changeReason: request.ChangeReason,
            revisedByActorUserId: actorUserId,
            nowUtc: nowUtc);
        if (!reviseRes.IsSuccess)
        {
            return Result<BidDto>.Failure(reviseRes.Error!);
        }

        db.BidRevisionHistory.Add(reviseRes.Value!);
        cycle.TryExtendDeadlineAntiSniping(
            gov.SystemSettings.BiddingAntiSnipingThresholdMinutes,
            gov.SystemSettings.BiddingAntiSnipingExtendMinutes,
            gov.SystemSettings.BiddingAntiSnipingMaxExtensions,
            nowUtc);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<BidDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (notifications is not null)
        {
            var ownerAccountId = await db.LoadPublishingCycles.AsNoTracking()
                .Where(c => c.PublishingCycleId == bid.PublishingCycleId)
                .Select(c => new { c.OwnerAccountId, c.LoadId })
                .FirstOrDefaultAsync(ct);

            if (ownerAccountId is not null)
            {
                var loadSource = await db.LoadPublishingSnapshots.AsNoTracking()
                    .Where(s => s.PublishingCycleId == bid.PublishingCycleId)
                    .Select(s => s.LoadSource)
                    .FirstOrDefaultAsync(ct);
                var isOutbound = string.Equals(loadSource, "Outbound", StringComparison.OrdinalIgnoreCase);

                await notifications.PublishAsync(new NotificationPublishRequest(
                    PortalScope: isOutbound ? NotificationPortalScopes.PartnerWeb : NotificationPortalScopes.ShipperWeb,
                    RecipientAccountId: ownerAccountId.OwnerAccountId,
                    RecipientStaffId: null,
                    TargetStaffRole: null,
                    Category: NotificationCategories.Marketplace,
                    Severity: NotificationSeverities.Info,
                    EventCode: "Marketplace.BidRevised",
                    TitleAr: "تحديث عرض سعر قائم",
                    TitleEn: "Existing Bid Revised",
                    BodyAr: "قام أحد شركاء النقل بتعديل عرضه على حمولتك المنشورة. يمكنك مقارنة التفاصيل الآن.",
                    BodyEn: "A transport partner revised their bid on your published load. Review the updated terms.",
                    ActionRoute: isOutbound ? $"/outbound-loads/{ownerAccountId.LoadId}" : $"/loads/active/{ownerAccountId.LoadId}",
                    EntityType: "Bid",
                    EntityId: bid.BidId,
                    DedupeKey: $"bid-revised:{bid.BidId:N}:v{bid.BidVersion}"), ct);
            }
        }

        return Result<BidDto>.Success(await ToDtoWithRevisionsAsync(bid, ct));
    }

    public async Task<Result<BidDto>> WithdrawBidAsync(
        Guid bidId,
        WithdrawBidRequest request,
        CancellationToken ct = default)
    {
        var bidderCheck = ResolveCarrierActor();
        if (!bidderCheck.IsSuccess)
        {
            return Result<BidDto>.Failure(bidderCheck.Error!);
        }

        var (_, bidderAccountId, _) = bidderCheck.Value;
        var bid = await db.Bids.FirstOrDefaultAsync(b => b.BidId == bidId, ct);
        if (bid is null)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.NotFound", ErrorKind.NotFound));
        }

        if (bid.BidderAccountId != bidderAccountId)
        {
            return Result<BidDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var cycle = await db.LoadPublishingCycles
            .FirstOrDefaultAsync(c => c.PublishingCycleId == bid.PublishingCycleId, ct);
        if (cycle is null)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        // PH02-F04: Bidders may withdraw while cycle is Published OR Suspended
        if (cycle.CycleStatus is not ("Published" or "Suspended"))
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.CycleNotOpen", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        if (cycle.ExpireIfPastDeadline(nowUtc))
        {
            await db.SaveChangesAsync(ct);
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.BiddingDeadlineExpired", ErrorKind.Conflict));
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        if (gov.SystemSettings.BidWithdrawCutoffMinutes > 0
            && cycle.BiddingDeadlineUtc.HasValue
            && cycle.BiddingDeadlineUtc.Value - nowUtc <= TimeSpan.FromMinutes(gov.SystemSettings.BidWithdrawCutoffMinutes))
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.WithdrawCutoffPassed", ErrorKind.Conflict));
        }

        var withdrawRes = bid.Withdraw(request.BidVersion, request.WithdrawalReason, nowUtc);
        if (!withdrawRes.IsSuccess)
        {
            return Result<BidDto>.Failure(withdrawRes.Error!);
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<BidDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        return Result<BidDto>.Success(await ToDtoWithRevisionsAsync(bid, ct));
    }

    public async Task<Result<IReadOnlyList<BidDto>>> ListMyBidsAsync(
        string? status,
        CancellationToken ct = default)
    {
        var bidderCheck = ResolveCarrierActor();
        if (!bidderCheck.IsSuccess)
        {
            return Result<IReadOnlyList<BidDto>>.Failure(bidderCheck.Error!);
        }

        var (_, bidderAccountId, _) = bidderCheck.Value;
        var query = db.Bids
            .AsNoTracking()
            .Where(b => b.BidderAccountId == bidderAccountId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var trimmed = status.Trim();
            query = query.Where(b => b.BidStatus == trimmed);
        }

        var bids = await query
            .OrderByDescending(b => b.CreatedAtUtc)
            .Take(100)
            .ToListAsync(ct);

        if (bids.Count == 0)
        {
            return Result<IReadOnlyList<BidDto>>.Success([]);
        }

        var bidIds = bids.Select(b => b.BidId).ToList();
        var revisionsByBid = (await db.BidRevisionHistory
                .AsNoTracking()
                .Where(r => bidIds.Contains(r.BidId))
                .OrderBy(r => r.RevisionNumber)
                .ToListAsync(ct))
            .GroupBy(r => r.BidId)
            .ToDictionary(g => g.Key, g => g.ToList());

        var cycleIds = bids.Select(b => b.PublishingCycleId).Distinct().ToArray();
        var cycleMetaById = await (
            from cycle in db.LoadPublishingCycles.AsNoTracking()
            join snap in db.LoadPublishingSnapshots.AsNoTracking()
                on cycle.PublishingCycleId equals snap.PublishingCycleId
            where cycleIds.Contains(cycle.PublishingCycleId)
            select new
            {
                cycle.PublishingCycleId,
                cycle.CycleStatus,
                cycle.PricingMode,
                cycle.BiddingDeadlineUtc,
                snap.PublicLoadNumber,
                snap.OriginRegionId,
                snap.OriginCityId,
                snap.OriginLogisticsHubId,
                snap.DestinationRegionId,
                snap.DestinationCityId,
                snap.DestinationLogisticsHubId,
            })
            .ToDictionaryAsync(x => x.PublishingCycleId, ct);

        PublicCatalogLabels? labels = null;
        if (catalogDisplay is not null && cycleMetaById.Count > 0)
        {
            var metas = cycleMetaById.Values;
            var regionIds = metas.SelectMany(m => new[] { m.OriginRegionId, m.DestinationRegionId })
                .Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToArray();
            var cityIds = metas.SelectMany(m => new[] { m.OriginCityId, m.DestinationCityId })
                .Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToArray();
            var hubIds = metas.SelectMany(m => new[] { m.OriginLogisticsHubId, m.DestinationLogisticsHubId })
                .Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToArray();
            if (regionIds.Length > 0 || cityIds.Length > 0 || hubIds.Length > 0)
            {
                labels = await catalogDisplay.GetPublicLabelsAsync(
                    new CatalogDisplayLookupRequest(regionIds, cityIds, hubIds, [], [], [], [], []),
                    ct);
            }
        }

        var dtos = bids.Select(b =>
        {
            var revs = revisionsByBid.TryGetValue(b.BidId, out var rList) ? rList : [];
            if (!cycleMetaById.TryGetValue(b.PublishingCycleId, out var meta))
            {
                return MapDto(b, revs);
            }

            var origin = ResolvePublicStopLabel(meta.OriginLogisticsHubId, meta.OriginCityId, meta.OriginRegionId, labels);
            var dest = ResolvePublicStopLabel(meta.DestinationLogisticsHubId, meta.DestinationCityId, meta.DestinationRegionId, labels);
            return MapDto(
                b,
                revs,
                publicLoadNumber: meta.PublicLoadNumber,
                originDisplayAr: origin?.Ar,
                originDisplayEn: origin?.En,
                destinationDisplayAr: dest?.Ar,
                destinationDisplayEn: dest?.En,
                biddingDeadlineUtc: meta.BiddingDeadlineUtc,
                cycleStatus: meta.CycleStatus,
                pricingMode: meta.PricingMode);
        }).ToList();
        return Result<IReadOnlyList<BidDto>>.Success(dtos);
    }

    private static CatalogDisplayName? ResolvePublicStopLabel(
        Guid? hubId,
        Guid? cityId,
        Guid? regionId,
        PublicCatalogLabels? labels)
    {
        if (labels is null) return null;
        if (hubId.HasValue && labels.LogisticsHubs.TryGetValue(hubId.Value, out var hub)) return hub;
        if (cityId.HasValue && labels.Cities.TryGetValue(cityId.Value, out var city)) return city;
        if (regionId.HasValue && labels.Regions.TryGetValue(regionId.Value, out var region)) return region;
        return new CatalogDisplayName("نقطة محددة على الخريطة", "Exact Map Pin");
    }

    private Result<(Guid ActorUserId, Guid BidderAccountId, string BidderType)> ResolveCarrierActor()
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<(Guid, Guid, string)>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.FleetDriver))
        {
            return Result<(Guid, Guid, string)>.Failure(
                new DomainError("Marketplace.Search.FleetDriverForbidden", ErrorKind.Forbidden));
        }

        string bidderType;
        if (actor.IsInAnyRole(HamoolaActorRoles.IndependentDriver))
        {
            bidderType = "IndependentDriver";
        }
        else if (actor.IsInAnyRole(HamoolaActorRoles.PartnerDispatcher))
        {
            bidderType = "TransportPartner";
        }
        else
        {
            return Result<(Guid, Guid, string)>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (bidderType == "TransportPartner" && (!actor.AccountId.HasValue || actor.AccountId.Value == Guid.Empty))
        {
            return Result<(Guid, Guid, string)>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var bidderAccountId = actor.AccountId ?? actor.ActorUserId.Value;
        return Result<(Guid, Guid, string)>.Success((actor.ActorUserId.Value, bidderAccountId, bidderType));
    }

    private static bool IsAudienceAllowedForBidder(string audience, string bidderType) => audience switch
    {
        "AllProviders" => true,
        "IndependentDriversOnly" => bidderType == "IndependentDriver",
        "TransportPartnersOnly" => bidderType == "TransportPartner",
        _ => false,
    };

    private async Task<DomainError?> ValidateTruckProposalAsync(
        LoadPublishingSnapshot snapshot,
        Guid? proposedTruckTypeId,
        Guid? proposedBodyTypeId,
        Guid? proposedTrailerTypeId,
        CancellationToken ct)
    {
        if (snapshot.TruckTypeId.HasValue
            && proposedTruckTypeId.HasValue
            && proposedTruckTypeId.Value != snapshot.TruckTypeId.Value)
        {
            return new DomainError("Marketplace.Bids.TruckTypeLockedByLoad", ErrorKind.Unprocessable);
        }

        var effectiveTruckId = proposedTruckTypeId ?? snapshot.TruckTypeId;
        if (proposedTruckTypeId.HasValue || proposedBodyTypeId.HasValue || proposedTrailerTypeId.HasValue)
        {
            if (!effectiveTruckId.HasValue)
            {
                return new DomainError("Marketplace.Bids.TruckTypeRequiredForBodyOrTrailer", ErrorKind.Unprocessable);
            }

            var validSpec = await geoReader.IsActiveTruckSpecAsync(
                effectiveTruckId.Value,
                proposedBodyTypeId,
                proposedTrailerTypeId,
                ct);
            if (!validSpec)
            {
                return new DomainError("Marketplace.Bids.InvalidTruckSpecification", ErrorKind.Unprocessable);
            }
        }

        return null;
    }

    private async Task<Result<(bool Acknowledged, string? SnapshotHash)>> ValidateDisclosureAcknowledgementAsync(
        LoadPublishingCycle cycle,
        LoadPublishingSnapshot snapshot,
        bool acknowledged,
        string? providedHash,
        CancellationToken ct)
    {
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

        var eval = DisclosurePolicyEvaluator.Evaluate(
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

        if (!eval.RequiresDisclosureAcknowledgement)
        {
            return Result<(bool Acknowledged, string? SnapshotHash)>.Success((false, null));
        }

        if (!acknowledged)
        {
            return Result<(bool Acknowledged, string? SnapshotHash)>.Failure(
                new DomainError("Marketplace.Disclosure.AcknowledgementRequired", ErrorKind.Unprocessable));
        }

        if (string.IsNullOrWhiteSpace(providedHash))
        {
            return Result<(bool Acknowledged, string? SnapshotHash)>.Failure(
                new DomainError("Marketplace.Disclosure.SnapshotHashRequired", ErrorKind.Unprocessable));
        }

        if (!string.Equals(providedHash.Trim(), eval.DisclosureSnapshotHash, StringComparison.OrdinalIgnoreCase))
        {
            return Result<(bool Acknowledged, string? SnapshotHash)>.Failure(
                new DomainError("Marketplace.Disclosure.SnapshotMismatch", ErrorKind.Conflict));
        }

        return Result<(bool Acknowledged, string? SnapshotHash)>.Success((true, eval.DisclosureSnapshotHash));
    }

    private sealed record OriginalBidPayloadSnapshot(
        decimal OfferedAmount,
        Guid? ProposedTruckTypeId,
        Guid? ProposedBodyTypeId,
        Guid? ProposedTrailerTypeId,
        string? ProposedVehicleSummary,
        string? DriverNotes);

    private static string? TrimOrNull(string? v) =>
        string.IsNullOrWhiteSpace(v) ? null : v.Trim();

    private async Task<Result<BidDto>?> ResolveIdempotentBidAsync(
        Guid bidderAccountId,
        Guid publishingCycleId,
        SubmitBidRequest request,
        CancellationToken ct)
    {
        var trimmedKey = request.IdempotencyKey!.Trim();
        var existing = await db.Bids
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.BidderAccountId == bidderAccountId && b.IdempotencyKey == trimmedKey, ct);
        if (existing is null)
        {
            return null;
        }

        // Compare against the originally submitted payload even if the bid was subsequently revised.
        var original = new OriginalBidPayloadSnapshot(
            existing.OfferedAmount,
            existing.ProposedTruckTypeId,
            existing.ProposedBodyTypeId,
            existing.ProposedTrailerTypeId,
            existing.ProposedVehicleSummary,
            existing.DriverNotes);

        if (existing.IsEdited)
        {
            var firstRevisionJson = await db.BidRevisionHistory
                .AsNoTracking()
                .Where(r => r.BidId == existing.BidId && r.RevisionNumber == 1)
                .Select(r => r.PreviousSnapshotJson)
                .FirstOrDefaultAsync(ct);

            if (string.IsNullOrWhiteSpace(firstRevisionJson))
            {
                return Result<BidDto>.Failure(
                    new DomainError("Marketplace.Bids.IdempotencyKeyPayloadMismatch", ErrorKind.Conflict));
            }

            try
            {
                var parsed = JsonSerializer.Deserialize<OriginalBidPayloadSnapshot>(
                    firstRevisionJson,
                    new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
                if (parsed is null)
                {
                    return Result<BidDto>.Failure(
                        new DomainError("Marketplace.Bids.IdempotencyKeyPayloadMismatch", ErrorKind.Conflict));
                }

                original = parsed;
            }
            catch (JsonException)
            {
                return Result<BidDto>.Failure(
                    new DomainError("Marketplace.Bids.IdempotencyKeyPayloadMismatch", ErrorKind.Conflict));
            }
        }

        var normalizedAmount = decimal.Round(request.OfferedAmount, 2, MidpointRounding.AwayFromZero);
        var normalizedSummary = TrimOrNull(request.ProposedVehicleSummary);
        var normalizedNotes = TrimOrNull(request.DriverNotes);
        var normalizedDisclosureHash = request.DisclosureAcknowledged
            ? TrimOrNull(request.DisclosureSnapshotHash)
            : null;

        var matches = existing.PublishingCycleId == publishingCycleId
            && original.OfferedAmount == normalizedAmount
            && existing.ProposedVehicleId == request.ProposedVehicleId
            && original.ProposedTruckTypeId == request.ProposedTruckTypeId
            && original.ProposedBodyTypeId == request.ProposedBodyTypeId
            && original.ProposedTrailerTypeId == request.ProposedTrailerTypeId
            && string.Equals(original.ProposedVehicleSummary, normalizedSummary, StringComparison.Ordinal)
            && string.Equals(original.DriverNotes, normalizedNotes, StringComparison.Ordinal)
            && existing.DisclosureAcknowledged == request.DisclosureAcknowledged
            && string.Equals(existing.DisclosureSnapshotHash, normalizedDisclosureHash, StringComparison.OrdinalIgnoreCase);

        if (!matches)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.IdempotencyKeyPayloadMismatch", ErrorKind.Conflict));
        }

        return Result<BidDto>.Success(await ToDtoWithRevisionsAsync(existing, ct));
    }

    private async Task<BidDto> ToDtoWithRevisionsAsync(Bid bid, CancellationToken ct)
    {
        var revs = await db.BidRevisionHistory
            .AsNoTracking()
            .Where(r => r.BidId == bid.BidId)
            .OrderBy(r => r.RevisionNumber)
            .ToListAsync(ct);
        return MapDto(bid, revs);
    }

    private static BidDto MapDto(
        Bid b,
        IReadOnlyList<BidRevisionHistory> revisions,
        string? publicLoadNumber = null,
        string? originDisplayAr = null,
        string? originDisplayEn = null,
        string? destinationDisplayAr = null,
        string? destinationDisplayEn = null,
        DateTimeOffset? biddingDeadlineUtc = null,
        string? cycleStatus = null,
        string? pricingMode = null) => new(
        BidId: b.BidId,
        PublishingCycleId: b.PublishingCycleId,
        LoadId: b.LoadId,
        BidderAccountId: b.BidderAccountId,
        BidderType: b.BidderType,
        SubmittedInPhase: b.SubmittedInPhase,
        IsNetworkMemberAtSubmission: b.IsNetworkMemberAtSubmission,
        BidStatus: b.BidStatus,
        BidVersion: b.BidVersion,
        OfferedAmount: b.OfferedAmount,
        LoadCurrency: b.LoadCurrency,
        ProposedVehicleId: b.ProposedVehicleId,
        ProposedTruckTypeId: b.ProposedTruckTypeId,
        ProposedBodyTypeId: b.ProposedBodyTypeId,
        ProposedTrailerTypeId: b.ProposedTrailerTypeId,
        ProposedVehicleSummary: b.ProposedVehicleSummary,
        DriverNotes: b.DriverNotes,
        IsEdited: b.IsEdited,
        LastRevisedAtUtc: b.LastRevisedAtUtc,
        WithdrawnAtUtc: b.WithdrawnAtUtc,
        WithdrawalReason: b.WithdrawalReason,
        DecidedAtUtc: b.DecidedAtUtc,
        ModerationReason: b.ModerationReason,
        CreatedAtUtc: b.CreatedAtUtc,
        UpdatedAtUtc: b.UpdatedAtUtc,
        Revisions: revisions.Select(r => new BidRevisionDto(
            r.RevisionId,
            r.RevisionNumber,
            r.PreviousVersion,
            r.NewVersion,
            r.PreviousAmount,
            r.NewAmount,
            r.ChangedFields,
            r.ChangeReason,
            r.RevisedAtUtc)).ToList(),
        PublicLoadNumber: publicLoadNumber,
        OriginDisplayAr: originDisplayAr,
        OriginDisplayEn: originDisplayEn,
        DestinationDisplayAr: destinationDisplayAr,
        DestinationDisplayEn: destinationDisplayEn,
        BiddingDeadlineUtc: biddingDeadlineUtc,
        CycleStatus: cycleStatus,
        PricingMode: pricingMode);
}
