using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.Administration.Infrastructure.Services;

public sealed class VerificationDecisionService : IVerificationDecisionService
{
    private readonly AdministrationDbContext _dbContext;
    private readonly IVerificationPromotionCoordinator _promotionCoordinator;
    private readonly IDraftActionRequiredCoordinator _draftReopenCoordinator;
    private readonly IDriverLicensePromotionCoordinator? _licensePromotionCoordinator;
    private readonly IDriverLicenseActionRequiredCoordinator? _licenseActionRequiredCoordinator;
    private readonly IVehiclePromotionCoordinator? _vehiclePromotionCoordinator;
    private readonly IVehicleActionRequiredCoordinator? _vehicleActionRequiredCoordinator;
    private readonly ICommercialVerificationCoordinator? _commercialVerificationCoordinator;
    private readonly ILogger<VerificationDecisionService> _logger;

    public VerificationDecisionService(
        AdministrationDbContext dbContext,
        IVerificationPromotionCoordinator promotionCoordinator,
        IDraftActionRequiredCoordinator draftReopenCoordinator,
        ILogger<VerificationDecisionService> logger,
        IDriverLicensePromotionCoordinator? licensePromotionCoordinator = null,
        IDriverLicenseActionRequiredCoordinator? licenseActionRequiredCoordinator = null,
        IVehiclePromotionCoordinator? vehiclePromotionCoordinator = null,
        IVehicleActionRequiredCoordinator? vehicleActionRequiredCoordinator = null,
        ICommercialVerificationCoordinator? commercialVerificationCoordinator = null)
    {
        _dbContext = dbContext;
        _promotionCoordinator = promotionCoordinator;
        _draftReopenCoordinator = draftReopenCoordinator;
        _logger = logger;
        _licensePromotionCoordinator = licensePromotionCoordinator;
        _licenseActionRequiredCoordinator = licenseActionRequiredCoordinator;
        _vehiclePromotionCoordinator = vehiclePromotionCoordinator;
        _vehicleActionRequiredCoordinator = vehicleActionRequiredCoordinator;
        _commercialVerificationCoordinator = commercialVerificationCoordinator;
    }

    public async Task<VerificationDecisionResultDto> ApproveCaseAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        string reviewerName,
        ApproveVerificationCaseRequest request,
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var (vCase, claim) = await ValidateActiveClaimAsync(caseId, claimId, reviewerId, cancellationToken);

        if (vCase.Status != VerificationCaseStatus.Claimed)
        {
            throw new InvalidOperationException($"Cannot approve case in status {vCase.Status}. Must be Claimed.");
        }

        // 1. Create Decision in PendingPromotion
        var decision = new VerificationDecision
        {
            Id = Guid.NewGuid(),
            CaseId = vCase.Id,
            ReviewerId = reviewerId,
            ReviewerName = reviewerName,
            DecisionType = VerificationDecisionType.IdentityApproved,
            ProcessingStatus = VerificationProcessingStatus.PendingPromotion,
            ReviewNotes = request.Notes,
            DecidedAtUtc = now,
            RetryCount = 0
        };

        _dbContext.VerificationDecisions.Add(decision);
        vCase.ConcurrencyVersion++;
        await _dbContext.SaveChangesAsync(cancellationToken);

        // 2. Route Promotion Coordinator by DraftSubjectType
        PromotionExecutionResult promoResult;
        var promoRequest = new PromotionExecutionRequest(
            vCase.Id,
            vCase.VerificationRequestId,
            vCase.UserId,
            reviewerId,
            request.Notes,
            now);

        if (vCase.DraftSubjectType is null || vCase.DraftSubjectType == DraftSubjectType.PersonalIdentity)
        {
            try
            {
                promoResult = await _promotionCoordinator.PromoteVerifiedProfileAsync(promoRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                promoResult = new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType == DraftSubjectType.DriverLicense && _licensePromotionCoordinator is not null)
        {
            try
            {
                promoResult = await _licensePromotionCoordinator.PromoteDriverLicenseAsync(promoRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                promoResult = new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType is DraftSubjectType.VehicleIntegrated or DraftSubjectType.VehicleTractor or DraftSubjectType.VehicleTrailer
                 && _vehiclePromotionCoordinator is not null)
        {
            try
            {
                promoResult = await _vehiclePromotionCoordinator.PromoteVehicleAsync(promoRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                promoResult = new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType is DraftSubjectType.IndividualMerchantCommercial or DraftSubjectType.CompanyMerchantCommercial
                 && _commercialVerificationCoordinator is not null)
        {
            try
            {
                promoResult = await _commercialVerificationCoordinator.PromoteCommercialAsync(
                    new CommercialPromotionRequest(
                        vCase.Id,
                        vCase.VerificationRequestId,
                        vCase.UserId,
                        vCase.DraftSubjectType.Value,
                        reviewerId,
                        request.Notes,
                        now),
                    cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                promoResult = new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
            }
        }
        else
        {
            promoResult = new PromotionExecutionResult(
                false,
                PromotionFailureReason.InvalidState,
                $"No promotion coordinator is registered for DraftSubjectType '{vCase.DraftSubjectType}'.");
        }

        if (promoResult.Succeeded)
        {
            decision.ProcessingStatus = VerificationProcessingStatus.Completed;
            decision.CompletedAtUtc = now;

            vCase.Status = VerificationCaseStatus.Completed;
            vCase.CompletedAtUtc = now;
            vCase.ActiveClaimId = null;
            vCase.ConcurrencyVersion++;

            claim.Status = VerificationClaimStatus.Released;
            claim.ReleasedAtUtc = now;
            claim.ReleaseReason = "IdentityApproved";
            claim.ConcurrencyVersion++;

            _dbContext.AdminAuditLogs.Add(new AdminAuditLog
            {
                Id = Guid.NewGuid(),
                PerformedByUserId = reviewerId,
                PerformedByRole = "VerificationReviewer",
                Action = "VerificationCaseApproved",
                TargetType = "VerificationCase",
                TargetId = vCase.Id.ToString(),
                Details = $"Case approved by {reviewerName}. Profile promoted to VerifiedVersion {promoResult.NewVerifiedVersion}.",
                IpAddress = "internal",
                Severity = AdminAuditSeverity.Info,
                TimestampUtc = now
            });
        }
        else
        {
            decision.ProcessingStatus = VerificationProcessingStatus.PromotionFailed;
            decision.LastFailureError = promoResult.ErrorMessage;
            decision.RetryCount = 1;
            decision.NextRetryAtUtc = now.AddSeconds(30);

            _logger.LogWarning("Promotion failed for case {CaseId}, scheduled for retry at {NextRetryUtc}: {Error}",
                caseId, decision.NextRetryAtUtc, promoResult.ErrorMessage);

            _dbContext.AdminAuditLogs.Add(new AdminAuditLog
            {
                Id = Guid.NewGuid(),
                PerformedByUserId = reviewerId,
                PerformedByRole = "VerificationReviewer",
                Action = "VerificationPromotionFailed",
                TargetType = "VerificationDecision",
                TargetId = decision.Id.ToString(),
                Details = $"Promotion failed: {promoResult.ErrorMessage}. Scheduled for background retry.",
                IpAddress = "internal",
                Severity = AdminAuditSeverity.Warning,
                TimestampUtc = now
            });
        }

        await _dbContext.SaveChangesAsync(cancellationToken);

        return new VerificationDecisionResultDto(
            decision.Id,
            vCase.Id,
            decision.DecisionType,
            decision.ProcessingStatus,
            decision.DecidedAtUtc,
            decision.ReviewNotes,
            Array.Empty<RejectionReasonInputDto>());
    }

    public async Task<VerificationDecisionResultDto> RejectCaseAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        string reviewerName,
        RejectVerificationCaseRequest request,
        CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var (vCase, claim) = await ValidateActiveClaimAsync(caseId, claimId, reviewerId, cancellationToken);

        if (vCase.Status != VerificationCaseStatus.Claimed)
        {
            throw new InvalidOperationException($"Cannot reject case in status {vCase.Status}. Must be Claimed.");
        }

        if (request.RejectionReasons is null || request.RejectionReasons.Count == 0)
        {
            throw new ArgumentException("At least one structured rejection reason item is required to reject a case.");
        }

        // 1. Create Decision in PendingDraftReopen
        var decision = new VerificationDecision
        {
            Id = Guid.NewGuid(),
            CaseId = vCase.Id,
            ReviewerId = reviewerId,
            ReviewerName = reviewerName,
            DecisionType = VerificationDecisionType.IdentityRejected,
            ProcessingStatus = VerificationProcessingStatus.PendingDraftReopen,
            ReviewNotes = request.Notes,
            DecidedAtUtc = now,
            RetryCount = 0
        };

        foreach (var r in request.RejectionReasons)
        {
            decision.RejectionReasons.Add(new RejectionReasonItem
            {
                Id = Guid.NewGuid(),
                DecisionId = decision.Id,
                TargetType = r.TargetType,
                TargetIdentifier = r.TargetIdentifier,
                ReasonCode = r.ReasonCode,
                Description = r.Description,
                RequiresReplacement = r.RequiresReplacement
            });
        }

        _dbContext.VerificationDecisions.Add(decision);
        vCase.ConcurrencyVersion++;
        await _dbContext.SaveChangesAsync(cancellationToken);

        // 2. Invoke Draft Reopen Coordinator in UserManagement
        var contractReasons = request.RejectionReasons
            .Select(r => new RejectionReasonContractItem(
                r.TargetType.ToString(),
                r.TargetIdentifier,
                r.ReasonCode,
                r.Description,
                r.RequiresReplacement))
            .ToList();

        // 2. Route Draft Reopen Coordinator by DraftSubjectType
        DraftReopenExecutionResult reopenResult;
        var reopenRequest = new DraftReopenExecutionRequest(
            vCase.Id,
            vCase.VerificationRequestId,
            vCase.UserId,
            reviewerId,
            contractReasons,
            request.Notes,
            now);

        if (vCase.DraftSubjectType is null || vCase.DraftSubjectType == DraftSubjectType.PersonalIdentity)
        {
            try
            {
                reopenResult = await _draftReopenCoordinator.ReopenDraftForActionRequiredAsync(reopenRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                reopenResult = new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType == DraftSubjectType.DriverLicense && _licenseActionRequiredCoordinator is not null)
        {
            try
            {
                reopenResult = await _licenseActionRequiredCoordinator.ReopenDriverLicenseDraftAsync(reopenRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                reopenResult = new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType is DraftSubjectType.VehicleIntegrated or DraftSubjectType.VehicleTractor or DraftSubjectType.VehicleTrailer
                 && _vehicleActionRequiredCoordinator is not null)
        {
            try
            {
                reopenResult = await _vehicleActionRequiredCoordinator.ReopenVehicleDraftAsync(reopenRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                reopenResult = new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType is DraftSubjectType.IndividualMerchantCommercial or DraftSubjectType.CompanyMerchantCommercial
                 && _commercialVerificationCoordinator is not null)
        {
            try
            {
                reopenResult = await _commercialVerificationCoordinator.ReopenCommercialDraftForActionRequiredAsync(
                    new CommercialDraftReopenRequest(
                        vCase.Id,
                        vCase.VerificationRequestId,
                        vCase.UserId,
                        vCase.DraftSubjectType.Value,
                        reviewerId,
                        contractReasons,
                        request.Notes,
                        now),
                    cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                reopenResult = new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
            }
        }
        else
        {
            reopenResult = new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.InvalidState,
                $"No draft reopen coordinator is registered for DraftSubjectType '{vCase.DraftSubjectType}'.");
        }

        if (reopenResult.Succeeded)
        {
            decision.ProcessingStatus = VerificationProcessingStatus.Completed;
            decision.CompletedAtUtc = now;

            vCase.Status = VerificationCaseStatus.RejectedWaitingAction;
            vCase.CompletedAtUtc = now;
            vCase.ActiveClaimId = null;
            vCase.ConcurrencyVersion++;

            claim.Status = VerificationClaimStatus.Released;
            claim.ReleasedAtUtc = now;
            claim.ReleaseReason = "IdentityRejected";
            claim.ConcurrencyVersion++;

            _dbContext.AdminAuditLogs.Add(new AdminAuditLog
            {
                Id = Guid.NewGuid(),
                PerformedByUserId = reviewerId,
                PerformedByRole = "VerificationReviewer",
                Action = "VerificationCaseRejected",
                TargetType = "VerificationCase",
                TargetId = vCase.Id.ToString(),
                Details = $"Case rejected by {reviewerName}. Draft reopened as ActionRequired with {contractReasons.Count} rejection items.",
                IpAddress = "internal",
                Severity = AdminAuditSeverity.Info,
                TimestampUtc = now
            });
        }
        else
        {
            decision.ProcessingStatus = VerificationProcessingStatus.DraftReopenFailed;
            decision.LastFailureError = reopenResult.ErrorMessage;
            decision.RetryCount = 1;
            decision.NextRetryAtUtc = now.AddSeconds(30);

            _logger.LogWarning("Draft reopen failed for case {CaseId}, scheduled for retry at {NextRetryUtc}: {Error}",
                caseId, decision.NextRetryAtUtc, reopenResult.ErrorMessage);

            _dbContext.AdminAuditLogs.Add(new AdminAuditLog
            {
                Id = Guid.NewGuid(),
                PerformedByUserId = reviewerId,
                PerformedByRole = "VerificationReviewer",
                Action = "VerificationDraftReopenFailed",
                TargetType = "VerificationDecision",
                TargetId = decision.Id.ToString(),
                Details = $"Draft reopen failed: {reopenResult.ErrorMessage}. Scheduled for background retry.",
                IpAddress = "internal",
                Severity = AdminAuditSeverity.Warning,
                TimestampUtc = now
            });
        }

        await _dbContext.SaveChangesAsync(cancellationToken);

        return new VerificationDecisionResultDto(
            decision.Id,
            vCase.Id,
            decision.DecisionType,
            decision.ProcessingStatus,
            decision.DecidedAtUtc,
            decision.ReviewNotes,
            request.RejectionReasons);
    }

    private async Task<(VerificationCase Case, VerificationClaim Claim)> ValidateActiveClaimAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;

        var vCase = await _dbContext.VerificationCases
            .Include(c => c.Claims)
            .FirstOrDefaultAsync(c => c.Id == caseId, cancellationToken);

        if (vCase is null)
        {
            throw new KeyNotFoundException($"Verification case {caseId} not found.");
        }

        if (vCase.ActiveClaimId != claimId)
        {
            throw new InvalidOperationException("Supplied claim ID is not the active claim for this case.");
        }

        var claim = vCase.Claims.FirstOrDefault(c => c.Id == claimId);
        if (claim is null || claim.Status != VerificationClaimStatus.Active)
        {
            throw new InvalidOperationException("Claim is not active.");
        }

        if (claim.ReviewerId != reviewerId)
        {
            throw new UnauthorizedAccessException("Claim belongs to another reviewer.");
        }

        if (claim.ExpiresAtUtc <= now)
        {
            claim.Status = VerificationClaimStatus.Expired;
            await _dbContext.SaveChangesAsync(cancellationToken);
            throw new InvalidOperationException("Claim has expired. Please claim the case again.");
        }

        var hasInFlightDecision = await _dbContext.VerificationDecisions
            .AnyAsync(d => d.CaseId == vCase.Id && d.ProcessingStatus != VerificationProcessingStatus.Completed, cancellationToken);
        if (hasInFlightDecision)
        {
            throw new InvalidOperationException("A verification decision is already pending or undergoing retry recovery for this case.");
        }

        return (vCase, claim);
    }
}

