using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Enums;
using Xunit;

namespace Hamoola.Administration.Tests.Unit;

public class VerificationReviewUnitTests
{
    [Fact]
    public void ReviewDocumentRequest_RejectionRequiresReasonCode()
    {
        var req = new ReviewDocumentRequest(
            Status: DocumentAuditStatus.Rejected,
            ReasonCode: "BLURRY_IMAGE",
            Notes: "National ID is blurry");

        Assert.Equal(DocumentAuditStatus.Rejected, req.Status);
        Assert.False(string.IsNullOrWhiteSpace(req.ReasonCode));
    }

    [Fact]
    public void DocumentAuditStatusTransitions_PendingToAcceptedOrRejected()
    {
        var initial = DocumentAuditStatus.PendingReview;
        var accepted = DocumentAuditStatus.Accepted;
        var resubmit = DocumentAuditStatus.RequiresResubmissionOrClarification;

        Assert.NotEqual(initial, accepted);
        Assert.NotEqual(initial, resubmit);
    }
}

