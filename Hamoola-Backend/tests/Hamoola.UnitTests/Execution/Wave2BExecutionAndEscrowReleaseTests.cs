using Hamoola.Modules.Execution.Domain.Assignments;
using Hamoola.Modules.Execution.Domain.Claims;
using Hamoola.Modules.Execution.Domain.Delivery;
using Hamoola.Modules.Finance.Domain.Escrow;
using Xunit;

namespace Hamoola.UnitTests.Execution;

public sealed class Wave2BExecutionAndEscrowReleaseTests
{
    private static readonly DateTimeOffset BaseNow = new(2026, 12, 30, 8, 0, 0, TimeSpan.Zero);

    [Fact]
    public void LoadAssignment_RequiresAllFiveReadinessChecksAndSequentialMilestones()
    {
        var assignment = LoadAssignment.InitializeForFundedAward(
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            Guid.CreateVersion7(), Guid.CreateVersion7(), "TransportPartner",
            "HML-EXEC-001", BaseNow.AddHours(2), BaseNow.AddHours(18), BaseNow);

        var incomplete = assignment.AssignDriverAndVehicle(
            null, "صالح اليافعي", "+967771234567", null, "14-88210", null, "جاهز",
            new ReadinessChecklistSnapshot(true, true, false, true, true), BaseNow);
        Assert.False(incomplete.IsSuccess);
        Assert.Equal("Execution.Assignment.ReadinessIncomplete", incomplete.Error!.Code);

        var allReady = new ReadinessChecklistSnapshot(true, true, true, true, true);
        var assigned = assignment.AssignDriverAndVehicle(
            null, "صالح اليافعي", "+967771234567", null, "14-88210", null, "انطلاق صباحاً",
            allReady, BaseNow.AddMinutes(5));
        Assert.True(assigned.IsSuccess);
        Assert.Equal("Assigned", assignment.ExecutionStatus);

        // Skipping milestone must fail
        var skip = assignment.AdvanceMilestone("InTransit", BaseNow.AddMinutes(10));
        Assert.False(skip.IsSuccess);
        Assert.Equal("Execution.Milestone.InvalidTransition", skip.Error!.Code);

        // Reassignment before loading succeeds
        var reassign = assignment.AssignDriverAndVehicle(
            null, "منصور الحداد", "+967779876543", null, "11-55201", null, "تبديل سائق",
            allReady, BaseNow.AddMinutes(15));
        Assert.True(reassign.IsSuccess);
        Assert.Equal(1, assignment.ReassignmentCount);

        // Walk full PH07 sequence cleanly
        Assert.True(assignment.AdvanceMilestone("EnRouteToPickup", BaseNow.AddMinutes(20)).IsSuccess);
        Assert.True(assignment.AdvanceMilestone("ArrivedAtPickup", BaseNow.AddMinutes(40)).IsSuccess);
        Assert.True(assignment.AdvanceMilestone("LoadingStarted", BaseNow.AddMinutes(50)).IsSuccess);

        // Reassignment after loading started must fail
        var lateReassign = assignment.AssignDriverAndVehicle(
            null, "سائق آخر", "+967771111111", null, "99-111", null, null,
            allReady, BaseNow.AddMinutes(55));
        Assert.False(lateReassign.IsSuccess);
        Assert.Equal("Execution.Assignment.CannotReassignAfterPickup", lateReassign.Error!.Code);

        Assert.True(assignment.AdvanceMilestone("InTransit", BaseNow.AddHours(1)).IsSuccess);
        Assert.True(assignment.AdvanceMilestone("ArrivedAtDropoff", BaseNow.AddHours(6)).IsSuccess);
        Assert.True(assignment.MarkCompleted(BaseNow.AddHours(7)).IsSuccess);
        Assert.Equal("Completed", assignment.ExecutionStatus);
    }

    [Fact]
    public void DeliveryProof_OtpVerification_EnforcesSaltedHashExpiryAndFiveAttemptLockout()
    {
        var proof = DeliveryProof.CreateInitial(Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(), BaseNow);
        var salt = DeliveryProof.GenerateSalt();
        var otp = "482917";
        proof.IssueOtp(DeliveryProof.ComputeSaltedOtpHash(otp, salt), salt, "PROTECTED", BaseNow, validityHours: 24);

        var actorId = Guid.CreateVersion7();

        // 4 failed attempts keep OTP open; 5th locks it permanently until regenerated
        for (var i = 1; i <= 4; i++)
        {
            var wrong = proof.VerifyOtpCode("000000", actorId, BaseNow.AddMinutes(i));
            Assert.False(wrong.IsSuccess);
            Assert.Equal("Execution.Delivery.OtpInvalid", wrong.Error!.Code);
        }

        var fifthWrong = proof.VerifyOtpCode("111111", actorId, BaseNow.AddMinutes(5));
        Assert.False(fifthWrong.IsSuccess);
        Assert.Equal("Execution.Delivery.OtpLocked", fifthWrong.Error!.Code);
        Assert.NotNull(proof.OtpLockedAtUtc);

        // Even the real code is rejected after lockout
        var afterLock = proof.VerifyOtpCode(otp, actorId, BaseNow.AddMinutes(6));
        Assert.False(afterLock.IsSuccess);
        Assert.Equal("Execution.Delivery.OtpLocked", afterLock.Error!.Code);

        // Regenerating resets lock and allows valid match
        var newSalt = DeliveryProof.GenerateSalt();
        proof.IssueOtp(DeliveryProof.ComputeSaltedOtpHash("739204", newSalt), newSalt, "PROTECTED2", BaseNow.AddMinutes(10), validityHours: 24);
        Assert.False(proof.VerifyOtpCode("739204", actorId, BaseNow.AddHours(26)).IsSuccess); // Expired
        Assert.True(proof.VerifyOtpCode("739204", actorId, BaseNow.AddMinutes(12)).IsSuccess);
        Assert.NotNull(proof.OtpVerifiedAtUtc);
    }

    [Fact]
    public void EscrowOperation_MarkReleasedToProvider_FailsClosedWhenDisputeLockedAndIsIdempotent()
    {
        var escrow = EscrowOperation.CreateActiveAwardHold(
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            freightAmount: 450000m, ownerFeeAmount: 13500m, providerCommissionAmount: 22500m,
            currencyCode: "YER", settingsSnapshotVersion: 1,
            ownerCommissionRateSnapshot: 0.03m, providerCommissionRateSnapshot: 0.05m,
            holdLedgerCommitId: Guid.CreateVersion7(), idempotencyKey: "award-hold-test", nowUtc: BaseNow).Value!;

        var adminId = Guid.CreateVersion7();
        Assert.True(escrow.SetDisputeLock(true, Guid.CreateVersion7(), adminId, "Active cargo dispute", BaseNow.AddHours(1)).IsSuccess);

        var blockedRelease = escrow.MarkReleasedToProvider(Guid.CreateVersion7(), adminId, "Attempt release", BaseNow.AddHours(2));
        Assert.False(blockedRelease.IsSuccess);
        Assert.Equal("Finance.Escrow.DisputeLocked", blockedRelease.Error!.Code);

        // Unlocking allows atomic release; repeated call is idempotent
        Assert.True(escrow.SetDisputeLock(false, null, adminId, "Dispute cleared", BaseNow.AddHours(3)).IsSuccess);
        var commitId = Guid.CreateVersion7();
        Assert.True(escrow.MarkReleasedToProvider(commitId, adminId, "Verified ePOD+OTP", BaseNow.AddHours(4)).IsSuccess);
        Assert.Equal("ReleasedToProvider", escrow.OperationStage);
        Assert.Equal(commitId, escrow.SettledLedgerCommitId);
        Assert.True(escrow.MarkReleasedToProvider(commitId, adminId, "Idempotent replay", BaseNow.AddHours(5)).IsSuccess);
    }

    [Fact]
    public void PostClosureClaim_EnforcesLegalHoldAndFiveStageLifecycle()
    {
        var claimRes = PostClosureClaim.File(
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(), "HML-EXEC-009",
            Guid.CreateVersion7(), Guid.CreateVersion7(), "LoadOwner", Guid.CreateVersion7(),
            "CargoDamage", "تلف جزئي في ثلاث طبليات مواد غذائية بسبب تسرب مياه أثناء الرحلة.",
            claimedAmount: 45000m, currencyCode: "YER", nowUtc: BaseNow);

        Assert.True(claimRes.IsSuccess);
        var claim = claimRes.Value!;
        Assert.True(claim.LegalHoldApplied);
        Assert.Equal("Filed", claim.ClaimStatus);

        var inv = claim.RecordInvestigation(Guid.CreateVersion7(), "تمت مراجعة صور التفريغ وبوليصة الاستلام.", "Provider", BaseNow.AddHours(2));
        Assert.True(inv.IsSuccess);
        Assert.Equal("LiabilityDetermined", claim.ClaimStatus);

        var decision = claim.FinalizeDecision(
            Guid.CreateVersion7(),
            outcomeStatus: "SettledViaSecurityDeposit",
            liableParty: "Provider",
            approvedCompensationAmount: 35000m,
            settlementChannel: "SecurityDepositDeduction",
            securityDepositCaseId: Guid.CreateVersion7(),
            decisionNotes: "ثبوت مسؤولية الناقل جزئياً واعتماد التعويض من الضمان المالي.",
            nowUtc: BaseNow.AddHours(5));
        Assert.True(decision.IsSuccess);
        Assert.Equal("SettledViaSecurityDeposit", claim.ClaimStatus);

        // Terminal claim cannot be re-decided
        var replay = claim.FinalizeDecision(
            Guid.CreateVersion7(), "RejectedClosed", "None", 0m, "NoCompensation", null,
            "محاولة إعادة فتح مرفوضة.", BaseNow.AddHours(6));
        Assert.False(replay.IsSuccess);
        Assert.Equal("Execution.Claims.InvalidTransition", replay.Error!.Code);
    }
}
