using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Enums;
using Xunit;

namespace Hamoola.Administration.Tests.Unit;

public class VerificationQueueServiceTests
{

    [Fact]
    public void FilterProperties_ShouldHoldValuesCorrectly()
    {
        var filter = new VerificationQueueFilter(
            AccountType: "Driver",
            Status: VerificationCaseStatus.Open,
            IsResubmission: true,
            SearchTerm: "Ahmed",
            FromDateUtc: DateTimeOffset.UtcNow.AddDays(-1),
            ToDateUtc: DateTimeOffset.UtcNow,
            Page: 2,
            PageSize: 10);

        Assert.Equal("Driver", filter.AccountType);
        Assert.Equal(VerificationCaseStatus.Open, filter.Status);
        Assert.True(filter.IsResubmission);
        Assert.Equal("Ahmed", filter.SearchTerm);
        Assert.Equal(2, filter.Page);
        Assert.Equal(10, filter.PageSize);
    }
}

