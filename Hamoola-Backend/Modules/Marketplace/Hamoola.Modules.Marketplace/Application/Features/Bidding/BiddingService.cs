using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;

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
    ICatalogDisplayReader? catalogDisplay = null,
    ISecurityDepositEligibilityReader? securityDepositReader = null)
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
            var trimmedKey = request.IdempotencyKey.Trim();
            var idempotentBid = await db.Bids
                .AsNoTracking()
                .FirstOrDefaultAsync(b => b.BidderAccountId == bidderAccountId && b.IdempotencyKey == trimmedKey, ct);
            if (idempotentBid is not null)
            {
                return Result<BidDto>.Success(await ToDtoWithRevisionsAsync(idempotentBid, ct));
            }
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var actorPolicy = gov.ActorPolicies.FirstOrDefault(a => a.ActorRoleCode == bidderType);
        if (actorPolicy is null || !actorPolicy.IsActive || !actorPolicy.CanPlaceBids)
        {
            return Result<BidDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var cycle = await db.LoadPublishingCycles
            .FirstOrDefaultAsync(c => c.PublishingCycleId == publishingCycleId, ct);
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
        if (cycle.ExpireIfPastDeadline(nowUtc))
        {
            await db.SaveChangesAsync(ct);
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.BiddingDeadlineExpired", ErrorKind.Conflict));
        }

        if (!IsAudienceAllowedForBidder(cycle.Audience, bidderType))
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.AudienceNotAllowed", ErrorKind.Forbidden));
        }

        cycle.TryTransitionPhaseToOpenMarketIfDue(nowUtc);

        var eligibility = await eligibilityGate.EnsureCanSubmitBidAsync(
            actorUserId,
            bidderAccountId,
            bidderType,
            request.ProposedVehicleId,
            cycle.DistributionScope,
            cycle.CurrentDistributionPhase,
            cycle.NetworkOwnerAccountId,
            ct);
        if (!eligibility.IsSuccess)
        {
            return Result<BidDto>.Failure(eligibility.Error!);
        }

        if (cycle.CurrentDistributionPhase == "PrivateNetwork" && !eligibility.Value!.IsNetworkMemberAtSubmission)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.PrivateNetworkMembersOnly", ErrorKind.Forbidden));
        }

        var wasDisqualified = await db.Bids
            .AsNoTracking()
            .AnyAsync(b => b.PublishingCycleId == publishingCycleId
                        && b.BidderAccountId == bidderAccountId
                        && b.BidStatus == "DisqualifiedByAdmin", ct);
        if (wasDisqualified)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.BidderDisqualifiedOnCycle", ErrorKind.Forbidden));
        }

        var hasActivePending = await db.Bids
            .AsNoTracking()
            .AnyAsync(b => b.PublishingCycleId == publishingCycleId
                        && b.BidderAccountId == bidderAccountId
                        && b.BidStatus == "Pending", ct);
        if (hasActivePending)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.ActivePendingBidAlreadyExists", ErrorKind.Conflict));
        }

        if (bidderType == "IndependentDriver")
        {
            var maxPending = actorPolicy.MaxPendingBidsOverride ?? gov.SystemSettings.MaxPendingBidsPerIndependentDriver;
            var currentPendingCount = await db.Bids
                .AsNoTracking()
                .CountAsync(b => b.BidderAccountId == bidderAccountId && b.BidStatus == "Pending", ct);
            if (currentPendingCount >= maxPending)
            {
                return Result<BidDto>.Failure(
                    new DomainError("Marketplace.Bids.MaxPendingBidsReached", ErrorKind.Unprocessable));
            }
        }

        var snapshot = await db.LoadPublishingSnapshots
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.PublishingCycleId == publishingCycleId, ct);
        if (snapshot is null)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        if (securityDepositReader is not null)
        {
            var standing = await securityDepositReader.GetStandingAsync(bidderAccountId, snapshot.LoadCurrency, ct);
            if (standing.HasShortfall)
            {
                return Result<BidDto>.Failure(
                    new DomainError("Marketplace.Eligibility.SecurityDepositShortfall", ErrorKind.Conflict));
            }
        }

        var disclosureErr = await ValidateDisclosureAcknowledgementAsync(
            cycle,
            snapshot,
            request.DisclosureAcknowledged,
            request.DisclosureSnapshotHash,
            ct);
        if (disclosureErr is not null)
        {
            return Result<BidDto>.Failure(disclosureErr);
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

        var bidRes = Bid.Submit(
            publishingCycleId: publishingCycleId,
            loadId: cycle.LoadId,
            bidderAccountId: bidderAccountId,
            submittedByActorUserId: actorUserId,
            bidderType: bidderType,
            submittedInPhase: cycle.CurrentDistributionPhase,
            isNetworkMemberAtSubmission: eligibility.Value!.IsNetworkMemberAtSubmission,
            offeredAmount: request.OfferedAmount,
            loadCurrency: snapshot.LoadCurrency,
            proposedVehicleId: request.ProposedVehicleId,
            proposedTruckTypeId: request.ProposedTruckTypeId,
            proposedBodyTypeId: request.ProposedBodyTypeId,
            proposedTrailerTypeId: request.ProposedTrailerTypeId,
            proposedVehicleSummary: request.ProposedVehicleSummary,
            driverNotes: request.DriverNotes,
            idempotencyKey: request.IdempotencyKey,
            nowUtc: nowUtc,
            disclosureAcknowledged: request.DisclosureAcknowledged,
            disclosureSnapshotHash: request.DisclosureSnapshotHash);
        if (!bidRes.IsSuccess)
        {
            return Result<BidDto>.Failure(bidRes.Error!);
        }

        cycle.TryExtendDeadlineAntiSniping(
            gov.SystemSettings.BiddingAntiSnipingThresholdMinutes,
            gov.SystemSettings.BiddingAntiSnipingExtendMinutes,
            gov.SystemSettings.BiddingAntiSnipingMaxExtensions,
            nowUtc);

        db.Bids.Add(bidRes.Value!);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<BidDto>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }
        catch (DbUpdateException)
        {
            return Result<BidDto>.Failure(
                new DomainError("Marketplace.Bids.ActivePendingBidAlreadyExists", ErrorKind.Conflict));
        }

        return Result<BidDto>.Success(MapDto(bidRes.Value!, []));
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

        var dtos = bids.Select(b =>
            MapDto(b, revisionsByBid.TryGetValue(b.BidId, out var revs) ? revs : [])).ToList();
        return Result<IReadOnlyList<BidDto>>.Success(dtos);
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

    private async Task<DomainError?> ValidateDisclosureAcknowledgementAsync(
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
            return null;
        }

        if (!acknowledged)
        {
            return new DomainError("Marketplace.Disclosure.AcknowledgementRequired", ErrorKind.Unprocessable);
        }

        if (!string.IsNullOrWhiteSpace(providedHash)
            && !string.Equals(providedHash.Trim(), eval.DisclosureSnapshotHash, StringComparison.OrdinalIgnoreCase))
        {
            return new DomainError("Marketplace.Disclosure.SnapshotMismatch", ErrorKind.Conflict);
        }

        return null;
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

    private static BidDto MapDto(Bid b, IReadOnlyList<BidRevisionHistory> revisions) => new(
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
            r.RevisedAtUtc)).ToList());
}
