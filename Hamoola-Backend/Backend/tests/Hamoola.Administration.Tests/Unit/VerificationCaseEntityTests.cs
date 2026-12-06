using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Xunit;

namespace Hamoola.Administration.Tests.Unit;

public class VerificationCaseEntityTests
{
    [Fact]
    public void NewVerificationCase_ShouldHaveCorrectDefaults()
    {
        var requestId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var profileId = Guid.NewGuid();
        var snapshotId = Guid.NewGuid();

        var vCase = new VerificationCase
        {
            VerificationRequestId = requestId,
            UserId = userId,
            UserProfileId = profileId,
            SnapshotId = snapshotId,
            AccountType = "Driver",
            SubmissionNumber = 1,
            FullName = "Ahmed Al-Yamani",
            PhoneNumber = "+967770000001",
            SubmittedAtUtc = DateTimeOffset.UtcNow
        };

        Assert.NotEqual(Guid.Empty, vCase.Id);
        Assert.Equal(VerificationCaseStatus.Open, vCase.Status);
        Assert.Null(vCase.ActiveClaimId);
        Assert.Null(vCase.CompletedAtUtc);
        Assert.Null(vCase.LastReopenedAtUtc);
        Assert.Equal(0, vCase.ReopenCount);
        Assert.Equal(1u, vCase.ConcurrencyVersion);
        Assert.Empty(vCase.Claims);
        Assert.Empty(vCase.Decisions);
        Assert.Empty(vCase.DocumentAudits);
        Assert.Empty(vCase.OverrideOperations);
    }

    [Fact]
    public void VerificationClaim_ShouldInitializeWithActiveStatus()
    {
        var caseId = Guid.NewGuid();
        var reviewerId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        var expires = now.AddMinutes(30);

        var claim = new VerificationClaim
        {
            CaseId = caseId,
            ReviewerId = reviewerId,
            ReviewerName = "reviewer_one",
            ClaimedAtUtc = now,
            ExpiresAtUtc = expires,
            Status = VerificationClaimStatus.Active
        };

        Assert.NotEqual(Guid.Empty, claim.Id);
        Assert.Equal(VerificationClaimStatus.Active, claim.Status);
        Assert.Equal(0, claim.ExtensionCount);
        Assert.Null(claim.ReleasedAtUtc);
        Assert.Equal(1u, claim.ConcurrencyVersion);
    }

    [Fact]
    public void VerificationDecision_ShouldHoldReasonsAndState()
    {
        var decision = new VerificationDecision
        {
            CaseId = Guid.NewGuid(),
            ReviewerId = Guid.NewGuid(),
            ReviewerName = "reviewer_one",
            DecisionType = VerificationDecisionType.IdentityRejected,
            ProcessingStatus = VerificationProcessingStatus.PendingDraftReopen,
            ReviewNotes = "ID document expired"
        };

        decision.RejectionReasons.Add(new RejectionReasonItem
        {
            DecisionId = decision.Id,
            TargetType = RejectionTargetType.Document,
            TargetIdentifier = Guid.NewGuid().ToString(),
            ReasonCode = "DOC_EXPIRED",
            Description = "National ID has expired",
            RequiresReplacement = true
        });

        Assert.Equal(VerificationDecisionType.IdentityRejected, decision.DecisionType);
        Assert.Equal(VerificationProcessingStatus.PendingDraftReopen, decision.ProcessingStatus);
        Assert.Single(decision.RejectionReasons);
        Assert.True(decision.RejectionReasons.First().RequiresReplacement);
    }
}

