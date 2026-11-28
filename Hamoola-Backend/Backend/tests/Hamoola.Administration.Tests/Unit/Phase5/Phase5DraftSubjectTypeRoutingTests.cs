using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Xunit;

namespace Hamoola.Administration.Tests.Unit.Phase5;

public sealed class Phase5DraftSubjectTypeRoutingTests
{
    [Theory]
    [InlineData(DraftSubjectType.PersonalIdentity)]
    [InlineData(DraftSubjectType.DriverLicense)]
    [InlineData(DraftSubjectType.VehicleIntegrated)]
    [InlineData(DraftSubjectType.VehicleTractor)]
    [InlineData(DraftSubjectType.VehicleTrailer)]
    public void QueueFilterAndDtos_ShouldSupportAllFiveApprovedDraftSubjectTypes(DraftSubjectType subjectType)
    {
        var filter = new VerificationQueueFilter(DraftSubjectType: subjectType);
        Assert.Equal(subjectType, filter.DraftSubjectType);

        var vCase = new VerificationCase
        {
            Id = Guid.NewGuid(),
            VerificationRequestId = Guid.NewGuid(),
            UserId = Guid.NewGuid(),
            UserProfileId = Guid.NewGuid(),
            SnapshotId = Guid.NewGuid(),
            AccountType = "Driver",
            DraftSubjectType = subjectType,
            SubmissionNumber = 1,
            FullName = "Test Subject",
            PhoneNumber = "+967770000000",
            Status = VerificationCaseStatus.Open,
            SubmittedAtUtc = DateTimeOffset.UtcNow
        };

        var queueItem = new VerificationQueueItemDto(
            vCase.Id,
            vCase.VerificationRequestId,
            vCase.UserId,
            vCase.UserProfileId,
            vCase.SnapshotId,
            vCase.AccountType,
            vCase.SubmissionNumber,
            vCase.FullName,
            vCase.PhoneNumber,
            vCase.Status,
            null,
            null,
            null,
            false,
            false,
            vCase.SubmittedAtUtc,
            vCase.CreatedAtUtc,
            vCase.DraftSubjectType);

        Assert.Equal(subjectType, queueItem.DraftSubjectType);
    }

    [Fact]
    public void VerificationCase_ShouldPreserveLegacyNullDraftSubjectType()
    {
        var legacyCase = new VerificationCase
        {
            Id = Guid.NewGuid(),
            DraftSubjectType = null
        };

        Assert.Null(legacyCase.DraftSubjectType);
    }
}
