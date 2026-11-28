using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Administration.Infrastructure.Services;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.Administration.Tests.Unit.TransportCompanies;

public sealed class TransportCompanyVerificationDecisionUnitTests : IDisposable
{
    private readonly AdministrationDbContext _adminDb;

    public TransportCompanyVerificationDecisionUnitTests()
    {
        var opts = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql("Host=localhost;Port=5434;Database=hamoola_unit_tests;Username=postgres;Password=postgres_dev_password;")
            .Options;
        _adminDb = new AdministrationDbContext(opts);
    }

    public void Dispose()
    {
        _adminDb.Dispose();
    }

    private sealed class StubVerificationPromotionCoordinator : IVerificationPromotionCoordinator
    {
        public Task<PromotionExecutionResult> PromoteVerifiedProfileAsync(
            PromotionExecutionRequest request,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(new PromotionExecutionResult(true, PromotionFailureReason.None, null, 1, Guid.NewGuid()));
    }

    private sealed class StubDraftActionRequiredCoordinator : IDraftActionRequiredCoordinator
    {
        public Task<DraftReopenExecutionResult> ReopenDraftForActionRequiredAsync(
            DraftReopenExecutionRequest request,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, Guid.NewGuid()));
    }

    private sealed class StubTransportCompanyVerificationCoordinator : ITransportCompanyVerificationCoordinator
    {
        public bool PromoteCalled { get; private set; }
        public TransportCompanyPromotionRequest? LastRequest { get; private set; }

        public Task<PromotionExecutionResult> PromoteTransportCompanyAsync(
            TransportCompanyPromotionRequest request,
            CancellationToken cancellationToken = default)
        {
            PromoteCalled = true;
            LastRequest = request;
            return Task.FromResult(new PromotionExecutionResult(true, PromotionFailureReason.None, null, 1, Guid.NewGuid()));
        }
    }

    private sealed class StubTransportCompanyActionRequiredCoordinator : ITransportCompanyActionRequiredCoordinator
    {
        public bool ReopenOrFinalizeCalled { get; private set; }
        public TransportCompanyDraftRejectionRequest? LastRequest { get; private set; }

        public Task<DraftReopenExecutionResult> ReopenOrFinalizeTransportCompanyDraftAsync(
            TransportCompanyDraftRejectionRequest request,
            CancellationToken cancellationToken = default)
        {
            ReopenOrFinalizeCalled = true;
            LastRequest = request;
            return Task.FromResult(new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, Guid.NewGuid()));
        }
    }

    private VerificationDecisionService CreateService(
        ITransportCompanyVerificationCoordinator tcVerificationCoord,
        ITransportCompanyActionRequiredCoordinator tcActionRequiredCoord)
    {
        return new VerificationDecisionService(
            _adminDb,
            new StubVerificationPromotionCoordinator(),
            new StubDraftActionRequiredCoordinator(),
            NullLogger<VerificationDecisionService>.Instance,
            transportCompanyVerificationCoordinator: tcVerificationCoord,
            transportCompanyActionRequiredCoordinator: tcActionRequiredCoord);
    }

    private async Task<(Guid CaseId, Guid ClaimId, Guid ReviewerId)> SeedClaimedCaseAsync(DraftSubjectType subjectType)
    {
        var caseId = Guid.NewGuid();
        var claimId = Guid.NewGuid();
        var reviewerId = Guid.NewGuid();

        var vCase = new VerificationCase
        {
            Id = caseId,
            VerificationRequestId = Guid.NewGuid(),
            UserId = Guid.NewGuid(),
            UserProfileId = Guid.NewGuid(),
            SnapshotId = Guid.NewGuid(),
            AccountType = "TransportCompany",
            DraftSubjectType = subjectType,
            Status = VerificationCaseStatus.Claimed,
            ActiveClaimId = claimId,
            SubmittedAtUtc = DateTimeOffset.UtcNow,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

        var claim = new VerificationClaim
        {
            Id = claimId,
            CaseId = caseId,
            ReviewerId = reviewerId,
            ReviewerName = "reviewer_admin",
            Status = VerificationClaimStatus.Active,
            ClaimedAtUtc = DateTimeOffset.UtcNow,
            ExpiresAtUtc = DateTimeOffset.UtcNow.AddHours(2)
        };

        vCase.Claims.Add(claim);
        _adminDb.VerificationCases.Add(vCase);
        await _adminDb.SaveChangesAsync();

        return (caseId, claimId, reviewerId);
    }

    [Fact]
    public async Task Scenario06_ReviewerApproveFoundation_PromotesToApproved_AndDispatchesCoordinator()
    {
        var stubCoord = new StubTransportCompanyVerificationCoordinator();
        var stubAction = new StubTransportCompanyActionRequiredCoordinator();
        var service = CreateService(stubCoord, stubAction);

        var (caseId, claimId, reviewerId) = await SeedClaimedCaseAsync(DraftSubjectType.TransportCompanyFoundation);

        var result = await service.ApproveCaseAsync(
            caseId, claimId, reviewerId, "reviewer_admin",
            new ApproveVerificationCaseRequest("Foundation approved"));

        Assert.NotNull(result);
        Assert.True(stubCoord.PromoteCalled);
        Assert.Equal(DraftSubjectType.TransportCompanyFoundation, stubCoord.LastRequest!.DraftSubjectType);

        var refreshedCase = await _adminDb.VerificationCases.FirstAsync(c => c.Id == caseId);
        Assert.Equal(VerificationCaseStatus.Completed, refreshedCase.Status);
    }

    [Fact]
    public async Task Scenario07_ReviewerReturnFoundation_ActionRequired_DispatchesCoordinator()
    {
        var stubCoord = new StubTransportCompanyVerificationCoordinator();
        var stubAction = new StubTransportCompanyActionRequiredCoordinator();
        var service = CreateService(stubCoord, stubAction);

        var (caseId, claimId, reviewerId) = await SeedClaimedCaseAsync(DraftSubjectType.TransportCompanyFoundation);

        var result = await service.RejectCaseAsync(
            caseId, claimId, reviewerId, "reviewer_admin",
            new RejectVerificationCaseRequest(
                "Please update CR",
                [new RejectionReasonInputDto(RejectionTargetType.Field, "commercialRegistrationNumber", "INVALID_CR", "CR invalid", false)]
            ));

        Assert.NotNull(result);
        Assert.True(stubAction.ReopenOrFinalizeCalled);
        Assert.False(stubAction.LastRequest!.IsFinalRejection);

        var refreshedCase = await _adminDb.VerificationCases.FirstAsync(c => c.Id == caseId);
        Assert.Equal(VerificationCaseStatus.RejectedWaitingAction, refreshedCase.Status);
    }

    [Fact]
    public async Task Scenario08_ReviewerRejectFoundation_FinalRejected_DispatchesCoordinator()
    {
        var stubCoord = new StubTransportCompanyVerificationCoordinator();
        var stubAction = new StubTransportCompanyActionRequiredCoordinator();
        var service = CreateService(stubCoord, stubAction);

        var (caseId, claimId, reviewerId) = await SeedClaimedCaseAsync(DraftSubjectType.TransportCompanyFoundation);

        var result = await service.RejectCaseAsync(
            caseId, claimId, reviewerId, "reviewer_admin",
            new RejectVerificationCaseRequest(
                "Fraudulent document - final rejection",
                [new RejectionReasonInputDto(RejectionTargetType.Field, "commercialRegistrationNumber", "FRAUD_CR", "Fraudulent CR", false)]
            ));

        Assert.NotNull(result);
        Assert.True(stubAction.ReopenOrFinalizeCalled);
    }

    [Fact]
    public async Task Scenario19_ReviewerApproveLicense_PromotesToApproved_AndDispatchesCoordinator()
    {
        var stubCoord = new StubTransportCompanyVerificationCoordinator();
        var stubAction = new StubTransportCompanyActionRequiredCoordinator();
        var service = CreateService(stubCoord, stubAction);

        var (caseId, claimId, reviewerId) = await SeedClaimedCaseAsync(DraftSubjectType.TransportCompanyLicense);

        var result = await service.ApproveCaseAsync(
            caseId, claimId, reviewerId, "reviewer_admin",
            new ApproveVerificationCaseRequest("License approved"));

        Assert.NotNull(result);
        Assert.True(stubCoord.PromoteCalled);
        Assert.Equal(DraftSubjectType.TransportCompanyLicense, stubCoord.LastRequest!.DraftSubjectType);

        var refreshedCase = await _adminDb.VerificationCases.FirstAsync(c => c.Id == caseId);
        Assert.Equal(VerificationCaseStatus.Completed, refreshedCase.Status);
    }

    [Fact]
    public async Task Scenario20_ReviewerReturnLicense_ActionRequired_DispatchesCoordinator()
    {
        var stubCoord = new StubTransportCompanyVerificationCoordinator();
        var stubAction = new StubTransportCompanyActionRequiredCoordinator();
        var service = CreateService(stubCoord, stubAction);

        var (caseId, claimId, reviewerId) = await SeedClaimedCaseAsync(DraftSubjectType.TransportCompanyLicense);

        var result = await service.RejectCaseAsync(
            caseId, claimId, reviewerId, "reviewer_admin",
            new RejectVerificationCaseRequest(
                "Please upload valid license certificate",
                [new RejectionReasonInputDto(RejectionTargetType.Document, Guid.NewGuid().ToString(), "BLURRY_DOC", "Document is blurry", true)]
            ));

        Assert.NotNull(result);
        Assert.True(stubAction.ReopenOrFinalizeCalled);
        Assert.False(stubAction.LastRequest!.IsFinalRejection);
    }

    [Fact]
    public async Task Scenario21_ReviewerRejectLicense_FinalRejected_DispatchesCoordinator()
    {
        var stubCoord = new StubTransportCompanyVerificationCoordinator();
        var stubAction = new StubTransportCompanyActionRequiredCoordinator();
        var service = CreateService(stubCoord, stubAction);

        var (caseId, claimId, reviewerId) = await SeedClaimedCaseAsync(DraftSubjectType.TransportCompanyLicense);

        var result = await service.RejectCaseAsync(
            caseId, claimId, reviewerId, "reviewer_admin",
            new RejectVerificationCaseRequest(
                "Forged license - permanent rejection",
                [new RejectionReasonInputDto(RejectionTargetType.Document, Guid.NewGuid().ToString(), "FORGED_LIC", "Forged license document", false)]
            ));

        Assert.NotNull(result);
        Assert.True(stubAction.ReopenOrFinalizeCalled);
    }
}
