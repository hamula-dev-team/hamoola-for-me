using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;

/// <summary>Bounded read projection powering the live ShipperWeb operational dashboard.</summary>
internal sealed class ShipperDashboardSummaryService(
    ITransportRequestsDbContext db,
    ICurrentActorContext actor)
{
    public async Task<Result<ShipperDashboardSummaryDto>> GetSummaryAsync(CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<ShipperDashboardSummaryDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var ownerAccountId = actor.AccountId ?? actor.ActorUserId.Value;
        var baseQuery = db.Loads
            .AsNoTracking()
            .Where(l => !l.IsDeleted && l.OwnerAccountId == ownerAccountId && l.LoadSource == "ShipperLoad");

        var countsByStatus = await baseQuery
            .GroupBy(l => l.LoadStatus)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        int CountFor(string status) => countsByStatus.FirstOrDefault(x => x.Status == status)?.Count ?? 0;

        var batchesCount = await db.LoadCreationBatches
            .AsNoTracking()
            .CountAsync(b => b.OwnerAccountId == ownerAccountId, ct);

        var recentLoads = await baseQuery
            .OrderByDescending(l => l.UpdatedAtUtc)
            .Take(6)
            .Select(l => new ShipperDashboardRecentLoadDto(
                l.LoadId,
                l.PublicLoadNumber ?? string.Empty,
                l.LoadStatus,
                l.IsNegotiable,
                l.FreightPriceAmount,
                l.LoadCurrency,
                l.EstimatedTotalWeightKg,
                l.PickupWindowStartUtc,
                l.CreationBatchId,
                l.BatchSequenceNumber,
                l.UpdatedAtUtc))
            .ToListAsync(ct);

        return Result<ShipperDashboardSummaryDto>.Success(new ShipperDashboardSummaryDto(
            TotalLoads: countsByStatus.Sum(x => x.Count),
            DraftCount: CountFor("Draft"),
            PublishedCount: CountFor("Published"),
            EscrowFundedCount: CountFor("EscrowFunded"),
            InTransitCount: CountFor("InTransit"),
            DisputedCount: CountFor("Disputed"),
            CompletedCount: CountFor("Completed"),
            CreationBatchesCount: batchesCount,
            RecentLoads: recentLoads));
    }
}
