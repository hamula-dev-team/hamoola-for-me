using System.Text.Json;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.Administration.Infrastructure.Services;

public sealed class AdminOverrideService : IAdminOverrideService
{
    private readonly AdministrationDbContext _dbContext;
    private readonly IVerificationPromotionCoordinator _promotionCoordinator;
    private readonly IDraftActionRequiredCoordinator _draftReopenCoordinator;
    private readonly ILogger<AdminOverrideService> _logger;

    public AdminOverrideService(
        AdministrationDbContext dbContext,
        IVerificationPromotionCoordinator promotionCoordinator,
        IDraftActionRequiredCoordinator draftReopenCoordinator,
        ILogger<AdminOverrideService> logger)
    {
        _dbContext = dbContext;
        _promotionCoordinator = promotionCoordinator;
        _draftReopenCoordinator = draftReopenCoordinator;
        _logger = logger;
    }

    public async Task<AdminOverrideOperationDto> ReopenCaseAsync(
        Guid caseId,
        Guid superAdminId,
        string superAdminName,
        CaseReopenRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request?.Justification))
        {
            throw new ArgumentException("A non-empty justification is required to reopen a case.");
        }

        var now = DateTimeOffset.UtcNow;
        var vCase = await _dbContext.VerificationCases
            .Include(c => c.Claims)
            .FirstOrDefaultAsync(c => c.Id == caseId, cancellationToken);

        if (vCase is null)
        {
            throw new KeyNotFoundException($"Verification case {caseId} not found.");
        }

        if (vCase.Status is VerificationCaseStatus.Open or VerificationCaseStatus.Claimed or VerificationCaseStatus.Reopened)
        {
            throw new InvalidOperationException($"Cannot reopen case in active status {vCase.Status}. Only closed/completed cases can be reopened.");
        }

        // Release any remaining claim
        if (vCase.ActiveClaimId.HasValue)
        {
            var activeClaim = vCase.Claims.FirstOrDefault(c => c.Id == vCase.ActiveClaimId.Value);
            if (activeClaim is not null)
            {
                activeClaim.Status = VerificationClaimStatus.Released;
                activeClaim.ReleasedAtUtc = now;
                activeClaim.ReleaseReason = "CaseReopenedBySuperAdmin";
            }
            vCase.ActiveClaimId = null;
        }

        vCase.ReopenCount++;
        vCase.Status = VerificationCaseStatus.Reopened;
        vCase.LastReopenedAtUtc = now;
        vCase.CompletedAtUtc = null;
        vCase.ConcurrencyVersion++;

        var overrideOp = new AdminOverrideOperation
        {
            Id = Guid.NewGuid(),
            CaseId = vCase.Id,
            SuperAdminId = superAdminId,
            SuperAdminName = superAdminName,
            OperationType = AdminOverrideType.CaseReopening,
            Justification = request.Justification,
            DetailsPayload = JsonSerializer.Serialize(new { reopenCount = vCase.ReopenCount }),
            ExecutedAtUtc = now
        };

        _dbContext.AdminOverrideOperations.Add(overrideOp);

        _dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = superAdminId,
            PerformedByRole = "SuperAdmin",
            Action = "VerificationCaseReopened",
            TargetType = "VerificationCase",
            TargetId = vCase.Id.ToString(),
            Details = $"Case reopened by SuperAdmin {superAdminName}. Justification: {request.Justification}",
            IpAddress = "internal",
            Severity = AdminAuditSeverity.Warning,
            TimestampUtc = now
        });

        await _dbContext.SaveChangesAsync(cancellationToken);

        _logger.LogWarning("Case {CaseId} reopened by SuperAdmin {SuperAdminName}. Reopen count: {ReopenCount}",
            vCase.Id, superAdminName, vCase.ReopenCount);

        return new AdminOverrideOperationDto(
            overrideOp.Id,
            overrideOp.CaseId,
            overrideOp.SuperAdminId,
            overrideOp.SuperAdminName,
            overrideOp.OperationType,
            overrideOp.Justification,
            overrideOp.DetailsPayload,
            overrideOp.ExecutedAtUtc);
    }

    public async Task<AdminOverrideOperationDto> ForceReleaseClaimAsync(
        Guid caseId,
        Guid superAdminId,
        string superAdminName,
        ForceReleaseClaimRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request?.Justification))
        {
            throw new ArgumentException("A non-empty justification is required to force release a claim.");
        }

        var now = DateTimeOffset.UtcNow;
        var vCase = await _dbContext.VerificationCases
            .Include(c => c.Claims)
            .FirstOrDefaultAsync(c => c.Id == caseId, cancellationToken);

        if (vCase is null)
        {
            throw new KeyNotFoundException($"Verification case {caseId} not found.");
        }

        if (!vCase.ActiveClaimId.HasValue)
        {
            throw new InvalidOperationException("Case does not have an active claim to force release.");
        }

        var claim = vCase.Claims.FirstOrDefault(c => c.Id == vCase.ActiveClaimId.Value);
        if (claim is not null)
        {
            claim.Status = VerificationClaimStatus.ForceReleased;
            claim.ReleasedAtUtc = now;
            claim.ReleaseReason = $"[ForceReleased by {superAdminName}]: {request.Justification}";
            claim.ConcurrencyVersion++;
        }

        vCase.ActiveClaimId = null;
        vCase.Status = vCase.ReopenCount > 0 ? VerificationCaseStatus.Reopened : VerificationCaseStatus.Open;
        vCase.ConcurrencyVersion++;

        var overrideOp = new AdminOverrideOperation
        {
            Id = Guid.NewGuid(),
            CaseId = vCase.Id,
            SuperAdminId = superAdminId,
            SuperAdminName = superAdminName,
            OperationType = AdminOverrideType.ForceReleaseClaim,
            Justification = request.Justification,
            DetailsPayload = JsonSerializer.Serialize(new { claimId = claim?.Id, previousReviewer = claim?.ReviewerName }),
            ExecutedAtUtc = now
        };

        _dbContext.AdminOverrideOperations.Add(overrideOp);

        _dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = superAdminId,
            PerformedByRole = "SuperAdmin",
            Action = "VerificationClaimForceReleased",
            TargetType = "VerificationCase",
            TargetId = vCase.Id.ToString(),
            Details = $"Claim {claim?.Id} force released by SuperAdmin {superAdminName}. Justification: {request.Justification}",
            IpAddress = "internal",
            Severity = AdminAuditSeverity.Warning,
            TimestampUtc = now
        });

        await _dbContext.SaveChangesAsync(cancellationToken);

        _logger.LogWarning("Claim {ClaimId} on case {CaseId} force released by SuperAdmin {SuperAdminName}",
            claim?.Id, vCase.Id, superAdminName);

        return new AdminOverrideOperationDto(
            overrideOp.Id,
            overrideOp.CaseId,
            overrideOp.SuperAdminId,
            overrideOp.SuperAdminName,
            overrideOp.OperationType,
            overrideOp.Justification,
            overrideOp.DetailsPayload,
            overrideOp.ExecutedAtUtc);
    }

    public async Task<AdminOverrideOperationDto> RecoverStuckDecisionAsync(
        Guid decisionId,
        Guid superAdminId,
        string superAdminName,
        StuckRecoveryRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request?.Justification))
        {
            throw new ArgumentException("A non-empty justification is required to trigger stuck decision recovery.");
        }

        var now = DateTimeOffset.UtcNow;
        var decision = await _dbContext.VerificationDecisions
            .Include(d => d.Case)
            .Include(d => d.RejectionReasons)
            .FirstOrDefaultAsync(d => d.Id == decisionId, cancellationToken);

        if (decision is null || decision.Case is null)
        {
            throw new KeyNotFoundException($"Verification decision {decisionId} not found.");
        }

        var vCase = decision.Case;

        decision.IsExhausted = false;
        decision.ProcessingStatus = VerificationProcessingStatus.RetryingUnderAdminOverride;
        decision.NextRetryAtUtc = now;

        var overrideOp = new AdminOverrideOperation
        {
            Id = Guid.NewGuid(),
            CaseId = vCase.Id,
            SuperAdminId = superAdminId,
            SuperAdminName = superAdminName,
            OperationType = AdminOverrideType.StuckProcessingRecovery,
            Justification = request.Justification,
            DetailsPayload = JsonSerializer.Serialize(new { decisionId = decision.Id, previousError = decision.LastFailureError }),
            ExecutedAtUtc = now
        };

        _dbContext.AdminOverrideOperations.Add(overrideOp);

        _dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = superAdminId,
            PerformedByRole = "SuperAdmin",
            Action = "VerificationDecisionRecoveryTriggered",
            TargetType = "VerificationDecision",
            TargetId = decision.Id.ToString(),
            Details = $"Recovery triggered by SuperAdmin {superAdminName}. Justification: {request.Justification}",
            IpAddress = "internal",
            Severity = AdminAuditSeverity.Warning,
            TimestampUtc = now
        });

        // Attempt immediate coordination execution
        if (decision.DecisionType == VerificationDecisionType.IdentityApproved)
        {
            var promoRequest = new PromotionExecutionRequest(
                vCase.Id,
                vCase.VerificationRequestId,
                vCase.UserId,
                decision.ReviewerId,
                decision.ReviewNotes,
                now);

            PromotionExecutionResult result;
            try
            {
                result = await _promotionCoordinator.PromoteVerifiedProfileAsync(promoRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                result = new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
            }
            if (result.Succeeded)
            {
                decision.ProcessingStatus = VerificationProcessingStatus.Completed;
                decision.CompletedAtUtc = now;
                vCase.Status = VerificationCaseStatus.Completed;
                vCase.CompletedAtUtc = now;
                vCase.ActiveClaimId = null;
            }
            else
            {
                decision.ProcessingStatus = VerificationProcessingStatus.PromotionFailed;
                decision.LastFailureError = result.ErrorMessage;
                decision.NextRetryAtUtc = now.AddSeconds(30);
            }
        }
        else if (decision.DecisionType == VerificationDecisionType.IdentityRejected)
        {
            var contractReasons = decision.RejectionReasons
                .Select(r => new RejectionReasonContractItem(
                    r.TargetType.ToString(),
                    r.TargetIdentifier,
                    r.ReasonCode,
                    r.Description,
                    r.RequiresReplacement))
                .ToList();

            var reopenRequest = new DraftReopenExecutionRequest(
                vCase.Id,
                vCase.VerificationRequestId,
                vCase.UserId,
                decision.ReviewerId,
                contractReasons,
                decision.ReviewNotes,
                now);

            DraftReopenExecutionResult result;
            try
            {
                result = await _draftReopenCoordinator.ReopenDraftForActionRequiredAsync(reopenRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                result = new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
            }
            if (result.Succeeded)
            {
                decision.ProcessingStatus = VerificationProcessingStatus.Completed;
                decision.CompletedAtUtc = now;
                vCase.Status = VerificationCaseStatus.RejectedWaitingAction;
                vCase.CompletedAtUtc = now;
                vCase.ActiveClaimId = null;
            }
            else
            {
                decision.ProcessingStatus = VerificationProcessingStatus.DraftReopenFailed;
                decision.LastFailureError = result.ErrorMessage;
                decision.NextRetryAtUtc = now.AddSeconds(30);
            }
        }

        await _dbContext.SaveChangesAsync(cancellationToken);

        return new AdminOverrideOperationDto(
            overrideOp.Id,
            overrideOp.CaseId,
            overrideOp.SuperAdminId,
            overrideOp.SuperAdminName,
            overrideOp.OperationType,
            overrideOp.Justification,
            overrideOp.DetailsPayload,
            overrideOp.ExecutedAtUtc);
    }

    public async Task<IReadOnlyList<AdminOverrideOperationDto>> GetCaseOverridesAsync(
        Guid caseId,
        CancellationToken cancellationToken = default)
    {
        var ops = await _dbContext.AdminOverrideOperations
            .AsNoTracking()
            .Where(o => o.CaseId == caseId)
            .OrderByDescending(o => o.ExecutedAtUtc)
            .Select(o => new AdminOverrideOperationDto(
                o.Id,
                o.CaseId,
                o.SuperAdminId,
                o.SuperAdminName,
                o.OperationType,
                o.Justification,
                o.DetailsPayload,
                o.ExecutedAtUtc))
            .ToListAsync(cancellationToken);

        return ops;
    }
}

