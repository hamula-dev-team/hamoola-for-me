using System.Data;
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
    private readonly VerificationDecisionExecutionDispatcher _dispatcher;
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
        ICommercialVerificationCoordinator? commercialVerificationCoordinator = null,
        ITransportCompanyVerificationCoordinator? transportCompanyVerificationCoordinator = null,
        ITransportCompanyActionRequiredCoordinator? transportCompanyActionRequiredCoordinator = null,
        ITransportOfficeVerificationCoordinator? transportOfficePromotionCoordinator = null,
        ITransportOfficeActionRequiredCoordinator? transportOfficeActionRequiredCoordinator = null,
        IVerificationSnapshotReader? snapshotReader = null,
        VerificationDecisionExecutionDispatcher? dispatcher = null,
        ILogger<VerificationDecisionExecutionDispatcher>? dispatcherLogger = null)
    {
        _dbContext = dbContext;
        _logger = logger;
        _dispatcher = dispatcher ?? new VerificationDecisionExecutionDispatcher(
            dbContext,
            promotionCoordinator,
            draftReopenCoordinator,
            dispatcherLogger ?? Microsoft.Extensions.Logging.Abstractions.NullLogger<VerificationDecisionExecutionDispatcher>.Instance,
            dbOptions: null,
            licensePromotionCoordinator: licensePromotionCoordinator,
            licenseActionRequiredCoordinator: licenseActionRequiredCoordinator,
            vehiclePromotionCoordinator: vehiclePromotionCoordinator,
            vehicleActionRequiredCoordinator: vehicleActionRequiredCoordinator,
            commercialVerificationCoordinator: commercialVerificationCoordinator,
            transportOfficePromotionCoordinator: transportOfficePromotionCoordinator,
            transportOfficeActionRequiredCoordinator: transportOfficeActionRequiredCoordinator,
            transportCompanyVerificationCoordinator: transportCompanyVerificationCoordinator,
            transportCompanyActionRequiredCoordinator: transportCompanyActionRequiredCoordinator,
            snapshotReader: snapshotReader);
    }

    public Task<VerificationDecisionResultDto> ApproveCaseAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        string reviewerName,
        ApproveVerificationCaseRequest request,
        CancellationToken cancellationToken = default)
        => ExecuteDecisionAsync(
            caseId,
            claimId,
            reviewerId,
            reviewerName,
            VerificationDecisionType.IdentityApproved,
            VerificationProcessingStatus.PendingPromotion,
            request?.Notes,
            rejectionReasons: Array.Empty<RejectionReasonInputDto>(),
            cancellationToken);

    public Task<VerificationDecisionResultDto> RejectCaseAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        string reviewerName,
        RejectVerificationCaseRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request is null || request.RejectionReasons is null || request.RejectionReasons.Count == 0)
        {
            throw new ArgumentException("At least one structured rejection reason item is required to reject a case.");
        }

        return ExecuteDecisionAsync(
            caseId,
            claimId,
            reviewerId,
            reviewerName,
            VerificationDecisionType.IdentityRejected,
            VerificationProcessingStatus.PendingDraftReopen,
            request.Notes,
            request.RejectionReasons,
            cancellationToken);
    }

    private async Task<VerificationDecisionResultDto> ExecuteDecisionAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        string reviewerName,
        VerificationDecisionType decisionType,
        VerificationProcessingStatus initialStatus,
        string? reviewNotes,
        IReadOnlyList<RejectionReasonInputDto> rejectionReasons,
        CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;
        var leaseOwner = $"decision-svc:{Environment.MachineName}:{Guid.NewGuid():N}";
        if (leaseOwner.Length > 100)
        {
            leaseOwner = leaseOwner[..100];
        }
        var leaseToken = Guid.NewGuid();

        Guid decisionId;
        var isRelational = _dbContext.Database.IsRelational();
        await using (var checkpointTx = isRelational
            ? await _dbContext.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken)
            : null)
        {
            var vCase = await LoadAndValidateClaimAsync(caseId, claimId, reviewerId, now, isRelational, cancellationToken);
            if (vCase.Status != VerificationCaseStatus.Claimed)
            {
                throw new InvalidOperationException($"Cannot decide case in status {vCase.Status}. Must be Claimed.");
            }

            var (targetDraftId, targetActivityKind) = await _dispatcher.ExtractTargetMetadataAsync(vCase, cancellationToken);

            var decision = new VerificationDecision
            {
                Id = Guid.NewGuid(),
                CaseId = vCase.Id,
                ReviewerId = reviewerId,
                ReviewerName = reviewerName,
                DecisionType = decisionType,
                ProcessingStatus = initialStatus,
                ReviewNotes = reviewNotes,
                DecidedAtUtc = now,
                RetryCount = 0,
                LeaseOwner = leaseOwner,
                LeaseToken = leaseToken,
                LeaseExpiresAtUtc = now.Add(_dispatcher.InitialLeaseDuration),
                LastAttemptAtUtc = now,
                TargetDraftId = targetDraftId,
                TargetActivityKind = targetActivityKind
            };

            foreach (var r in rejectionReasons)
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

            try
            {
                await _dbContext.SaveChangesAsync(cancellationToken);
                if (checkpointTx is not null)
                {
                    await checkpointTx.CommitAsync(cancellationToken);
                }
            }
            catch (DbUpdateException ex)
            {
                if (checkpointTx is not null)
                {
                    await checkpointTx.RollbackAsync(CancellationToken.None);
                }
                throw new InvalidOperationException(
                    "A verification decision is already pending or undergoing retry recovery for this case.", ex);
            }

            decisionId = decision.Id;
        }

        // Execute promotion / reopen / audit inside unified SharedTransaction with Lease fencing
        var finalDecision = await _dispatcher.ExecuteWithLeaseAsync(
            decisionId,
            leaseOwner,
            leaseToken,
            isRetryAttempt: false,
            nowUtc: now,
            cancellationToken: cancellationToken);

        return new VerificationDecisionResultDto(
            finalDecision.Id,
            caseId,
            finalDecision.DecisionType,
            finalDecision.ProcessingStatus,
            finalDecision.DecidedAtUtc,
            finalDecision.ReviewNotes,
            rejectionReasons);
    }

    private async Task<VerificationCase> LoadAndValidateClaimAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        DateTimeOffset now,
        bool isRelational,
        CancellationToken cancellationToken)
    {
        var vCase = isRelational
            ? await _dbContext.VerificationCases
                .FromSqlInterpolated($"SELECT * FROM administration.verification_cases WHERE id = {caseId} FOR UPDATE")
                .Include(c => c.Claims)
                .FirstOrDefaultAsync(cancellationToken)
            : await _dbContext.VerificationCases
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

        return vCase;
    }
}
