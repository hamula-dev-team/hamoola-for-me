using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.Administration.Infrastructure.Workers;

public sealed class VerificationRetryWorker : BackgroundService
{
    private static readonly TimeSpan[] BackoffSchedule =
    [
        TimeSpan.FromSeconds(30),
        TimeSpan.FromMinutes(2),
        TimeSpan.FromMinutes(5),
        TimeSpan.FromMinutes(15),
        TimeSpan.FromMinutes(30)
    ];

    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<VerificationRetryWorker> _logger;

    public VerificationRetryWorker(
        IServiceProvider serviceProvider,
        ILogger<VerificationRetryWorker> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("VerificationRetryWorker started.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ProcessPendingRetriesAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred during VerificationRetryWorker execution loop.");
            }

            // Polling interval 15 seconds
            await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken);
        }

        _logger.LogInformation("VerificationRetryWorker stopped.");
    }

    public async Task ProcessPendingRetriesAsync(CancellationToken cancellationToken = default)
    {
        using var scope = _serviceProvider.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var promotionCoordinator = scope.ServiceProvider.GetService<IVerificationPromotionCoordinator>();
        var draftReopenCoordinator = scope.ServiceProvider.GetService<IDraftActionRequiredCoordinator>();
        var licensePromotionCoordinator = scope.ServiceProvider.GetService<IDriverLicensePromotionCoordinator>();
        var licenseReopenCoordinator = scope.ServiceProvider.GetService<IDriverLicenseActionRequiredCoordinator>();
        var vehiclePromotionCoordinator = scope.ServiceProvider.GetService<IVehiclePromotionCoordinator>();
        var vehicleReopenCoordinator = scope.ServiceProvider.GetService<IVehicleActionRequiredCoordinator>();
        var commercialCoordinator = scope.ServiceProvider.GetService<ICommercialVerificationCoordinator>();

        if (promotionCoordinator is null || draftReopenCoordinator is null)
        {
            return;
        }

        var now = DateTimeOffset.UtcNow;

        var retryableDecisions = await dbContext.VerificationDecisions
            .Include(d => d.Case)
            .Include(d => d.RejectionReasons)
            .Where(d => (d.ProcessingStatus == VerificationProcessingStatus.PromotionFailed
                      || d.ProcessingStatus == VerificationProcessingStatus.DraftReopenFailed
                      || d.ProcessingStatus == VerificationProcessingStatus.RetryingUnderAdminOverride)
                     && !d.IsExhausted
                     && (d.NextRetryAtUtc == null || d.NextRetryAtUtc <= now))
            .OrderBy(d => d.NextRetryAtUtc)
            .Take(10)
            .ToListAsync(cancellationToken);

        foreach (var decision in retryableDecisions)
        {
            if (decision.Case is null) continue;

            if (decision.DecisionType == VerificationDecisionType.IdentityApproved)
            {
                await RetryPromotionAsync(dbContext, promotionCoordinator, licensePromotionCoordinator, vehiclePromotionCoordinator, commercialCoordinator, decision, now, cancellationToken);
            }
            else if (decision.DecisionType == VerificationDecisionType.IdentityRejected)
            {
                await RetryDraftReopenAsync(dbContext, draftReopenCoordinator, licenseReopenCoordinator, vehicleReopenCoordinator, commercialCoordinator, decision, now, cancellationToken);
            }
        }
    }

    private async Task RetryPromotionAsync(
        AdministrationDbContext dbContext,
        IVerificationPromotionCoordinator coordinator,
        IDriverLicensePromotionCoordinator? licenseCoordinator,
        IVehiclePromotionCoordinator? vehicleCoordinator,
        ICommercialVerificationCoordinator? commercialCoordinator,
        Domain.Entities.VerificationDecision decision,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var vCase = decision.Case!;
        PromotionExecutionResult result;
        var promoRequest = new PromotionExecutionRequest(
            vCase.Id,
            vCase.VerificationRequestId,
            vCase.UserId,
            decision.ReviewerId,
            decision.ReviewNotes,
            now);

        if (vCase.DraftSubjectType is null || vCase.DraftSubjectType == DraftSubjectType.PersonalIdentity)
        {
            try
            {
                result = await coordinator.PromoteVerifiedProfileAsync(promoRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                result = new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType == DraftSubjectType.DriverLicense && licenseCoordinator is not null)
        {
            try
            {
                result = await licenseCoordinator.PromoteDriverLicenseAsync(promoRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                result = new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType is DraftSubjectType.VehicleIntegrated or DraftSubjectType.VehicleTractor or DraftSubjectType.VehicleTrailer
                 && vehicleCoordinator is not null)
        {
            try
            {
                result = await vehicleCoordinator.PromoteVehicleAsync(promoRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                result = new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType is DraftSubjectType.IndividualMerchantCommercial or DraftSubjectType.CompanyMerchantCommercial
                 && commercialCoordinator is not null)
        {
            try
            {
                result = await commercialCoordinator.PromoteCommercialAsync(
                    new CommercialPromotionRequest(
                        vCase.Id,
                        vCase.VerificationRequestId,
                        vCase.UserId,
                        vCase.DraftSubjectType.Value,
                        decision.ReviewerId,
                        decision.ReviewNotes,
                        now),
                    cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                result = new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
            }
        }
        else
        {
            result = new PromotionExecutionResult(
                false,
                PromotionFailureReason.InvalidState,
                $"No promotion coordinator is registered for DraftSubjectType '{vCase.DraftSubjectType}'.");
        }

        if (result.Succeeded)
        {
            decision.ProcessingStatus = VerificationProcessingStatus.Completed;
            decision.CompletedAtUtc = now;
            vCase.Status = VerificationCaseStatus.Completed;
            vCase.CompletedAtUtc = now;
            vCase.ActiveClaimId = null;

            _logger.LogInformation("Retry succeeded for promotion on case {CaseId}, decision {DecisionId}",
                vCase.Id, decision.Id);
        }
        else
        {
            decision.RetryCount++;
            decision.LastFailureError = result.ErrorMessage;

            if (decision.RetryCount >= BackoffSchedule.Length)
            {
                decision.IsExhausted = true;
                decision.NextRetryAtUtc = null;
                _logger.LogWarning("Promotion retry exhausted for decision {DecisionId} on case {CaseId}. Marked as Stuck.",
                    decision.Id, vCase.Id);
            }
            else
            {
                decision.NextRetryAtUtc = now.Add(BackoffSchedule[decision.RetryCount]);
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private async Task RetryDraftReopenAsync(
        AdministrationDbContext dbContext,
        IDraftActionRequiredCoordinator coordinator,
        IDriverLicenseActionRequiredCoordinator? licenseCoordinator,
        IVehicleActionRequiredCoordinator? vehicleCoordinator,
        ICommercialVerificationCoordinator? commercialCoordinator,
        Domain.Entities.VerificationDecision decision,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var vCase = decision.Case!;
        var contractReasons = decision.RejectionReasons
            .Select(r => new RejectionReasonContractItem(
                r.TargetType.ToString(),
                r.TargetIdentifier,
                r.ReasonCode,
                r.Description,
                r.RequiresReplacement))
            .ToList();

        DraftReopenExecutionResult result;
        var reopenRequest = new DraftReopenExecutionRequest(
            vCase.Id,
            vCase.VerificationRequestId,
            vCase.UserId,
            decision.ReviewerId,
            contractReasons,
            decision.ReviewNotes,
            now);

        if (vCase.DraftSubjectType is null || vCase.DraftSubjectType == DraftSubjectType.PersonalIdentity)
        {
            try
            {
                result = await coordinator.ReopenDraftForActionRequiredAsync(reopenRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                result = new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType == DraftSubjectType.DriverLicense && licenseCoordinator is not null)
        {
            try
            {
                result = await licenseCoordinator.ReopenDriverLicenseDraftAsync(reopenRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                result = new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType is DraftSubjectType.VehicleIntegrated or DraftSubjectType.VehicleTractor or DraftSubjectType.VehicleTrailer
                 && vehicleCoordinator is not null)
        {
            try
            {
                result = await vehicleCoordinator.ReopenVehicleDraftAsync(reopenRequest, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                result = new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
            }
        }
        else if (vCase.DraftSubjectType is DraftSubjectType.IndividualMerchantCommercial or DraftSubjectType.CompanyMerchantCommercial
                 && commercialCoordinator is not null)
        {
            try
            {
                result = await commercialCoordinator.ReopenCommercialDraftForActionRequiredAsync(
                    new CommercialDraftReopenRequest(
                        vCase.Id,
                        vCase.VerificationRequestId,
                        vCase.UserId,
                        vCase.DraftSubjectType.Value,
                        decision.ReviewerId,
                        contractReasons,
                        decision.ReviewNotes,
                        now),
                    cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                result = new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
            }
        }
        else
        {
            result = new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.InvalidState,
                $"No draft reopen coordinator is registered for DraftSubjectType '{vCase.DraftSubjectType}'.");
        }

        if (result.Succeeded)
        {
            decision.ProcessingStatus = VerificationProcessingStatus.Completed;
            decision.CompletedAtUtc = now;
            vCase.Status = VerificationCaseStatus.RejectedWaitingAction;
            vCase.CompletedAtUtc = now;
            vCase.ActiveClaimId = null;

            _logger.LogInformation("Retry succeeded for draft reopen on case {CaseId}, decision {DecisionId}",
                vCase.Id, decision.Id);
        }
        else
        {
            decision.RetryCount++;
            decision.LastFailureError = result.ErrorMessage;

            if (decision.RetryCount >= BackoffSchedule.Length)
            {
                decision.IsExhausted = true;
                decision.NextRetryAtUtc = null;
                _logger.LogWarning("Draft reopen retry exhausted for decision {DecisionId} on case {CaseId}. Marked as Stuck.",
                    decision.Id, vCase.Id);
            }
            else
            {
                decision.NextRetryAtUtc = now.Add(BackoffSchedule[decision.RetryCount]);
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }
}

