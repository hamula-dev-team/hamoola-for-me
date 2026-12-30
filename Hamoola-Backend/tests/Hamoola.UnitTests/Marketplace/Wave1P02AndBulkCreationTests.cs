using Hamoola.Modules.Finance.Domain.Escrow;
using Hamoola.Modules.Marketplace.Domain.Outbox;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

/// <summary>
/// Wave 1 automated verification covering P0-2 (PublishPreHold, MarketplaceOutboxMessage,
/// per-load DisputeLocked, attachment LegalHold) and PH01 Bulk Load Creation batches.
/// </summary>
public sealed class Wave1P02AndBulkCreationTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 30, 8, 0, 0, TimeSpan.Zero);

    [Fact]
    public void PublishPreHold_CreatePromoteAndReleaseGuards_WorkDeterministically()
    {
        var loadId = Guid.CreateVersion7();
        var cycleId = Guid.CreateVersion7();
        var ownerId = Guid.CreateVersion7();
        var walletId = Guid.CreateVersion7();
        var actorId = Guid.CreateVersion7();
        var holdCommitId = Guid.CreateVersion7();

        var created = EscrowOperation.CreatePublishPreHold(
            escrowOperationId: Guid.CreateVersion7(),
            loadId: loadId,
            publishingCycleId: cycleId,
            ownerAccountId: ownerId,
            ownerWalletId: walletId,
            confirmedByActorUserId: actorId,
            freightAmount: 280_000m,
            ownerFeeAmount: 0m,
            providerCommissionAmount: 5_600m,
            currencyCode: "YER",
            settingsSnapshotVersion: 1,
            ownerCommissionRateSnapshot: 0m,
            providerCommissionRateSnapshot: 0.02m,
            holdLedgerCommitId: holdCommitId,
            idempotencyKey: "prehold-wave1-1",
            nowUtc: Now);

        Assert.True(created.IsSuccess);
        var escrow = created.Value!;
        Assert.Equal("PublishPreHold", escrow.OperationStage);
        Assert.Null(escrow.LoadAwardId);
        Assert.Equal(280_000m, escrow.TotalHoldAmount);

        // Promote pre-hold to active award on InstantBook
        var awardId = Guid.CreateVersion7();
        var promoted = escrow.PromotePreHoldToActiveAward(awardId, actorId, Now.AddMinutes(15));
        Assert.True(promoted.IsSuccess);
        Assert.Equal("ActiveEscrowHeld", escrow.OperationStage);
        Assert.Equal(awardId, escrow.LoadAwardId);
        Assert.NotNull(escrow.PromotedToAwardAtUtc);

        // Attempting to release an already-promoted escrow as a pre-hold MUST fail
        var badRelease = escrow.MarkPreHoldReleased(Guid.CreateVersion7(), actorId, "Late release", Now.AddMinutes(20));
        Assert.False(badRelease.IsSuccess);
        Assert.Equal("Finance.Escrow.NotInPreHoldStage", badRelease.Error!.Code);
    }

    [Fact]
    public void PublishPreHold_ReleaseOnCycleClose_IsIdempotentAndTransitionsToPreHoldReleased()
    {
        var actorId = Guid.CreateVersion7();
        var escrow = EscrowOperation.CreatePublishPreHold(
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            Guid.CreateVersion7(), Guid.CreateVersion7(), actorId,
            150_000m, 0m, 0m, "YER", 1, 0m, 0m,
            Guid.CreateVersion7(), "prehold-release-1", Now).Value!;

        var releaseCommitId = Guid.CreateVersion7();
        var r1 = escrow.MarkPreHoldReleased(releaseCommitId, actorId, "Closed by owner", Now.AddMinutes(5));
        Assert.True(r1.IsSuccess);
        Assert.Equal("PreHoldReleased", escrow.OperationStage);
        Assert.Equal(releaseCommitId, escrow.SettledLedgerCommitId);

        // Idempotent replay
        var r2 = escrow.MarkPreHoldReleased(releaseCommitId, actorId, "Closed by owner", Now.AddMinutes(6));
        Assert.True(r2.IsSuccess);
        Assert.Equal("PreHoldReleased", escrow.OperationStage);
    }

    [Fact]
    public void DisputeLocked_IsolatesOnlyTargetEscrow_AndClearsOnDisposition()
    {
        var actorId = Guid.CreateVersion7();
        var disputeId = Guid.CreateVersion7();
        var targetEscrow = EscrowOperation.CreateActiveAwardHold(
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            actorId, 450_000m, 0m, 9_000m, "YER", 1, 0m, 0.02m,
            Guid.CreateVersion7(), "escrow-dispute-target", Now).Value!;

        var siblingEscrow = EscrowOperation.CreateActiveAwardHold(
            Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(),
            Guid.CreateVersion7(), targetEscrow.OwnerAccountId, targetEscrow.OwnerWalletId,
            actorId, 200_000m, 0m, 4_000m, "YER", 1, 0m, 0.02m,
            Guid.CreateVersion7(), "escrow-dispute-sibling", Now).Value!;

        var locked = targetEscrow.SetDisputeLock(true, disputeId, actorId, "Active dispute evidence lock", Now.AddMinutes(3));
        Assert.True(locked.IsSuccess);
        Assert.True(targetEscrow.IsDisputeLocked);
        Assert.Equal(disputeId, targetEscrow.DisputeId);
        Assert.False(siblingEscrow.IsDisputeLocked); // Never freezes sibling loads or wallet!

        var settled = targetEscrow.MarkDispositionCompleted(
            dispositionOperationId: Guid.CreateVersion7(),
            finalStage: "SplitSettled",
            settledLedgerCommitId: Guid.CreateVersion7(),
            reversalRequestId: null,
            disputeId: disputeId,
            settledByActorUserId: actorId,
            notes: "Resolved via split settlement",
            nowUtc: Now.AddHours(2));

        Assert.True(settled.IsSuccess);
        Assert.Equal("SplitSettled", targetEscrow.OperationStage);
        Assert.False(targetEscrow.IsDisputeLocked);
    }

    [Fact]
    public void MarketplaceOutboxMessage_RetriesWithExponentialBackoff_ThenDeadLetters()
    {
        var aggregateId = Guid.CreateVersion7();
        var msg = MarketplaceOutboxMessage.CreatePending(
            eventType: "AwardEscrowFundedLoadSyncV1",
            aggregateType: "LoadAward",
            aggregateId: aggregateId,
            payloadJson: "{\"loadId\":\"test\"}",
            nowUtc: Now,
            idempotencyKey: "outbox-award-1",
            maxAttempts: 2);

        Assert.Equal("Pending", msg.MessageStatus);
        Assert.Equal(0, msg.AttemptCount);

        // Attempt 1 fails -> RetryScheduled with future NextRetryAtUtc
        msg.MarkRetryOrDeadLetter("SYNC_TIMEOUT", "Transient DB error", Now.AddSeconds(5));
        Assert.Equal("RetryScheduled", msg.MessageStatus);
        Assert.Equal(1, msg.AttemptCount);
        Assert.NotNull(msg.NextRetryAtUtc);
        Assert.True(msg.NextRetryAtUtc > Now.AddSeconds(5));
        Assert.Null(msg.DeadLetteredAtUtc);

        // Attempt 2 fails -> reaches MaxAttempts -> DeadLetter
        msg.MarkRetryOrDeadLetter("SYNC_TIMEOUT", "Still failing", msg.NextRetryAtUtc!.Value);
        Assert.Equal("DeadLetter", msg.MessageStatus);
        Assert.Equal(2, msg.AttemptCount);
        Assert.Null(msg.NextRetryAtUtc);
        Assert.NotNull(msg.DeadLetteredAtUtc);

        // Separate happy-path message publishes cleanly
        var happy = MarketplaceOutboxMessage.CreatePending(
            "AwardEscrowFundedLoadSyncV1", "LoadAward", aggregateId, "{}", Now);
        happy.MarkPublished(Now.AddSeconds(2));
        Assert.Equal("Published", happy.MessageStatus);
        Assert.NotNull(happy.PublishedAtUtc);
        Assert.Equal(1, happy.AttemptCount);
    }

    [Fact]
    public void LoadAttachment_SetLegalHold_ProtectsAndReleasesEvidenceCleanly()
    {
        var loadId = Guid.CreateVersion7();
        var ownerId = Guid.CreateVersion7();
        var disputeId = Guid.CreateVersion7();
        var actorId = Guid.CreateVersion7();

        var att = LoadAttachment.CreateUploadedClean(
            attachmentId: Guid.CreateVersion7(),
            loadId: loadId,
            uploadedByAccountId: ownerId,
            attachmentCategory: "SupportingDocument",
            documentTypeId: Guid.CreateVersion7(),
            customDocumentTypeName: null,
            displayOrder: 1,
            originalFileName: "hamoola_waybill_ecmr.pdf",
            mimeType: "application/pdf",
            fileExtension: "pdf",
            fileSizeBytes: 2944,
            fileHashSha256: new string('a', 64),
            storageBucket: "local-vault",
            storageObjectKey: "demo/ecmr.pdf",
            nowUtc: Now);

        Assert.False(att.LegalHoldActive);

        att.SetLegalHold(true, disputeId, actorId, "Active dispute legal hold", Now.AddMinutes(5));
        Assert.True(att.LegalHoldActive);
        Assert.Equal(disputeId, att.LegalHoldDisputeId);
        Assert.Equal("Active dispute legal hold", att.LegalHoldReason);
        Assert.NotNull(att.LegalHoldSetAtUtc);

        att.SetLegalHold(false, disputeId, actorId, null, Now.AddHours(1));
        Assert.False(att.LegalHoldActive);
    }

    [Fact]
    public void LoadCreationBatch_StoresIdempotencyHashAndTotalPlannedWeight()
    {
        var ownerId = Guid.CreateVersion7();
        var actorId = Guid.CreateVersion7();
        var hash = new string('f', 64);

        var batch = LoadCreationBatch.Create(
            ownerAccountId: ownerId,
            createdByActorUserId: actorId,
            idempotencyKey: "bulk-idem-key-001",
            payloadHashSha256: hash,
            requestedCount: 4,
            totalPlannedWeightKg: 100_000m,
            batchLabel: "Sanaa to Taiz Cement Batch",
            nowUtc: Now);

        Assert.NotEqual(Guid.Empty, batch.CreationBatchId);
        Assert.Equal("bulk-idem-key-001", batch.IdempotencyKey);
        Assert.Equal(hash, batch.PayloadHashSha256);
        Assert.Equal(4, batch.RequestedCount);
        Assert.Equal(4, batch.CreatedCount);
        Assert.Equal(100_000m, batch.TotalPlannedWeightKg);
    }
}
