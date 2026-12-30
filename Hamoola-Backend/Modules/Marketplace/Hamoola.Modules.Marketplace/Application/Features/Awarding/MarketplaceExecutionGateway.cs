using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Marketplace.Application.Features.Awarding;

/// <summary>
/// Cross-module gateway exposing funded award context, dispute/reversal guards,
/// and terminal award completion to <c>Hamoola.Modules.Execution</c>.
/// </summary>
internal sealed class MarketplaceExecutionGateway(IMarketplaceDbContext db) : IMarketplaceExecutionGateway
{
    private static readonly string[] OpenDisputeStatuses =
        ["OpenPendingAdminReview", "UnderInvestigation", "RecommendedForSuperAdmin"];

    private static readonly string[] OpenReversalStatuses =
        ["PendingCounterpartyResponse", "MutuallyAgreedPendingAdmin", "EscalatedToAdminOnTimeout", "DisputedToAdmin"];

    public async Task<AwardExecutionContextDto?> GetAwardContextByLoadAsync(
        Guid loadId,
        CancellationToken ct = default)
    {
        var award = await db.LoadAwards
            .AsNoTracking()
            .Where(a => a.LoadId == loadId)
            .OrderByDescending(a => a.AwardStatus == "ActiveEscrowFunded")
            .ThenByDescending(a => a.AwardedAtUtc)
            .FirstOrDefaultAsync(ct);

        return award is null ? null : await BuildContextAsync(award, ct);
    }

    public async Task<AwardExecutionContextDto?> GetAwardContextByAwardIdAsync(
        Guid awardId,
        CancellationToken ct = default)
    {
        var award = await db.LoadAwards
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.AwardId == awardId, ct);

        return award is null ? null : await BuildContextAsync(award, ct);
    }

    public async Task<IReadOnlyList<AwardExecutionContextDto>> ListActiveFundedAwardsForProviderAsync(
        Guid providerAccountId,
        CancellationToken ct = default)
    {
        var awards = await db.LoadAwards
            .AsNoTracking()
            .Where(a => a.WinningProviderAccountId == providerAccountId
                     && (a.AwardStatus == "ActiveEscrowFunded" || a.AwardStatus == "Completed"))
            .OrderByDescending(a => a.AwardedAtUtc)
            .Take(50)
            .ToListAsync(ct);

        var result = new List<AwardExecutionContextDto>(awards.Count);
        foreach (var award in awards)
        {
            result.Add(await BuildContextAsync(award, ct));
        }

        return result;
    }

    public async Task<Result> MarkAwardCompletedAsync(
        Guid awardId,
        DateTimeOffset completedAtUtc,
        CancellationToken ct = default)
    {
        var award = await db.LoadAwards.FirstOrDefaultAsync(a => a.AwardId == awardId, ct);
        if (award is null)
        {
            return Result.Failure(new DomainError("Marketplace.Awards.NotFound", ErrorKind.NotFound));
        }

        if (award.AwardStatus == "Completed")
        {
            return Result.Success();
        }

        var markRes = award.MarkCompleted(completedAtUtc);
        if (!markRes.IsSuccess)
        {
            return markRes;
        }

        await db.SaveChangesAsync(ct);
        return Result.Success();
    }

    private async Task<AwardExecutionContextDto> BuildContextAsync(
        Domain.Awarding.LoadAward award,
        CancellationToken ct)
    {
        var snapshot = await db.LoadPublishingSnapshots
            .AsNoTracking()
            .Where(s => s.PublishingCycleId == award.PublishingCycleId)
            .Select(s => new
            {
                s.PublicLoadNumber,
                s.LoadSource,
                s.PickupWindowStartUtc,
                s.DeliveryDeadlineUtc,
            })
            .FirstOrDefaultAsync(ct);

        var hasOpenDispute = await db.LoadDisputes
            .AsNoTracking()
            .AnyAsync(d => d.LoadId == award.LoadId && OpenDisputeStatuses.Contains(d.DisputeStatus), ct);

        var hasActiveReversal = await db.LoadReversalRequests
            .AsNoTracking()
            .AnyAsync(r => r.AwardId == award.AwardId && OpenReversalStatuses.Contains(r.RequestStatus), ct);

        return new AwardExecutionContextDto(
            AwardId: award.AwardId,
            LoadId: award.LoadId,
            PublishingCycleId: award.PublishingCycleId,
            PublicLoadNumber: snapshot?.PublicLoadNumber ?? $"HML-{award.LoadId.ToString("N")[..8].ToUpperInvariant()}",
            OwnerAccountId: award.OwnerAccountId,
            WinningProviderAccountId: award.WinningProviderAccountId,
            WinningProviderType: award.WinningProviderType,
            WinningVehicleId: award.WinningVehicleId,
            AwardStatus: award.AwardStatus,
            EscrowOperationId: award.EscrowOperationId,
            AgreedFreightAmount: award.AgreedFreightAmount,
            OwnerFeeAmount: award.OwnerFeeAmount,
            TotalOwnerEscrowAmount: award.TotalOwnerEscrowAmount,
            ProviderCommissionAmount: award.EstimatedProviderCommissionAmount,
            EstimatedNetPayoutAmount: award.EstimatedNetPayoutAmount,
            CurrencyCode: award.LoadCurrency,
            PickupWindowStartUtc: snapshot?.PickupWindowStartUtc,
            DeliveryDeadlineUtc: snapshot?.DeliveryDeadlineUtc,
            AwardedAtUtc: award.AwardedAtUtc,
            HasOpenDispute: hasOpenDispute,
            HasActiveReversal: hasActiveReversal,
            LoadSource: snapshot?.LoadSource ?? "ShipperLoad");
    }
}
