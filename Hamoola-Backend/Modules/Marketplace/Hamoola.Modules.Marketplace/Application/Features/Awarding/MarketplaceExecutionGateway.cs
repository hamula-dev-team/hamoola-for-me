using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Marketplace.Application.Features.Awarding;

/// <summary>
/// Cross-module gateway exposing funded award context, dispute/reversal guards,
/// and terminal award completion to <c>Hamoola.Modules.Execution</c>.
/// </summary>
internal sealed class MarketplaceExecutionGateway(
    IMarketplaceDbContext db,
    ICatalogDisplayReader? catalogDisplay = null) : IMarketplaceExecutionGateway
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
                s.OriginRegionId,
                s.OriginCityId,
                s.OriginLogisticsHubId,
                s.DestinationRegionId,
                s.DestinationCityId,
                s.DestinationLogisticsHubId,
                s.PrimaryCargoCategoryId,
                s.CustomCargoCategoryName,
                s.EstimatedTotalWeightKg,
                s.TruckTypeId,
                s.BodyTypeId,
                s.TrailerTypeId,
                s.CustomTruckSpecification,
            })
            .FirstOrDefaultAsync(ct);

        var hasOpenDispute = await db.LoadDisputes
            .AsNoTracking()
            .AnyAsync(d => d.LoadId == award.LoadId && OpenDisputeStatuses.Contains(d.DisputeStatus), ct);

        var hasActiveReversal = await db.LoadReversalRequests
            .AsNoTracking()
            .AnyAsync(r => r.AwardId == award.AwardId && OpenReversalStatuses.Contains(r.RequestStatus), ct);

        string? originAr = null, originEn = null, destAr = null, destEn = null;
        string? cargoAr = null, cargoEn = null, truckAr = null, truckEn = null;

        if (snapshot is not null)
        {
            PublicCatalogLabels? labels = null;
            if (catalogDisplay is not null)
            {
                var regionIds = new[] { snapshot.OriginRegionId, snapshot.DestinationRegionId }
                    .Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToArray();
                var cityIds = new[] { snapshot.OriginCityId, snapshot.DestinationCityId }
                    .Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToArray();
                var hubIds = new[] { snapshot.OriginLogisticsHubId, snapshot.DestinationLogisticsHubId }
                    .Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToArray();
                var catIds = snapshot.PrimaryCargoCategoryId != Guid.Empty
                    ? new[] { snapshot.PrimaryCargoCategoryId }
                    : [];
                var truckIds = snapshot.TruckTypeId.HasValue ? new[] { snapshot.TruckTypeId.Value } : [];
                var bodyIds = snapshot.BodyTypeId.HasValue ? new[] { snapshot.BodyTypeId.Value } : [];
                var trailerIds = snapshot.TrailerTypeId.HasValue ? new[] { snapshot.TrailerTypeId.Value } : [];

                labels = await catalogDisplay.GetPublicLabelsAsync(
                    new CatalogDisplayLookupRequest(regionIds, cityIds, hubIds, catIds, truckIds, bodyIds, trailerIds, []),
                    ct);
            }

            (originAr, originEn) = ResolveStop(snapshot.OriginLogisticsHubId, snapshot.OriginCityId, snapshot.OriginRegionId, labels);
            (destAr, destEn) = ResolveStop(snapshot.DestinationLogisticsHubId, snapshot.DestinationCityId, snapshot.DestinationRegionId, labels);

            if (labels is not null && labels.CargoCategories.TryGetValue(snapshot.PrimaryCargoCategoryId, out var cat))
            {
                cargoAr = cat.Ar;
                cargoEn = cat.En;
            }
            else if (!string.IsNullOrWhiteSpace(snapshot.CustomCargoCategoryName))
            {
                cargoAr = snapshot.CustomCargoCategoryName;
                cargoEn = snapshot.CustomCargoCategoryName;
            }

            var truckPartsAr = new List<string>(3);
            var truckPartsEn = new List<string>(3);
            if (labels is not null)
            {
                if (snapshot.TruckTypeId.HasValue && labels.TruckTypes.TryGetValue(snapshot.TruckTypeId.Value, out var tr))
                {
                    truckPartsAr.Add(tr.Ar);
                    truckPartsEn.Add(tr.En);
                }
                if (snapshot.BodyTypeId.HasValue && labels.BodyTypes.TryGetValue(snapshot.BodyTypeId.Value, out var bd))
                {
                    truckPartsAr.Add(bd.Ar);
                    truckPartsEn.Add(bd.En);
                }
                if (snapshot.TrailerTypeId.HasValue && labels.TrailerTypes.TryGetValue(snapshot.TrailerTypeId.Value, out var tl))
                {
                    truckPartsAr.Add(tl.Ar);
                    truckPartsEn.Add(tl.En);
                }
            }
            if (!string.IsNullOrWhiteSpace(snapshot.CustomTruckSpecification))
            {
                truckPartsAr.Add(snapshot.CustomTruckSpecification);
                truckPartsEn.Add(snapshot.CustomTruckSpecification);
            }
            if (truckPartsAr.Count > 0) truckAr = string.Join(" • ", truckPartsAr);
            if (truckPartsEn.Count > 0) truckEn = string.Join(" • ", truckPartsEn);
        }

        return new AwardExecutionContextDto(
            AwardId: award.AwardId,
            LoadId: award.LoadId,
            PublishingCycleId: award.PublishingCycleId,
            PublicLoadNumber: snapshot?.PublicLoadNumber ?? $"HML-{award.LoadId.ToString("N")[^6..].ToUpperInvariant()}",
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
            LoadSource: snapshot?.LoadSource ?? "ShipperLoad",
            OriginDisplayAr: originAr,
            OriginDisplayEn: originEn,
            DestinationDisplayAr: destAr,
            DestinationDisplayEn: destEn,
            CargoCategoryAr: cargoAr,
            CargoCategoryEn: cargoEn,
            EstimatedTotalWeightKg: snapshot?.EstimatedTotalWeightKg,
            TruckSpecAr: truckAr,
            TruckSpecEn: truckEn);
    }

    private static (string? Ar, string? En) ResolveStop(
        Guid? hubId,
        Guid? cityId,
        Guid? regionId,
        PublicCatalogLabels? labels)
    {
        if (labels is null) return (null, null);
        if (hubId.HasValue && labels.LogisticsHubs.TryGetValue(hubId.Value, out var hub)) return (hub.Ar, hub.En);
        if (cityId.HasValue && labels.Cities.TryGetValue(cityId.Value, out var city)) return (city.Ar, city.En);
        if (regionId.HasValue && labels.Regions.TryGetValue(regionId.Value, out var reg)) return (reg.Ar, reg.En);
        return (null, null);
    }
}
