using Hamoola.Modules.Marketplace.Application.Features.Awarding;
using Hamoola.Modules.Marketplace.Domain.Awarding;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

/// <summary>
/// Wave 2A verification covering enriched LoadAwardDto projection (load identity, bilingual route,
/// active reversal metadata, and active dispute status) for PartnerWeb &amp; ShipperWeb parity.
/// </summary>
public sealed class Wave2AAwardEnrichmentTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 30, 10, 0, 0, TimeSpan.Zero);

    [Fact]
    public void MapAward_ProjectsLoadIdentityRouteActiveReversalAndDispute()
    {
        var loadId = Guid.CreateVersion7();
        var cycleId = Guid.CreateVersion7();
        var ownerId = Guid.CreateVersion7();
        var partnerId = Guid.CreateVersion7();
        var actorId = Guid.CreateVersion7();
        var escrowId = Guid.CreateVersion7();

        var award = LoadAward.CreateActiveFunded(
            awardId: Guid.CreateVersion7(),
            loadId: loadId,
            publishingCycleId: cycleId,
            awardSource: "InstantBook",
            winningBidId: null,
            ownerAccountId: ownerId,
            awardedByActorUserId: actorId,
            winningProviderAccountId: partnerId,
            winningProviderType: "TransportPartner",
            winningVehicleId: null,
            agreedFreightAmount: 420_000m,
            loadCurrency: "YER",
            settingsVersionSnapshot: 1,
            ownerCommissionRateSnapshot: 0m,
            providerCommissionRateSnapshot: 0.05m,
            escrowOperationId: escrowId,
            escrowFundedAtUtc: Now,
            operationalCommitmentSnapshotJson: "{}",
            idempotencyKey: "wave2a-award-1",
            nowUtc: Now).Value!;

        var reversal = LoadReversalRequest.Submit(
            awardId: award.AwardId,
            loadId: loadId,
            requestedByAccountId: ownerId,
            requestedByActorUserId: actorId,
            requestedByRole: "LoadOwner",
            counterpartyAccountId: partnerId,
            reasonCode: "ShipperScheduleChanged",
            reasonDetails: "تأخر تخليص البضاعة في الميناء",
            responseWindowMinutes: 120,
            settingsVersionSnapshot: 1,
            suggestedCompensationRate: 0m,
            isWithinFreeReversalWindow: false,
            nowUtc: Now.AddHours(1)).Value!;

        var dispute = LoadDispute.Open(
            loadId: loadId,
            awardId: award.AwardId,
            escrowOperationId: escrowId,
            disputeCategory: "ExecutionException",
            raisedByAccountId: ownerId,
            raisedByActorUserId: actorId,
            raisedByRole: "LoadOwner",
            againstAccountId: partnerId,
            claimSummary: "تأخر وصول الناقل إلى بوابة التحميل",
            evidenceSnapshotJson: null,
            resolutionCurrency: "YER",
            nowUtc: Now.AddHours(2)).Value!;

        var dto = AwardingService.MapAward(
            award,
            publicLoadNumber: "HML-DEMO-024",
            originDisplayAr: "ميناء الحديدة",
            originDisplayEn: "Al Hudaydah Port",
            destinationDisplayAr: "صنعاء",
            destinationDisplayEn: "Sana'a",
            cargoCategoryAr: "منتجات زراعية",
            cargoCategoryEn: "Agricultural Produce",
            estimatedTotalWeightKg: 19_000m,
            pickupWindowStartUtc: Now.AddHours(4),
            winningProviderDisplayName: "شركة السعيد للنقل",
            ownerDisplayName: "أحمد محمد علي الشرعبي",
            activeReversal: reversal,
            activeDispute: dispute);

        Assert.Equal("HML-DEMO-024", dto.PublicLoadNumber);
        Assert.Equal("ميناء الحديدة", dto.OriginDisplayAr);
        Assert.Equal("Al Hudaydah Port", dto.OriginDisplayEn);
        Assert.Equal("صنعاء", dto.DestinationDisplayAr);
        Assert.Equal("Sana'a", dto.DestinationDisplayEn);
        Assert.Equal("منتجات زراعية", dto.CargoCategoryAr);
        Assert.Equal(19_000m, dto.EstimatedTotalWeightKg);
        Assert.Equal("شركة السعيد للنقل", dto.WinningProviderDisplayName);
        Assert.Equal("أحمد محمد علي الشرعبي", dto.OwnerDisplayName);
        Assert.Equal(reversal.ReversalRequestId, dto.ReversalRequestId);
        Assert.Equal(reversal.ReversalRequestId, dto.ActiveReversalRequestId);
        Assert.Equal("PendingCounterpartyResponse", dto.ActiveReversalStatus);
        Assert.Equal("LoadOwner", dto.ActiveReversalRequestedByRole);
        Assert.Equal(1, dto.ActiveReversalVersion);
        Assert.Equal(dispute.DisputeId, dto.ActiveDisputeId);
        Assert.Equal(dispute.DisputeCode, dto.ActiveDisputeCode);
        Assert.Equal("OpenPendingAdminReview", dto.ActiveDisputeStatus);
    }
}
