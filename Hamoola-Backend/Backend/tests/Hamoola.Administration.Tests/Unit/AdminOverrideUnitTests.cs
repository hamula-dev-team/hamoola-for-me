using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Xunit;

namespace Hamoola.Administration.Tests.Unit;

public class AdminOverrideUnitTests
{
    [Fact]
    public void ReopenRequest_ValidatesJustification()
    {
        var request = new CaseReopenRequest("Applicant submitted corrected official civil registry document.");
        Assert.False(string.IsNullOrWhiteSpace(request.Justification));
    }

    [Fact]
    public void ForceReleaseRequest_ValidatesJustification()
    {
        var request = new ForceReleaseClaimRequest("Reviewer has been inactive for 4 hours without updating review.");
        Assert.False(string.IsNullOrWhiteSpace(request.Justification));
    }

    [Fact]
    public void StuckRecoveryRequest_ValidatesJustification()
    {
        var request = new StuckRecoveryRequest("Transient DB connectivity issue resolved; resuming promotion.");
        Assert.False(string.IsNullOrWhiteSpace(request.Justification));
    }

    [Fact]
    public void AdminOverrideOperationEntity_HoldsMetadata()
    {
        var op = new AdminOverrideOperation
        {
            CaseId = Guid.NewGuid(),
            SuperAdminId = Guid.NewGuid(),
            SuperAdminName = "super_admin_1",
            OperationType = AdminOverrideType.CaseReopening,
            Justification = "Manual reopening after legal appeal",
            DetailsPayload = "{\"reopenCount\":1}",
            ExecutedAtUtc = DateTimeOffset.UtcNow
        };

        Assert.Equal(AdminOverrideType.CaseReopening, op.OperationType);
        Assert.Equal("super_admin_1", op.SuperAdminName);
        Assert.False(string.IsNullOrWhiteSpace(op.Justification));
    }
}

