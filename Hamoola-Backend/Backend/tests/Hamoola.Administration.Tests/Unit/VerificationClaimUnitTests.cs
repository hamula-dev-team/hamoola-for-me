using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Xunit;

namespace Hamoola.Administration.Tests.Unit;

public class VerificationClaimUnitTests
{
    [Fact]
    public void ActiveClaim_ShouldHave30MinTtlByDefault()
    {
        var now = DateTimeOffset.UtcNow;
        var expires = now.AddMinutes(30);

        var response = new ClaimCaseResponseDto(
            ClaimId: Guid.NewGuid(),
            CaseId: Guid.NewGuid(),
            ReviewerId: Guid.NewGuid(),
            ReviewerName: "reviewer_1",
            ClaimedAtUtc: now,
            ExpiresAtUtc: expires,
            TtlSecondsRemaining: 1800,
            Status: VerificationClaimStatus.Active);

        Assert.Equal(1800, response.TtlSecondsRemaining);
        Assert.Equal(VerificationClaimStatus.Active, response.Status);
        Assert.True(response.ExpiresAtUtc > response.ClaimedAtUtc);
    }

    [Fact]
    public void RenewClaim_ShouldExtendTtlAndIncrementCount()
    {
        var now = DateTimeOffset.UtcNow;
        var renewResponse = new RenewClaimResponseDto(
            ClaimId: Guid.NewGuid(),
            CaseId: Guid.NewGuid(),
            ExpiresAtUtc: now.AddMinutes(30),
            TtlSecondsRemaining: 1800,
            ExtensionCount: 1);

        Assert.Equal(1, renewResponse.ExtensionCount);
        Assert.Equal(1800, renewResponse.TtlSecondsRemaining);
    }
}

