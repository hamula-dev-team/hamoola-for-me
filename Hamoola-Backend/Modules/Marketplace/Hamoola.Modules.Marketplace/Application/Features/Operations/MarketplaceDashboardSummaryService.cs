using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Marketplace.Application.Features.Operations;

public sealed record AdminMarketplaceDashboardSummaryDto(
    int ActivePublishedLoadsCount,
    int ActivePreHoldCyclesCount,
    int ActivePendingBidsCount,
    int ActiveEscrowFundedAwardsCount,
    int ActiveHoldsCount,
    int PendingReversalsCount,
    int OpenDisputesCount,
    int OutboxPendingCount,
    int OutboxDeadLetterCount);

public sealed record PartnerDashboardRecentBidDto(
    Guid BidId,
    Guid PublishingCycleId,
    string PublicLoadNumber,
    decimal OfferedAmount,
    string LoadCurrency,
    string BidStatus,
    DateTimeOffset UpdatedAtUtc);

public sealed record PartnerMarketplaceDashboardSummaryDto(
    int AvailableMarketplaceLoadsCount,
    int InstantBookAvailableCount,
    int MyPendingBidsCount,
    int MyAcceptedAwardsCount,
    int MyOpenDisputesCount,
    IReadOnlyList<PartnerDashboardRecentBidDto> RecentBids);

/// <summary>Bounded KPI projections for AdminWeb and PartnerWeb live dashboards.</summary>
internal sealed class MarketplaceDashboardSummaryService(
    IMarketplaceDbContext db,
    ICurrentActorContext actor,
    TimeProvider timeProvider)
{
    public async Task<Result<AdminMarketplaceDashboardSummaryDto>> GetAdminSummaryAsync(CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.IsInAnyRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.FinanceAdmin))
        {
            return Result<AdminMarketplaceDashboardSummaryDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var activePublished = await db.LoadPublishingCycles.AsNoTracking()
            .CountAsync(c => c.CycleStatus == "Published" && (c.BiddingDeadlineUtc == null || c.BiddingDeadlineUtc > nowUtc), ct);
        var activePreHolds = await db.LoadPublishingCycles.AsNoTracking()
            .CountAsync(c => c.CycleStatus == "Published" && c.PreHoldOperationId != null, ct);
        var pendingBids = await db.Bids.AsNoTracking()
            .CountAsync(b => b.BidStatus == "Pending", ct);
        var fundedAwards = await db.LoadAwards.AsNoTracking()
            .CountAsync(a => a.AwardStatus == "ActiveEscrowFunded", ct);
        var activeHolds = await db.LoadHolds.AsNoTracking()
            .CountAsync(h => h.IsActive, ct);
        var pendingReversals = await db.LoadReversalRequests.AsNoTracking()
            .CountAsync(r => r.RequestStatus == "PendingCounterpartyResponse"
                          || r.RequestStatus == "MutuallyAgreedPendingAdmin"
                          || r.RequestStatus == "EscalatedToAdminOnTimeout"
                          || r.RequestStatus == "EscalatedToAdminOnRejection", ct);
        var openDisputes = await db.LoadDisputes.AsNoTracking()
            .CountAsync(d => d.DisputeStatus == "OpenPendingAdminReview"
                          || d.DisputeStatus == "UnderInvestigation"
                          || d.DisputeStatus == "RecommendedForSuperAdmin", ct);
        var outboxPending = await db.OutboxMessages.AsNoTracking()
            .CountAsync(m => m.MessageStatus == "Pending" || m.MessageStatus == "RetryScheduled", ct);
        var outboxDeadLetter = await db.OutboxMessages.AsNoTracking()
            .CountAsync(m => m.MessageStatus == "DeadLetter", ct);

        return Result<AdminMarketplaceDashboardSummaryDto>.Success(new AdminMarketplaceDashboardSummaryDto(
            activePublished,
            activePreHolds,
            pendingBids,
            fundedAwards,
            activeHolds,
            pendingReversals,
            openDisputes,
            outboxPending,
            outboxDeadLetter));
    }

    public async Task<Result<PartnerMarketplaceDashboardSummaryDto>> GetPartnerSummaryAsync(CancellationToken ct = default)
    {
        if (!actor.IsAuthenticated || !actor.AccountId.HasValue)
        {
            return Result<PartnerMarketplaceDashboardSummaryDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var partnerAccountId = actor.AccountId.Value;
        var nowUtc = timeProvider.GetUtcNow();

        var visibleCyclesQuery = db.LoadPublishingCycles.AsNoTracking()
            .Where(c => c.CycleStatus == "Published"
                     && c.OwnerAccountId != partnerAccountId
                     && (c.BiddingDeadlineUtc == null || c.BiddingDeadlineUtc > nowUtc)
                     && c.Audience != "IndependentDriversOnly");

        var availableLoads = await visibleCyclesQuery.CountAsync(ct);
        var instantBookAvailable = await visibleCyclesQuery.CountAsync(c => c.PricingMode == "FixedPriceInstantBook", ct);

        var myPendingBids = await db.Bids.AsNoTracking()
            .CountAsync(b => b.BidderAccountId == partnerAccountId && b.BidStatus == "Pending", ct);
        var myAwards = await db.LoadAwards.AsNoTracking()
            .CountAsync(a => a.WinningProviderAccountId == partnerAccountId && a.AwardStatus == "ActiveEscrowFunded", ct);
        var myDisputes = await db.LoadDisputes.AsNoTracking()
            .CountAsync(d => (d.RaisedByAccountId == partnerAccountId || d.AgainstAccountId == partnerAccountId)
                          && (d.DisputeStatus == "OpenPendingAdminReview" || d.DisputeStatus == "UnderInvestigation" || d.DisputeStatus == "RecommendedForSuperAdmin"), ct);

        var recentRaw = await db.Bids.AsNoTracking()
            .Where(b => b.BidderAccountId == partnerAccountId)
            .OrderByDescending(b => b.UpdatedAtUtc)
            .Take(5)
            .ToListAsync(ct);

        var cycleIds = recentRaw.Select(b => b.PublishingCycleId).Distinct().ToList();
        var loadNumbers = cycleIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await db.LoadPublishingSnapshots.AsNoTracking()
                .Where(s => cycleIds.Contains(s.PublishingCycleId))
                .ToDictionaryAsync(s => s.PublishingCycleId, s => s.PublicLoadNumber, ct);

        var recentBids = recentRaw.Select(b => new PartnerDashboardRecentBidDto(
            b.BidId,
            b.PublishingCycleId,
            loadNumbers.TryGetValue(b.PublishingCycleId, out var num) ? num : string.Empty,
            b.OfferedAmount,
            b.LoadCurrency,
            b.BidStatus,
            b.UpdatedAtUtc)).ToList();

        return Result<PartnerMarketplaceDashboardSummaryDto>.Success(new PartnerMarketplaceDashboardSummaryDto(
            availableLoads,
            instantBookAvailable,
            myPendingBids,
            myAwards,
            myDisputes,
            recentBids));
    }
}
