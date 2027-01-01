using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Marketplace.Application.Abstractions;
using Hamoola.Modules.Marketplace.Application.Features.Awarding;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class PublishAndAwardConsistencyTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 26, 12, 0, 0, TimeSpan.Zero);

    private sealed class StubTransportGateway(Func<AdminLoadStatusSyncCommand, Result<AdminLoadStatusSyncResult>> handler)
        : ITransportLoadOperationsGateway
    {
        public int SyncCalls { get; private set; }

        public Task<IReadOnlyList<AdminLoadOperationSourceDto>> ListOperationalLoadsAsync(CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<AdminLoadOperationSourceDto?> GetOperationalLoadByIdAsync(Guid loadId, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<Result<AdminLoadStatusSyncResult>> SyncLoadStatusAsync(AdminLoadStatusSyncCommand command, CancellationToken ct = default)
        {
            SyncCalls++;
            return Task.FromResult(handler(command));
        }

        public Task<Result> QuarantineAttachmentAsync(Guid loadId, Guid attachmentId, Guid adminUserId, string actorRole, string reason, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<Result<DispatchDocumentsReadinessDto>> VerifyDispatchDocumentsReadinessAsync(
            Guid loadId, bool includeOwnerInternalDetails = false, CancellationToken ct = default)
            => throw new NotSupportedException();
    }

    private sealed class StubClearSecurityDepositReader : Hamoola.BuildingBlocks.Finance.ISecurityDepositEligibilityReader
    {
        public Task<Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityDecisionDto> EvaluateEligibilityAsync(
            Guid ownerAccountId, string? actorRoleCode, string currencyCode, DateTimeOffset asOfUtc, CancellationToken ct = default)
            => Task.FromResult(new Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityDecisionDto(
                true,
                Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityStatuses.Eligible,
                Hamoola.BuildingBlocks.Finance.SecurityDepositEligibilityBlockReasons.None));

        public Task<Hamoola.BuildingBlocks.Finance.SecurityDepositStandingDto> GetStandingAsync(
            Guid ownerAccountId, string currencyCode, CancellationToken ct = default)
            => Task.FromResult(new Hamoola.BuildingBlocks.Finance.SecurityDepositStandingDto(currencyCode, 0m, false));
    }

    private sealed class StubActor : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => Guid.CreateVersion7();
        public Guid? AccountId => Guid.CreateVersion7();
        public string ActorRole => HamoolaActorRoles.ShipperOwner;
        public bool IsInAnyRole(params string[] allowedRoles) => true;
    }

    [Fact]
    public void LoadPublishingCycle_AbortUncommittedPublish_ClosesAsSystemRollback_AndIsIdempotent()
    {
        var cycle = LoadPublishingCycle.CreateOpenMarket(
            loadId: Guid.CreateVersion7(),
            ownerAccountId: Guid.CreateVersion7(),
            publishedByActorUserId: Guid.CreateVersion7(),
            cycleNumber: 1,
            pricingMode: "OpenBidding",
            audience: "AllProviders",
            distributionScope: "OpenMarketplaceOnly",
            biddingDeadlineUtc: Now.AddHours(24),
            preHoldOperationId: null,
            idempotencyKey: "pub-1",
            nowUtc: Now);

        var actorId = Guid.CreateVersion7();
        var res = cycle.AbortUncommittedPublish(actorId, "PUBLISH_CONCURRENCY_ROLLBACK", "Simulated conflict", Now.AddSeconds(5));
        Assert.True(res.IsSuccess);
        Assert.Equal("ClosedByMaterialEdit", cycle.CycleStatus);
        Assert.Equal("SystemRollback", cycle.ClosedByActorRole);
        Assert.Equal("PUBLISH_CONCURRENCY_ROLLBACK", cycle.CloseReasonCode);
        Assert.Equal(2, cycle.CycleVersion);

        // Idempotent second rollback does not mutate version or close metadata.
        var res2 = cycle.AbortUncommittedPublish(actorId, "OTHER", "Ignored", Now.AddSeconds(10));
        Assert.True(res2.IsSuccess);
        Assert.Equal(2, cycle.CycleVersion);
        Assert.Equal("PUBLISH_CONCURRENCY_ROLLBACK", cycle.CloseReasonCode);
    }

    [Fact]
    public async Task AwardingService_SyncAwardedLoadStatusWithRetryAsync_RetriesOnceOnTransientFailure()
    {
        var attempts = 0;
        var gateway = new StubTransportGateway(cmd =>
        {
            attempts++;
            return attempts == 1
                ? Result<AdminLoadStatusSyncResult>.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict))
                : Result<AdminLoadStatusSyncResult>.Success(new AdminLoadStatusSyncResult(cmd.LoadId, "Published", "EscrowFunded", 2));
        });

        var svc = new AwardingService(
            db: null!,
            actor: new StubActor(),
            escrowGateway: null!,
            transportGateway: gateway,
            eligibilityGate: null!,
            networkMembershipReader: null!,
            timeProvider: TimeProvider.System,
            securityDepositReader: new StubClearSecurityDepositReader());

        var ok = await svc.SyncAwardedLoadStatusWithRetryAsync(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            new AdminLoadStatusSyncCommand(Guid.CreateVersion7(), "EscrowFunded", null, Guid.CreateVersion7(), "ShipperOwner", "BID_ACCEPTED_ESCROW_FUNDED", "test"),
            CancellationToken.None);

        Assert.True(ok);
        Assert.Equal(2, gateway.SyncCalls);
    }

    [Fact]
    public async Task AwardingService_SyncAwardedLoadStatusWithRetryAsync_ReturnsFalseAfterTwoFailuresWithoutThrowing()
    {
        var gateway = new StubTransportGateway(_ =>
            Result<AdminLoadStatusSyncResult>.Failure(new DomainError("TransportRequests.Sync.Down", ErrorKind.Conflict)));

        var svc = new AwardingService(
            db: null!,
            actor: new StubActor(),
            escrowGateway: null!,
            transportGateway: gateway,
            eligibilityGate: null!,
            networkMembershipReader: null!,
            timeProvider: TimeProvider.System,
            securityDepositReader: new StubClearSecurityDepositReader());

        var ok = await svc.SyncAwardedLoadStatusWithRetryAsync(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            new AdminLoadStatusSyncCommand(Guid.CreateVersion7(), "EscrowFunded", null, Guid.CreateVersion7(), "ShipperOwner", "INSTANT_BOOK_ESCROW_FUNDED", "test"),
            CancellationToken.None);

        Assert.False(ok);
        Assert.Equal(2, gateway.SyncCalls);
    }
}
