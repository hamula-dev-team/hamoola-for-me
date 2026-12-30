using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Marketplace.Application.Features.Loads.Publishing;

/// <summary>
/// Implements <see cref="IMarketplaceCycleManagementGateway"/> for owner-facing marketplace monitoring
/// (strictly masking <c>BidRevisionHistory</c>), manual bidding close, and explicit republishing.
/// </summary>
internal sealed class MarketplaceCycleManagementGateway(
    IMarketplaceDbContext db,
    IAccountDisplayReader accountDisplay,
    TimeProvider timeProvider,
    IGeographyReferenceReader? geoReader = null,
    IFinanceEscrowGateway? escrowGateway = null,
    ICarrierReliabilityReader? reliabilityReader = null) : IMarketplaceCycleManagementGateway
{
    private static readonly string[] AllowedRepublishFromStatuses =
        ["BiddingExpired", "BiddingClosed", "ClosedByAdmin"];

    public async Task<Result<OwnerMarketplaceOverviewDto>> GetOwnerMarketplaceOverviewAsync(
        Guid loadId,
        CancellationToken ct = default)
    {
        var cycle = await db.LoadPublishingCycles
            .Where(c => c.LoadId == loadId)
            .OrderByDescending(c => c.CycleNumber)
            .FirstOrDefaultAsync(ct);

        if (cycle is null)
        {
            return Result<OwnerMarketplaceOverviewDto>.Failure(
                new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var expiredNow = cycle.ExpireIfPastDeadline(nowUtc);
        var phaseAdvanced = !expiredNow && cycle.TryTransitionPhaseToOpenMarketIfDue(nowUtc);
        if (expiredNow)
        {
            await ExpirePendingBidsAsync(cycle.PublishingCycleId, nowUtc, ct);
        }

        if (expiredNow || phaseAdvanced)
        {
            await db.SaveChangesAsync(ct);
        }

        var activeHolds = await db.LoadHolds
            .AsNoTracking()
            .Where(h => h.LoadId == loadId && h.IsActive)
            .OrderBy(h => h.PlacedAtUtc)
            .Select(h => new OwnerCycleHoldSummaryDto(
                h.HoldId,
                h.HoldCategory,
                h.ReasonCode,
                h.ReasonNotes,
                h.PlacedAtUtc))
            .ToListAsync(ct);

        var bids = await db.Bids
            .AsNoTracking()
            .Where(b => b.PublishingCycleId == cycle.PublishingCycleId && b.BidStatus != "DisqualifiedByAdmin")
            .OrderBy(b => b.OfferedAmount)
            .ThenBy(b => b.CreatedAtUtc)
            .ToListAsync(ct);

        var bidderIds = bids.Select(b => b.BidderAccountId).Distinct().ToList();
        var accounts = bidderIds.Count == 0
            ? new Dictionary<Guid, AccountDisplaySummary>()
            : await accountDisplay.GetAccountSummariesAsync(bidderIds, ct);

        var reliabilityMap = bidderIds.Count == 0 || reliabilityReader is null
            ? new Dictionary<Guid, CarrierReliabilityBadgeDto>()
            : await reliabilityReader.GetReliabilitySummariesAsync(bidderIds, ct);

        // §5.10 / CONF-02: Owner NEVER sees BidRevisionHistory — only IsEdited & LastRevisedAtUtc
        var bidDtos = bids.Select(b =>
        {
            var bidderName = accounts.TryGetValue(b.BidderAccountId, out var info)
                ? info.DisplayName
                : $"ناقل #{b.BidderAccountId.ToString("N")[..8].ToUpperInvariant()}";

            reliabilityMap.TryGetValue(b.BidderAccountId, out var reliability);

            return new OwnerMarketplaceBidDto(
                BidId: b.BidId,
                PublishingCycleId: b.PublishingCycleId,
                BidderAccountId: b.BidderAccountId,
                BidderDisplayName: bidderName,
                BidderType: b.BidderType,
                SubmittedInPhase: b.SubmittedInPhase,
                IsNetworkMemberAtSubmission: b.IsNetworkMemberAtSubmission,
                BidStatus: b.BidStatus,
                BidVersion: b.BidVersion,
                OfferedAmount: b.OfferedAmount,
                CurrencyCode: b.LoadCurrency,
                ProposedVehicleSummary: b.ProposedVehicleSummary,
                DriverNotes: b.DriverNotes,
                IsEdited: b.IsEdited,
                LastRevisedAtUtc: b.LastRevisedAtUtc,
                CreatedAtUtc: b.CreatedAtUtc,
                CarrierReliability: reliability);
        }).ToList();

        var cycleDto = new OwnerPublishingCycleSummaryDto(
            cycle.PublishingCycleId,
            cycle.CycleNumber,
            cycle.CycleVersion,
            cycle.CycleStatus,
            cycle.PricingMode,
            cycle.Audience,
            cycle.DistributionScope,
            cycle.CurrentDistributionPhase,
            cycle.OriginalBiddingDeadlineUtc,
            cycle.BiddingDeadlineUtc,
            cycle.BiddingExtensionCount,
            cycle.PublishedAtUtc,
            cycle.ClosedAtUtc,
            cycle.CloseReasonCode,
            cycle.OwnerCommissionRateSnapshot);

        return Result<OwnerMarketplaceOverviewDto>.Success(
            new OwnerMarketplaceOverviewDto(loadId, cycleDto, activeHolds, bidDtos));
    }

    public async Task<Result<OwnerCycleStatusResult>> CloseBiddingByOwnerAsync(
        Guid loadId,
        Guid actorUserId,
        int expectedCycleVersion,
        string? reasonNotes,
        CancellationToken ct = default)
    {
        var cycle = await db.LoadPublishingCycles
            .Where(c => c.LoadId == loadId)
            .OrderByDescending(c => c.CycleNumber)
            .FirstOrDefaultAsync(ct);

        if (cycle is null)
        {
            return Result<OwnerCycleStatusResult>.Failure(
                new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        if (cycle.ExpireIfPastDeadline(nowUtc))
        {
            await ExpirePendingBidsAsync(cycle.PublishingCycleId, nowUtc, ct);
            await db.SaveChangesAsync(ct);
            return Result<OwnerCycleStatusResult>.Failure(
                new DomainError("Marketplace.Bids.BiddingDeadlineExpired", ErrorKind.Conflict));
        }

        var closeRes = cycle.CloseByOwner(expectedCycleVersion, actorUserId, reasonNotes, nowUtc);
        if (!closeRes.IsSuccess)
        {
            return Result<OwnerCycleStatusResult>.Failure(closeRes.Error!);
        }

        await ExpirePendingBidsAsync(cycle.PublishingCycleId, nowUtc, ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<OwnerCycleStatusResult>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (cycle.PreHoldOperationId.HasValue && escrowGateway is not null)
        {
            await escrowGateway.ReleasePublishPreHoldAsync(new ReleasePublishPreHoldCommand(
                cycle.PreHoldOperationId.Value,
                actorUserId,
                $"PublishPreHold released upon owner cycle close ({reasonNotes ?? "owner_closed"})."), ct);
        }

        return Result<OwnerCycleStatusResult>.Success(new OwnerCycleStatusResult(
            cycle.PublishingCycleId,
            cycle.CycleNumber,
            cycle.CycleVersion,
            cycle.CycleStatus,
            cycle.ClosedAtUtc!.Value));
    }

    public async Task<Result<PublishLoadCycleResult>> RepublishCycleAsync(
        PublishLoadCycleCommand command,
        int maxPublishingCyclesPerLoad,
        CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(command.IdempotencyKey))
        {
            var idempotent = await db.LoadPublishingCycles
                .AsNoTracking()
                .FirstOrDefaultAsync(
                    c => c.OwnerAccountId == command.OwnerAccountId
                      && c.IdempotencyKey == command.IdempotencyKey.Trim(),
                    ct);
            if (idempotent is not null)
            {
                return Result<PublishLoadCycleResult>.Success(new PublishLoadCycleResult(
                    idempotent.PublishingCycleId,
                    idempotent.CycleNumber,
                    idempotent.PublishedAtUtc));
            }
        }

        if (command.PricingMode == "FixedPriceInstantBook" && command.RequirePreHoldOnInstantBookPublish && escrowGateway is null)
        {
            return Result<PublishLoadCycleResult>.Failure(
                new DomainError("Marketplace.Publishing.PreHoldRequired", ErrorKind.Unprocessable));
        }

        var hasActiveHold = await db.LoadHolds
            .AsNoTracking()
            .AnyAsync(h => h.LoadId == command.LoadId && h.IsActive, ct);
        if (hasActiveHold)
        {
            return Result<PublishLoadCycleResult>.Failure(
                new DomainError("Marketplace.Publishing.ActiveHoldBlocksRepublish", ErrorKind.Conflict));
        }

        var latestCycle = await db.LoadPublishingCycles
            .Where(c => c.LoadId == command.LoadId)
            .OrderByDescending(c => c.CycleNumber)
            .FirstOrDefaultAsync(ct);

        if (latestCycle is null)
        {
            return Result<PublishLoadCycleResult>.Failure(
                new DomainError("Marketplace.Cycles.NotFound", ErrorKind.NotFound));
        }

        var nowUtc = timeProvider.GetUtcNow();
        if (latestCycle.ExpireIfPastDeadline(nowUtc))
        {
            await ExpirePendingBidsAsync(latestCycle.PublishingCycleId, nowUtc, ct);
            await db.SaveChangesAsync(ct);
        }

        if (!AllowedRepublishFromStatuses.Contains(latestCycle.CycleStatus))
        {
            return Result<PublishLoadCycleResult>.Failure(
                new DomainError("Marketplace.Publishing.CycleNotRepublishable", ErrorKind.Conflict));
        }

        if (latestCycle.CycleNumber >= maxPublishingCyclesPerLoad)
        {
            return Result<PublishLoadCycleResult>.Failure(
                new DomainError("Marketplace.Publishing.MaxCyclesReached", ErrorKind.Unprocessable));
        }

        var coordinator = new MarketplacePublishingCoordinator(db, timeProvider, geoReader, escrowGateway);
        return await coordinator.CreateAndPersistCycleAsync(command, latestCycle.CycleNumber + 1, ct);
    }

    public async Task<Result> AbortOrphanedPublishCycleAsync(
        Guid publishingCycleId,
        Guid actorUserId,
        string reasonCode,
        string reasonNotes,
        CancellationToken ct = default)
    {
        var cycle = await db.LoadPublishingCycles
            .FirstOrDefaultAsync(c => c.PublishingCycleId == publishingCycleId, ct);
        if (cycle is null || cycle.CycleStatus != "Published")
        {
            return Result.Success();
        }

        var nowUtc = timeProvider.GetUtcNow();
        cycle.AbortUncommittedPublish(actorUserId, reasonCode, reasonNotes, nowUtc);
        await ExpirePendingBidsAsync(cycle.PublishingCycleId, nowUtc, ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (cycle.PreHoldOperationId.HasValue && escrowGateway is not null)
        {
            await escrowGateway.ReleasePublishPreHoldAsync(new ReleasePublishPreHoldCommand(
                cycle.PreHoldOperationId.Value,
                actorUserId,
                $"PublishPreHold released on aborted cycle ({reasonCode})."), ct);
        }

        return Result.Success();
    }

    private async Task ExpirePendingBidsAsync(Guid publishingCycleId, DateTimeOffset nowUtc, CancellationToken ct)
    {
        var pendingBids = await db.Bids
            .Where(b => b.PublishingCycleId == publishingCycleId && b.BidStatus == "Pending")
            .ToListAsync(ct);
        foreach (var bid in pendingBids)
        {
            bid.MarkExpiredOrClosed(nowUtc);
        }
    }
}
