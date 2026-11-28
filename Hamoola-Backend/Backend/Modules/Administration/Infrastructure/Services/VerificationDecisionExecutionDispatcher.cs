using System.Data;
using System.Text.Json;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Logging;

namespace Hamoola.Administration.Infrastructure.Services;

/// <summary>
/// Unified coordinator dispatcher handling Checkpoint Lease fencing, SharedTransaction orchestration
/// between Administration and UserManagement, atomic AdminAuditLog persistence, and isolated failure recording.
/// </summary>
public sealed class VerificationDecisionExecutionDispatcher : IVerificationDecisionExecutionDispatcher
{
    public static readonly TimeSpan[] BackoffSchedule =
    [
        TimeSpan.FromSeconds(30),
        TimeSpan.FromMinutes(2),
        TimeSpan.FromMinutes(5),
        TimeSpan.FromMinutes(15),
        TimeSpan.FromMinutes(30)
    ];

    public TimeSpan InitialLeaseDuration => TimeSpan.FromMinutes(3);
    public TimeSpan PendingStallThreshold => TimeSpan.FromMinutes(3);

    private readonly AdministrationDbContext _dbContext;
    private readonly DbContextOptions<AdministrationDbContext>? _dbOptions;
    private readonly IVerificationPromotionCoordinator _promotionCoordinator;
    private readonly IDraftActionRequiredCoordinator _draftReopenCoordinator;
    private readonly ILogger<VerificationDecisionExecutionDispatcher> _logger;
    private readonly IDriverLicensePromotionCoordinator? _licensePromotionCoordinator;
    private readonly IDriverLicenseActionRequiredCoordinator? _licenseActionRequiredCoordinator;
    private readonly IVehiclePromotionCoordinator? _vehiclePromotionCoordinator;
    private readonly IVehicleActionRequiredCoordinator? _vehicleActionRequiredCoordinator;
    private readonly ICommercialVerificationCoordinator? _commercialVerificationCoordinator;
    private readonly ITransportOfficeVerificationCoordinator? _transportOfficePromotionCoordinator;
    private readonly ITransportOfficeActionRequiredCoordinator? _transportOfficeActionRequiredCoordinator;
    private readonly ITransportCompanyVerificationCoordinator? _transportCompanyVerificationCoordinator;
    private readonly ITransportCompanyActionRequiredCoordinator? _transportCompanyActionRequiredCoordinator;
    private readonly IVerificationSnapshotReader? _snapshotReader;

    public VerificationDecisionExecutionDispatcher(
        AdministrationDbContext dbContext,
        IVerificationPromotionCoordinator promotionCoordinator,
        IDraftActionRequiredCoordinator draftReopenCoordinator,
        ILogger<VerificationDecisionExecutionDispatcher> logger,
        DbContextOptions<AdministrationDbContext>? dbOptions = null,
        IDriverLicensePromotionCoordinator? licensePromotionCoordinator = null,
        IDriverLicenseActionRequiredCoordinator? licenseActionRequiredCoordinator = null,
        IVehiclePromotionCoordinator? vehiclePromotionCoordinator = null,
        IVehicleActionRequiredCoordinator? vehicleActionRequiredCoordinator = null,
        ICommercialVerificationCoordinator? commercialVerificationCoordinator = null,
        ITransportOfficeVerificationCoordinator? transportOfficePromotionCoordinator = null,
        ITransportOfficeActionRequiredCoordinator? transportOfficeActionRequiredCoordinator = null,
        ITransportCompanyVerificationCoordinator? transportCompanyVerificationCoordinator = null,
        ITransportCompanyActionRequiredCoordinator? transportCompanyActionRequiredCoordinator = null,
        IVerificationSnapshotReader? snapshotReader = null)
    {
        _dbContext = dbContext;
        _dbOptions = dbOptions;
        _promotionCoordinator = promotionCoordinator;
        _draftReopenCoordinator = draftReopenCoordinator;
        _logger = logger;
        _licensePromotionCoordinator = licensePromotionCoordinator;
        _licenseActionRequiredCoordinator = licenseActionRequiredCoordinator;
        _vehiclePromotionCoordinator = vehiclePromotionCoordinator;
        _vehicleActionRequiredCoordinator = vehicleActionRequiredCoordinator;
        _commercialVerificationCoordinator = commercialVerificationCoordinator;
        _transportOfficePromotionCoordinator = transportOfficePromotionCoordinator;
        _transportOfficeActionRequiredCoordinator = transportOfficeActionRequiredCoordinator;
        _transportCompanyVerificationCoordinator = transportCompanyVerificationCoordinator;
        _transportCompanyActionRequiredCoordinator = transportCompanyActionRequiredCoordinator;
        _snapshotReader = snapshotReader;
    }

    public async Task<(Guid? TargetDraftId, string? TargetActivityKind)> ExtractTargetMetadataAsync(
        VerificationCase vCase,
        CancellationToken cancellationToken = default)
    {
        if (_snapshotReader is null || vCase.SnapshotId == Guid.Empty)
        {
            return (null, null);
        }

        if (vCase.DraftSubjectType is not (DraftSubjectType.TransportCompanyFoundation or DraftSubjectType.TransportCompanyLicense))
        {
            return (null, null);
        }

        try
        {
            var snapshot = await _snapshotReader.GetSnapshotDetailsAsync(vCase.SnapshotId, cancellationToken);
            if (snapshot is null || string.IsNullOrWhiteSpace(snapshot.SnapshotDataPayload))
            {
                return (null, null);
            }

            using var doc = JsonDocument.Parse(snapshot.SnapshotDataPayload);
            if (doc.RootElement.ValueKind != JsonValueKind.Object)
            {
                return (null, null);
            }

            Guid? draftId = null;
            if (doc.RootElement.TryGetProperty("Id", out var idProp) && idProp.ValueKind == JsonValueKind.String &&
                Guid.TryParse(idProp.GetString(), out var parsedId))
            {
                draftId = parsedId;
            }

            string? activityKind = null;
            if (doc.RootElement.TryGetProperty("ActivityKind", out var actProp))
            {
                if (actProp.ValueKind == JsonValueKind.Number && actProp.TryGetInt32(out var actNum))
                {
                    activityKind = actNum.ToString();
                }
                else if (actProp.ValueKind == JsonValueKind.String)
                {
                    activityKind = actProp.GetString();
                }
            }

            return (draftId, activityKind);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogWarning(ex, "Unable to parse SnapshotDataPayload for Case {CaseId}, Snapshot {SnapshotId}.", vCase.Id, vCase.SnapshotId);
            return (null, null);
        }
    }

    public async Task<VerificationDecision> ExecuteWithLeaseAsync(
        Guid decisionId,
        string leaseOwner,
        Guid leaseToken,
        bool isRetryAttempt,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        var isRelational = _dbContext.Database.IsRelational();
        await using var sharedTx = isRelational
            ? await _dbContext.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken)
            : null;

        try
        {
            VerificationDecision? decision;
            if (isRelational)
            {
                await _dbContext.Database.ExecuteSqlInterpolatedAsync(
                    $"SELECT id FROM administration.verification_decisions WHERE id = {decisionId} FOR UPDATE",
                    cancellationToken);

                decision = await _dbContext.VerificationDecisions
                    .Include(d => d.Case)
                        .ThenInclude(c => c!.Claims)
                    .Include(d => d.RejectionReasons)
                    .FirstOrDefaultAsync(d => d.Id == decisionId, cancellationToken);
            }
            else
            {
                decision = await _dbContext.VerificationDecisions
                    .Include(d => d.Case)
                        .ThenInclude(c => c!.Claims)
                    .Include(d => d.RejectionReasons)
                    .FirstOrDefaultAsync(d => d.Id == decisionId, cancellationToken);
            }

            if (decision is null || decision.Case is null)
            {
                if (sharedTx is not null)
                {
                    await sharedTx.RollbackAsync(CancellationToken.None);
                }
                throw new KeyNotFoundException($"VerificationDecision {decisionId} not found.");
            }

            // Idempotent return if another path already completed it cleanly
            if (decision.ProcessingStatus == VerificationProcessingStatus.Completed)
            {
                if (sharedTx is not null)
                {
                    await sharedTx.CommitAsync(cancellationToken);
                }
                return decision;
            }

            // Strict Lease Fencing Check
            if (decision.LeaseToken != leaseToken ||
                !string.Equals(decision.LeaseOwner, leaseOwner, StringComparison.Ordinal) ||
                decision.LeaseExpiresAtUtc is null ||
                decision.LeaseExpiresAtUtc <= nowUtc)
            {
                if (sharedTx is not null)
                {
                    await sharedTx.RollbackAsync(CancellationToken.None);
                }
                _logger.LogWarning(
                    "Fencing rejected execution for Decision {DecisionId}: expected token {ExpectedToken}, found token {ActualToken} owner {ActualOwner} expires {Expires}.",
                    decisionId, leaseToken, decision.LeaseToken, decision.LeaseOwner, decision.LeaseExpiresAtUtc);
                return decision;
            }

            // Refresh lease window while holding the row lock inside sharedTx
            decision.LeaseExpiresAtUtc = nowUtc.Add(InitialLeaseDuration);
            decision.LastAttemptAtUtc = nowUtc;

            var vCase = decision.Case;
            var claim = vCase.ActiveClaimId.HasValue
                ? vCase.Claims.FirstOrDefault(c => c.Id == vCase.ActiveClaimId.Value)
                : null;

            if (decision.TargetDraftId is null &&
                vCase.DraftSubjectType is DraftSubjectType.TransportCompanyFoundation or DraftSubjectType.TransportCompanyLicense)
            {
                var (draftId, actKind) = await ExtractTargetMetadataAsync(vCase, cancellationToken);
                decision.TargetDraftId ??= draftId;
                decision.TargetActivityKind ??= actKind;
            }

            var sharedDbTransaction = sharedTx?.GetDbTransaction();

            if (decision.DecisionType == VerificationDecisionType.IdentityApproved)
            {
                var promoResult = await DispatchApprovalAsync(vCase, decision, sharedDbTransaction, nowUtc, cancellationToken);
                if (!promoResult.Succeeded)
                {
                    throw new CoordinationFailureException(
                        promoResult.ErrorMessage ?? $"Promotion failed with reason {promoResult.FailureReason}.");
                }

                decision.ProcessingStatus = VerificationProcessingStatus.Completed;
                decision.CompletedAtUtc = nowUtc;
                decision.LastFailureError = null;
                ClearLease(decision);

                vCase.Status = VerificationCaseStatus.Completed;
                vCase.CompletedAtUtc = nowUtc;
                vCase.ActiveClaimId = null;
                vCase.ConcurrencyVersion++;

                if (claim is not null && claim.Status == VerificationClaimStatus.Active)
                {
                    claim.Status = VerificationClaimStatus.Released;
                    claim.ReleasedAtUtc = nowUtc;
                    claim.ReleaseReason = isRetryAttempt ? "IdentityApprovedAfterRetry" : "IdentityApproved";
                    claim.ConcurrencyVersion++;
                }

                _dbContext.AdminAuditLogs.Add(new AdminAuditLog
                {
                    Id = Guid.NewGuid(),
                    PerformedByUserId = decision.ReviewerId,
                    PerformedByRole = "VerificationReviewer",
                    Action = "VerificationCaseApproved",
                    TargetType = "VerificationCase",
                    TargetId = vCase.Id.ToString(),
                    Details = isRetryAttempt
                        ? $"Case approved by {decision.ReviewerName} (completed via retry recovery). Profile promoted to VerifiedVersion {promoResult.NewVerifiedVersion}."
                        : $"Case approved by {decision.ReviewerName}. Profile promoted to VerifiedVersion {promoResult.NewVerifiedVersion}.",
                    IpAddress = "internal",
                    Severity = AdminAuditSeverity.Info,
                    TimestampUtc = nowUtc
                });
            }
            else
            {
                var contractReasons = decision.RejectionReasons
                    .Select(r => new RejectionReasonContractItem(
                        r.TargetType.ToString(),
                        r.TargetIdentifier,
                        r.ReasonCode,
                        r.Description,
                        r.RequiresReplacement))
                    .ToList();

                var isFinal = (vCase.DraftSubjectType is DraftSubjectType.TransportCompanyFoundation
                                   or DraftSubjectType.TransportCompanyLicense
                                   or DraftSubjectType.TransportOfficeFoundation
                                   or DraftSubjectType.TransportOfficeCargoOfficeLicense
                                   or DraftSubjectType.TransportOfficeCargoAgencyLicense) &&
                              contractReasons.Any(r => r.ReasonCode.Equals("FINAL_REJECTION", StringComparison.OrdinalIgnoreCase));

                var reopenResult = await DispatchRejectionAsync(
                    vCase, decision, contractReasons, isFinal, sharedDbTransaction, nowUtc, cancellationToken);
                if (!reopenResult.Succeeded)
                {
                    throw new CoordinationFailureException(
                        reopenResult.ErrorMessage ?? $"Draft reopen failed with reason {reopenResult.FailureReason}.");
                }

                decision.ProcessingStatus = VerificationProcessingStatus.Completed;
                decision.CompletedAtUtc = nowUtc;
                decision.LastFailureError = null;
                ClearLease(decision);

                vCase.Status = isFinal
                    ? VerificationCaseStatus.Completed
                    : VerificationCaseStatus.RejectedWaitingAction;
                vCase.CompletedAtUtc = nowUtc;
                vCase.ActiveClaimId = null;
                vCase.ConcurrencyVersion++;

                if (claim is not null && claim.Status == VerificationClaimStatus.Active)
                {
                    claim.Status = VerificationClaimStatus.Released;
                    claim.ReleasedAtUtc = nowUtc;
                    claim.ReleaseReason = isFinal ? "FinalRejected" : "IdentityRejected";
                    claim.ConcurrencyVersion++;
                }

                _dbContext.AdminAuditLogs.Add(new AdminAuditLog
                {
                    Id = Guid.NewGuid(),
                    PerformedByUserId = decision.ReviewerId,
                    PerformedByRole = "VerificationReviewer",
                    Action = isFinal ? "VerificationCaseFinalRejected" : "VerificationCaseRejected",
                    TargetType = "VerificationCase",
                    TargetId = vCase.Id.ToString(),
                    Details = isFinal
                        ? $"Case final-rejected by {decision.ReviewerName} with {contractReasons.Count} rejection items."
                        : $"Case rejected by {decision.ReviewerName}. Draft reopened as ActionRequired with {contractReasons.Count} rejection items.",
                    IpAddress = "internal",
                    Severity = AdminAuditSeverity.Info,
                    TimestampUtc = nowUtc
                });
            }

            await _dbContext.SaveChangesAsync(cancellationToken);
            if (sharedTx is not null)
            {
                await sharedTx.CommitAsync(cancellationToken);
            }

            return decision;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            if (sharedTx is not null)
            {
                await sharedTx.RollbackAsync(CancellationToken.None);
            }

            _logger.LogWarning(ex,
                "Decision execution failed inside SharedTransaction for Decision {DecisionId} (RetryAttempt={IsRetry}). Rolling back and recording failure state.",
                decisionId, isRetryAttempt);

            _dbContext.ChangeTracker.Clear();

            return await RecordFailureOutsideSharedTxAsync(
                decisionId, leaseOwner, leaseToken, isRetryAttempt, ex.Message, nowUtc, cancellationToken);
        }
    }

    private async Task<VerificationDecision> RecordFailureOutsideSharedTxAsync(
        Guid decisionId,
        string leaseOwner,
        Guid leaseToken,
        bool isRetryAttempt,
        string errorMessage,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        await using var isolatedDb = _dbOptions is not null ? new AdministrationDbContext(_dbOptions) : null;
        var db = isolatedDb ?? _dbContext;

        var decision = await db.VerificationDecisions
            .Include(d => d.Case)
                .ThenInclude(c => c!.Claims)
            .FirstOrDefaultAsync(d => d.Id == decisionId, cancellationToken);

        if (decision is null)
        {
            throw new KeyNotFoundException($"VerificationDecision {decisionId} not found while recording failure.");
        }

        // Fencing check before recording failure: never overwrite a newer worker's Lease or Completed status
        if (decision.ProcessingStatus == VerificationProcessingStatus.Completed ||
            decision.LeaseToken != leaseToken ||
            !string.Equals(decision.LeaseOwner, leaseOwner, StringComparison.Ordinal))
        {
            return decision;
        }

        decision.ProcessingStatus = decision.DecisionType == VerificationDecisionType.IdentityApproved
            ? VerificationProcessingStatus.PromotionFailed
            : VerificationProcessingStatus.DraftReopenFailed;

        decision.RetryCount = isRetryAttempt
            ? decision.RetryCount + 1
            : Math.Max(1, decision.RetryCount);

        decision.LastFailureError = Truncate(errorMessage, 2000);
        decision.LastAttemptAtUtc = nowUtc;
        ClearLease(decision);

        var exhaustedNow = isRetryAttempt && decision.RetryCount >= BackoffSchedule.Length;
        if (exhaustedNow)
        {
            decision.IsExhausted = true;
            decision.NextRetryAtUtc = null;

            // Release any lingering Active Claim so no false reviewer hold persists while awaiting AdminOverride
            if (decision.Case is not null && decision.Case.ActiveClaimId.HasValue)
            {
                var claim = decision.Case.Claims.FirstOrDefault(c => c.Id == decision.Case.ActiveClaimId.Value);
                if (claim is not null && claim.Status == VerificationClaimStatus.Active)
                {
                    claim.Status = VerificationClaimStatus.Released;
                    claim.ReleasedAtUtc = nowUtc;
                    claim.ReleaseReason = "DecisionExhaustedPendingAdminOverride";
                    claim.ConcurrencyVersion++;
                }

                decision.Case.ActiveClaimId = null;
                decision.Case.ConcurrencyVersion++;
            }
        }
        else
        {
            var backoffIdx = isRetryAttempt
                ? Math.Clamp(decision.RetryCount, 0, BackoffSchedule.Length - 1)
                : 0;
            decision.NextRetryAtUtc = nowUtc.Add(BackoffSchedule[backoffIdx]);
        }

        var failureAction = exhaustedNow
            ? "VerificationDecisionRetryExhausted"
            : (decision.DecisionType == VerificationDecisionType.IdentityApproved
                ? "VerificationPromotionFailed"
                : "VerificationDraftReopenFailed");

        var auditLog = new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = decision.ReviewerId,
            PerformedByRole = "VerificationReviewer",
            Action = failureAction,
            TargetType = "VerificationDecision",
            TargetId = decision.Id.ToString(),
            Details = Truncate($"{failureAction} (Attempt {decision.RetryCount}): {errorMessage}", 2000),
            IpAddress = "internal",
            Severity = exhaustedNow ? AdminAuditSeverity.Critical : AdminAuditSeverity.Warning,
            TimestampUtc = nowUtc
        };

        db.AdminAuditLogs.Add(auditLog);

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (Exception auditEx) when (auditEx is not OperationCanceledException)
        {
            // Checkpoint recovery must survive even if failure-detail audit persistence itself fails
            _logger.LogError(auditEx,
                "Failed to persist failure AdminAuditLog for Decision {DecisionId}; retrying save without audit log so Checkpoint retry schedule survives.",
                decision.Id);
            db.Entry(auditLog).State = EntityState.Detached;
            await db.SaveChangesAsync(cancellationToken);
        }

        return decision;
    }

    private async Task<PromotionExecutionResult> DispatchApprovalAsync(
        VerificationCase vCase,
        VerificationDecision decision,
        System.Data.Common.DbTransaction? sharedDbTransaction,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var promoRequest = new PromotionExecutionRequest(
            vCase.Id,
            vCase.VerificationRequestId,
            vCase.UserId,
            decision.ReviewerId,
            decision.ReviewNotes,
            nowUtc);

        if (vCase.DraftSubjectType is null || vCase.DraftSubjectType == DraftSubjectType.PersonalIdentity)
        {
            return await _promotionCoordinator.PromoteVerifiedProfileAsync(promoRequest, cancellationToken);
        }

        if (vCase.DraftSubjectType == DraftSubjectType.DriverLicense && _licensePromotionCoordinator is not null)
        {
            return await _licensePromotionCoordinator.PromoteDriverLicenseAsync(promoRequest, cancellationToken);
        }

        if (vCase.DraftSubjectType is DraftSubjectType.VehicleIntegrated or DraftSubjectType.VehicleTractor or DraftSubjectType.VehicleTrailer
            && _vehiclePromotionCoordinator is not null)
        {
            return await _vehiclePromotionCoordinator.PromoteVehicleAsync(promoRequest, cancellationToken);
        }

        if (vCase.DraftSubjectType is DraftSubjectType.IndividualMerchantCommercial or DraftSubjectType.CompanyMerchantCommercial
            && _commercialVerificationCoordinator is not null)
        {
            return await _commercialVerificationCoordinator.PromoteCommercialAsync(
                new CommercialPromotionRequest(
                    vCase.Id,
                    vCase.VerificationRequestId,
                    vCase.UserId,
                    vCase.DraftSubjectType.Value,
                    decision.ReviewerId,
                    decision.ReviewNotes,
                    nowUtc),
                cancellationToken);
        }

        if (vCase.DraftSubjectType is DraftSubjectType.TransportOfficeFoundation
                or DraftSubjectType.TransportOfficeCargoOfficeLicense
                or DraftSubjectType.TransportOfficeCargoAgencyLicense
            && _transportOfficePromotionCoordinator is not null)
        {
            return await _transportOfficePromotionCoordinator.PromoteTransportOfficeAsync(
                new TransportOfficePromotionRequest(
                    vCase.Id,
                    vCase.VerificationRequestId,
                    vCase.UserId,
                    vCase.DraftSubjectType.Value,
                    decision.ReviewerId,
                    decision.ReviewNotes,
                    nowUtc),
                cancellationToken);
        }

        if (vCase.DraftSubjectType is DraftSubjectType.TransportCompanyFoundation or DraftSubjectType.TransportCompanyLicense
            && _transportCompanyVerificationCoordinator is not null)
        {
            return await _transportCompanyVerificationCoordinator.PromoteTransportCompanyAsync(
                new TransportCompanyPromotionRequest(
                    vCase.Id,
                    vCase.VerificationRequestId,
                    vCase.UserId,
                    vCase.DraftSubjectType.Value,
                    decision.ReviewerId,
                    decision.ReviewNotes,
                    nowUtc,
                    decision.TargetActivityKind,
                    sharedDbTransaction,
                    decision.TargetDraftId),
                cancellationToken);
        }

        return new PromotionExecutionResult(
            false,
            PromotionFailureReason.InvalidState,
            $"No promotion coordinator is registered for DraftSubjectType '{vCase.DraftSubjectType}'.");
    }

    private async Task<DraftReopenExecutionResult> DispatchRejectionAsync(
        VerificationCase vCase,
        VerificationDecision decision,
        IReadOnlyList<RejectionReasonContractItem> contractReasons,
        bool isFinalRejection,
        System.Data.Common.DbTransaction? sharedDbTransaction,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var reopenRequest = new DraftReopenExecutionRequest(
            vCase.Id,
            vCase.VerificationRequestId,
            vCase.UserId,
            decision.ReviewerId,
            contractReasons,
            decision.ReviewNotes,
            nowUtc);

        if (vCase.DraftSubjectType is null || vCase.DraftSubjectType == DraftSubjectType.PersonalIdentity)
        {
            return await _draftReopenCoordinator.ReopenDraftForActionRequiredAsync(reopenRequest, cancellationToken);
        }

        if (vCase.DraftSubjectType == DraftSubjectType.DriverLicense && _licenseActionRequiredCoordinator is not null)
        {
            return await _licenseActionRequiredCoordinator.ReopenDriverLicenseDraftAsync(reopenRequest, cancellationToken);
        }

        if (vCase.DraftSubjectType is DraftSubjectType.VehicleIntegrated or DraftSubjectType.VehicleTractor or DraftSubjectType.VehicleTrailer
            && _vehicleActionRequiredCoordinator is not null)
        {
            return await _vehicleActionRequiredCoordinator.ReopenVehicleDraftAsync(reopenRequest, cancellationToken);
        }

        if (vCase.DraftSubjectType is DraftSubjectType.IndividualMerchantCommercial or DraftSubjectType.CompanyMerchantCommercial
            && _commercialVerificationCoordinator is not null)
        {
            return await _commercialVerificationCoordinator.ReopenCommercialDraftForActionRequiredAsync(
                new CommercialDraftReopenRequest(
                    vCase.Id,
                    vCase.VerificationRequestId,
                    vCase.UserId,
                    vCase.DraftSubjectType.Value,
                    decision.ReviewerId,
                    contractReasons,
                    decision.ReviewNotes,
                    nowUtc),
                cancellationToken);
        }

        if (vCase.DraftSubjectType is DraftSubjectType.TransportOfficeFoundation
                or DraftSubjectType.TransportOfficeCargoOfficeLicense
                or DraftSubjectType.TransportOfficeCargoAgencyLicense
            && _transportOfficeActionRequiredCoordinator is not null)
        {
            return await _transportOfficeActionRequiredCoordinator.ReopenOrFinalizeTransportOfficeDraftAsync(
                new TransportOfficeDraftRejectionRequest(
                    vCase.Id,
                    vCase.VerificationRequestId,
                    vCase.UserId,
                    vCase.DraftSubjectType.Value,
                    decision.ReviewerId,
                    contractReasons,
                    decision.ReviewNotes,
                    nowUtc,
                    isFinalRejection),
                cancellationToken);
        }

        if (vCase.DraftSubjectType is DraftSubjectType.TransportCompanyFoundation or DraftSubjectType.TransportCompanyLicense
            && _transportCompanyActionRequiredCoordinator is not null)
        {
            return await _transportCompanyActionRequiredCoordinator.ReopenOrFinalizeTransportCompanyDraftAsync(
                new TransportCompanyDraftRejectionRequest(
                    vCase.Id,
                    vCase.VerificationRequestId,
                    vCase.UserId,
                    vCase.DraftSubjectType.Value,
                    decision.ReviewerId,
                    contractReasons,
                    decision.ReviewNotes,
                    nowUtc,
                    isFinalRejection,
                    decision.TargetActivityKind,
                    sharedDbTransaction,
                    decision.TargetDraftId),
                cancellationToken);
        }

        return new DraftReopenExecutionResult(
            false,
            DraftReopenFailureReason.InvalidState,
            $"No draft reopen coordinator is registered for DraftSubjectType '{vCase.DraftSubjectType}'.");
    }

    public static void ClearLease(VerificationDecision decision)
    {
        decision.LeaseOwner = null;
        decision.LeaseToken = null;
        decision.LeaseExpiresAtUtc = null;
    }

    private static string Truncate(string message, int maxLen) =>
        message.Length <= maxLen ? message : message[..maxLen];

    private sealed class CoordinationFailureException(string message) : Exception(message);
}

