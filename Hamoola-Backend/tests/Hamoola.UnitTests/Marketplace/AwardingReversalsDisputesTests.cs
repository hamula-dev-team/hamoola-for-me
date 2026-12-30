using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Marketplace.Domain.Awarding;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class AwardingReversalsDisputesTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 23, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void LoadAward_CreateActiveFunded_ComputesTotalEscrowAndNetPayout()
    {
        var awardRes = LoadAward.CreateActiveFunded(
            awardId: Guid.CreateVersion7(),
            loadId: Guid.CreateVersion7(),
            publishingCycleId: Guid.CreateVersion7(),
            awardSource: "BidAcceptance",
            winningBidId: Guid.CreateVersion7(),
            ownerAccountId: Guid.CreateVersion7(),
            awardedByActorUserId: Guid.CreateVersion7(),
            winningProviderAccountId: Guid.CreateVersion7(),
            winningProviderType: "TransportPartner",
            winningVehicleId: null,
            agreedFreightAmount: 10_000m,
            loadCurrency: "sar",
            settingsVersionSnapshot: 3,
            ownerCommissionRateSnapshot: 0.05m,
            providerCommissionRateSnapshot: 0.08m,
            escrowOperationId: Guid.CreateVersion7(),
            escrowFundedAtUtc: Now,
            operationalCommitmentSnapshotJson: "{}",
            idempotencyKey: "accept-bid-1",
            nowUtc: Now);

        Assert.True(awardRes.IsSuccess);
        var award = awardRes.Value!;
        Assert.Equal("ActiveEscrowFunded", award.AwardStatus);
        Assert.Equal("SAR", award.LoadCurrency);
        Assert.Equal(500m, award.OwnerFeeAmount);
        Assert.Equal(10_500m, award.TotalOwnerEscrowAmount);
        Assert.Equal(800m, award.EstimatedProviderCommissionAmount);
        Assert.Equal(9_200m, award.EstimatedNetPayoutAmount);
        Assert.Equal(1, award.AwardVersion);
    }

    [Fact]
    public void LoadAward_CreateActiveFunded_RejectsBidSourceMismatchAndVehicleRuleViolations()
    {
        // InstantBook must NOT have a WinningBidId.
        var instantWithBid = LoadAward.CreateActiveFunded(
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            "InstantBook", Guid.CreateVersion7(),
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            "TransportPartner", null, 5_000m, "SAR", 1, 0.05m, 0.05m,
            Guid.CreateVersion7(), Now, "{}", "k1", Now);
        Assert.False(instantWithBid.IsSuccess);
        Assert.Equal("Marketplace.Awards.BidSourceMismatch", instantWithBid.Error!.Code);

        // IndependentDriver MUST have a WinningVehicleId.
        var driverWithoutVehicle = LoadAward.CreateActiveFunded(
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            "InstantBook", null,
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            "IndependentDriver", null, 5_000m, "SAR", 1, 0.05m, 0.05m,
            Guid.CreateVersion7(), Now, "{}", "k2", Now);
        Assert.False(driverWithoutVehicle.IsSuccess);
        Assert.Equal("Marketplace.Awards.VehicleRuleViolation", driverWithoutVehicle.Error!.Code);
    }

    [Fact]
    public void LoadReversalRequest_FullLifecycle_EnforcesSelfReviewBlockAndSuperAdminDecision()
    {
        var requesterUserId = Guid.CreateVersion7();
        var counterpartyUserId = Guid.CreateVersion7();
        var adminUserId = Guid.CreateVersion7();
        var superAdminUserId = Guid.CreateVersion7();

        var submitRes = LoadReversalRequest.Submit(
            awardId: Guid.CreateVersion7(),
            loadId: Guid.CreateVersion7(),
            requestedByAccountId: Guid.CreateVersion7(),
            requestedByActorUserId: requesterUserId,
            requestedByRole: "LoadOwner",
            counterpartyAccountId: Guid.CreateVersion7(),
            reasonCode: "CargoNotReady",
            reasonDetails: "Warehouse crane maintenance delayed loading by 48h.",
            responseWindowMinutes: 60,
            settingsVersionSnapshot: 2,
            suggestedCompensationRate: 0.10m,
            isWithinFreeReversalWindow: false,
            nowUtc: Now);

        Assert.True(submitRes.IsSuccess);
        var req = submitRes.Value!;
        Assert.Equal("PendingCounterpartyResponse", req.RequestStatus);
        Assert.Equal(Now.AddMinutes(60), req.ResponseDeadlineUtc);

        // Counterparty approves -> MutuallyAgreedPendingAdmin (version 2)
        var respondRes = req.RespondByCounterparty(1, counterpartyUserId, approve: true, "Agreed.", Now.AddMinutes(10));
        Assert.True(respondRes.IsSuccess);
        Assert.Equal("MutuallyAgreedPendingAdmin", req.RequestStatus);
        Assert.Equal(2, req.RequestVersion);

        // Admin triage (version 3)
        var triageRes = req.RecordAdminTriage(2, adminUserId, "Verified mutual consent.", Now.AddMinutes(20));
        Assert.True(triageRes.IsSuccess);
        Assert.Equal(3, req.RequestVersion);

        // No self-review: requester cannot decide their own reversal even as SuperAdmin.
        var selfReviewRes = req.DecideBySuperAdmin(
            expectedVersion: 3,
            superAdminUserId: requesterUserId,
            approveCancellation: true,
            decisionNotes: "Self-approving",
            financialDecisionType: "FullRefundToOwner",
            compensationAmount: 0m,
            cancellationFeeAmount: 0m,
            decisionCurrency: "SAR",
            postReversalLoadOutcome: "EligibleForRepublish",
            escrowDispositionOperationId: Guid.CreateVersion7(),
            nowUtc: Now.AddMinutes(30));
        Assert.False(selfReviewRes.IsSuccess);
        Assert.Equal("Marketplace.Reversals.SelfReviewForbidden", selfReviewRes.Error!.Code);
        Assert.Equal(ErrorKind.Forbidden, selfReviewRes.Error.Kind);

        // Independent SuperAdmin approves cancellation + financial disposition.
        var dispositionId = Guid.CreateVersion7();
        var decideRes = req.DecideBySuperAdmin(
            expectedVersion: 3,
            superAdminUserId: superAdminUserId,
            approveCancellation: true,
            decisionNotes: "Approved full refund to owner.",
            financialDecisionType: "FullRefundToOwner",
            compensationAmount: 0m,
            cancellationFeeAmount: 0m,
            decisionCurrency: "SAR",
            postReversalLoadOutcome: "EligibleForRepublish",
            escrowDispositionOperationId: dispositionId,
            nowUtc: Now.AddMinutes(30));
        Assert.True(decideRes.IsSuccess);
        Assert.Equal("ApprovedCancelledBySuperAdmin", req.RequestStatus);
        Assert.Equal(dispositionId, req.EscrowDispositionOperationId);
        Assert.Equal(4, req.RequestVersion);
    }

    [Fact]
    public void LoadReversalRequest_EscalateIfTimedOut_TransitionsOnlyAfterDeadline()
    {
        var req = LoadReversalRequest.Submit(
            Guid.CreateVersion7(), Guid.CreateVersion7(),
            Guid.CreateVersion7(), Guid.CreateVersion7(), "WinningProvider",
            Guid.CreateVersion7(), "ScheduleConflict", "Truck mechanical failure.",
            responseWindowMinutes: 30, settingsVersionSnapshot: 1,
            suggestedCompensationRate: 0.05m, isWithinFreeReversalWindow: false,
            nowUtc: Now).Value!;

        Assert.False(req.EscalateIfTimedOut(Now.AddMinutes(29)));
        Assert.Equal("PendingCounterpartyResponse", req.RequestStatus);

        Assert.True(req.EscalateIfTimedOut(Now.AddMinutes(30)));
        Assert.Equal("EscalatedToAdminOnTimeout", req.RequestStatus);
        Assert.Equal(2, req.RequestVersion);
    }

    [Fact]
    public void LoadDispute_FullLifecycle_EnforcesSelfDecisionBlockAndSuperAdminResolution()
    {
        var raiserUserId = Guid.CreateVersion7();
        var adminUserId = Guid.CreateVersion7();
        var superAdminUserId = Guid.CreateVersion7();

        var openRes = LoadDispute.Open(
            loadId: Guid.CreateVersion7(),
            awardId: Guid.CreateVersion7(),
            escrowOperationId: Guid.CreateVersion7(),
            disputeCategory: "FinancialClaim",
            raisedByAccountId: Guid.CreateVersion7(),
            raisedByActorUserId: raiserUserId,
            raisedByRole: "LoadOwner",
            againstAccountId: Guid.CreateVersion7(),
            claimSummary: "Partial cargo damage reported at destination.",
            evidenceSnapshotJson: "{\"photos\":2}",
            resolutionCurrency: "sar",
            nowUtc: Now);

        Assert.True(openRes.IsSuccess);
        var dispute = openRes.Value!;
        Assert.StartsWith("DSP-", dispute.DisputeCode);
        Assert.Equal("OpenPendingAdminReview", dispute.DisputeStatus);

        // Admin recommends split settlement.
        var recRes = dispute.SubmitAdminRecommendation(
            expectedVersion: 1,
            adminUserId: adminUserId,
            investigationNotes: "Reviewed delivery photos and weight ticket.",
            recommendedOutcome: "SplitSettlement",
            recommendedOwnerAmount: 3_000m,
            recommendedProviderAmount: 7_000m,
            nowUtc: Now.AddHours(1));
        Assert.True(recRes.IsSuccess);
        Assert.Equal("RecommendedForSuperAdmin", dispute.DisputeStatus);
        Assert.Equal(2, dispute.ConcurrencyVersion);

        // No self-decision: raiser cannot resolve their own dispute.
        var selfResolve = dispute.ResolveBySuperAdmin(
            expectedVersion: 2,
            superAdminUserId: raiserUserId,
            rejectDispute: false,
            finalOutcome: "SplitSettlement",
            finalOwnerRefundAmount: 3_000m,
            finalProviderReleaseAmount: 7_000m,
            resolutionNotes: "Self resolution attempt.",
            escrowDispositionOperationId: Guid.CreateVersion7(),
            nowUtc: Now.AddHours(2));
        Assert.False(selfResolve.IsSuccess);
        Assert.Equal("Marketplace.Disputes.SelfDecisionForbidden", selfResolve.Error!.Code);

        // SuperAdmin resolves with settlement.
        var dispositionId = Guid.CreateVersion7();
        var resolveRes = dispute.ResolveBySuperAdmin(
            expectedVersion: 2,
            superAdminUserId: superAdminUserId,
            rejectDispute: false,
            finalOutcome: "SplitSettlement",
            finalOwnerRefundAmount: 3_000m,
            finalProviderReleaseAmount: 7_000m,
            resolutionNotes: "Approved 30/70 split based on inspection report.",
            escrowDispositionOperationId: dispositionId,
            nowUtc: Now.AddHours(2));
        Assert.True(resolveRes.IsSuccess);
        Assert.Equal("ResolvedWithSettlement", dispute.DisputeStatus);
        Assert.Equal(dispositionId, dispute.EscrowDispositionOperationId);
        Assert.Equal(3, dispute.ConcurrencyVersion);
    }

    [Fact]
    public void PublishingCycleAndBid_MarkAwardedAndRejectCompetingBid_RespectConcurrency()
    {
        var cycle = LoadPublishingCycle.CreateOpenMarket(
            loadId: Guid.CreateVersion7(),
            ownerAccountId: Guid.CreateVersion7(),
            publishedByActorUserId: Guid.CreateVersion7(),
            cycleNumber: 1,
            pricingMode: "OpenBidding",
            audience: "AllProviders",
            distributionScope: "OpenMarketplaceOnly",
            biddingDeadlineUtc: Now.AddHours(12),
            preHoldOperationId: null,
            idempotencyKey: "cycle-1",
            nowUtc: Now,
            settingsVersionSnapshot: 1,
            ownerCommissionRateSnapshot: 0.05m,
            providerCommissionRateSnapshot: 0.05m);

        // Stale version fails with conflict.
        var staleRes = cycle.MarkAwarded(expectedCycleVersion: 99, Now.AddMinutes(5));
        Assert.False(staleRes.IsSuccess);
        Assert.Equal(ErrorKind.Conflict, staleRes.Error!.Kind);

        // Matching version transitions to Awarded.
        var okRes = cycle.MarkAwarded(expectedCycleVersion: 1, Now.AddMinutes(5));
        Assert.True(okRes.IsSuccess);
        Assert.Equal("Awarded", cycle.CycleStatus);
        Assert.Equal(2, cycle.CycleVersion);

        var winningBid = Bid.Submit(
            publishingCycleId: cycle.PublishingCycleId,
            loadId: cycle.LoadId,
            bidderAccountId: Guid.CreateVersion7(),
            submittedByActorUserId: Guid.CreateVersion7(),
            bidderType: "TransportPartner",
            submittedInPhase: "OpenMarketplace",
            isNetworkMemberAtSubmission: false,
            offeredAmount: 8_000m,
            loadCurrency: "SAR",
            proposedVehicleId: null,
            proposedTruckTypeId: null,
            proposedBodyTypeId: null,
            proposedTrailerTypeId: null,
            proposedVehicleSummary: "Actros 2024",
            driverNotes: null,
            idempotencyKey: "bid-win",
            nowUtc: Now.AddMinutes(1)).Value!;

        var losingBid = Bid.Submit(
            publishingCycleId: cycle.PublishingCycleId,
            loadId: cycle.LoadId,
            bidderAccountId: Guid.CreateVersion7(),
            submittedByActorUserId: Guid.CreateVersion7(),
            bidderType: "TransportPartner",
            submittedInPhase: "OpenMarketplace",
            isNetworkMemberAtSubmission: false,
            offeredAmount: 8_500m,
            loadCurrency: "SAR",
            proposedVehicleId: null,
            proposedTruckTypeId: null,
            proposedBodyTypeId: null,
            proposedTrailerTypeId: null,
            proposedVehicleSummary: "Volvo FH",
            driverNotes: null,
            idempotencyKey: "bid-lose",
            nowUtc: Now.AddMinutes(2)).Value!;

        var ownerUserId = Guid.CreateVersion7();
        Assert.True(winningBid.AcceptForAward(expectedBidVersion: 1, ownerUserId, Now.AddMinutes(5)).IsSuccess);
        Assert.Equal("Accepted", winningBid.BidStatus);

        losingBid.MarkRejectedByAnotherAward(ownerUserId, Now.AddMinutes(5));
        Assert.Equal("Rejected", losingBid.BidStatus);
    }
}
