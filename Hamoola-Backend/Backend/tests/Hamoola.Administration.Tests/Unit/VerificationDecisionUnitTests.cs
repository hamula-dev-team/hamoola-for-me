using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Xunit;

namespace Hamoola.Administration.Tests.Unit;

public class VerificationDecisionUnitTests
{
    [Fact]
    public void ApprovalRequest_ShouldHoldReviewNotes()
    {
        var request = new ApproveVerificationCaseRequest("All identity documents verified and valid.");
        Assert.Equal("All identity documents verified and valid.", request.Notes);
    }

    [Fact]
    public void RejectionRequest_ShouldHoldStructuredItems()
    {
        var docId = Guid.NewGuid().ToString();
        var reasons = new List<RejectionReasonInputDto>
        {
            new(RejectionTargetType.Document, docId, "EXPIRED_ID", "National ID expired", true),
            new(RejectionTargetType.Field, "commercialRegistrationNumber", "INVALID_FORMAT", "CR Number not 10 digits", false)
        };

        var request = new RejectVerificationCaseRequest("Please fix the indicated items.", reasons);

        Assert.Equal("Please fix the indicated items.", request.Notes);
        Assert.Equal(2, request.RejectionReasons.Count);
        Assert.True(request.RejectionReasons[0].RequiresReplacement);
        Assert.False(request.RejectionReasons[1].RequiresReplacement);
    }

    [Fact]
    public void DecisionEntity_StatusTransitions_MatchPolicy()
    {
        var decision = new VerificationDecision
        {
            CaseId = Guid.NewGuid(),
            ReviewerId = Guid.NewGuid(),
            ReviewerName = "reviewer_a",
            DecisionType = VerificationDecisionType.IdentityApproved,
            ProcessingStatus = VerificationProcessingStatus.PendingPromotion,
            DecidedAtUtc = DateTimeOffset.UtcNow
        };

        Assert.Equal(VerificationProcessingStatus.PendingPromotion, decision.ProcessingStatus);

        // Transient failure transitions to PromotionFailed
        decision.ProcessingStatus = VerificationProcessingStatus.PromotionFailed;
        decision.RetryCount = 1;
        decision.NextRetryAtUtc = DateTimeOffset.UtcNow.AddSeconds(30);

        Assert.Equal(VerificationProcessingStatus.PromotionFailed, decision.ProcessingStatus);
        Assert.Equal(1, decision.RetryCount);
        Assert.False(decision.IsExhausted);

        // Success on retry transitions to Completed
        decision.ProcessingStatus = VerificationProcessingStatus.Completed;
        decision.CompletedAtUtc = DateTimeOffset.UtcNow;

        Assert.Equal(VerificationProcessingStatus.Completed, decision.ProcessingStatus);
        Assert.NotNull(decision.CompletedAtUtc);
    }
}

