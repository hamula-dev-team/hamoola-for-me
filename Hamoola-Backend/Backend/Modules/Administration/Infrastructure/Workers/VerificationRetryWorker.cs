using System.Data;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Administration.Infrastructure.Services;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.Administration.Infrastructure.Workers;

public sealed class VerificationRetryWorker : BackgroundService
{
    private static readonly TimeSpan[] BackoffSchedule = VerificationDecisionExecutionDispatcher.BackoffSchedule;

    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<VerificationRetryWorker> _logger;
    private readonly string _workerInstanceId;

    public VerificationRetryWorker(
        IServiceProvider serviceProvider,
        ILogger<VerificationRetryWorker> logger,
        string? workerInstanceId = null)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
        var rawId = string.IsNullOrWhiteSpace(workerInstanceId)
            ? $"retry-worker:{Environment.MachineName}:{Guid.NewGuid():N}"
            : workerInstanceId.Trim();
        _workerInstanceId = rawId.Length <= 100 ? rawId : rawId[..100];
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("VerificationRetryWorker started ({WorkerId}).", _workerInstanceId);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ProcessPendingRetriesAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogError(ex, "Error occurred during VerificationRetryWorker execution loop.");
            }

            // Polling interval 15 seconds
            await Task.Delay(TimeSpan.FromSeconds(15), stoppingToken);
        }

        _logger.LogInformation("VerificationRetryWorker stopped ({WorkerId}).", _workerInstanceId);
    }

    private const int MaxDecisionsPerCycle = 10;

    public async Task ProcessPendingRetriesAsync(CancellationToken cancellationToken = default)
    {
        for (var processed = 0; processed < MaxDecisionsPerCycle && !cancellationToken.IsCancellationRequested; processed++)
        {
            var acquired = await AcquireNextDueDecisionAsync(DateTimeOffset.UtcNow, cancellationToken);
            if (acquired is null)
            {
                break;
            }

            var (decisionId, leaseToken) = acquired.Value;

            // Fresh DI Scope per decision so Scoped DbContexts and Coordinators are never retained across scopes
            using var execScope = _serviceProvider.CreateScope();
            var dispatcher = ResolveDispatcher(execScope.ServiceProvider);
            if (dispatcher is null)
            {
                continue;
            }

            // Execute immediately one-by-one; SharedTransaction holds PostgreSQL FOR UPDATE row lock for the entire execution
            await dispatcher.ExecuteWithLeaseAsync(
                decisionId,
                _workerInstanceId,
                leaseToken,
                isRetryAttempt: true,
                nowUtc: DateTimeOffset.UtcNow,
                cancellationToken: cancellationToken);
        }
    }

    private async Task<(Guid DecisionId, Guid LeaseToken)?> AcquireNextDueDecisionAsync(
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        using var acquireScope = _serviceProvider.CreateScope();
        var dbContext = acquireScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var leaseDuration = TimeSpan.FromMinutes(3);
        var stalePendingCutoff = nowUtc.Subtract(leaseDuration);

        var isRelational = dbContext.Database.IsRelational();
        await using var acquireTx = isRelational
            ? await dbContext.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken)
            : null;

        try
        {
            Domain.Entities.VerificationDecision? decision;
            if (isRelational)
            {
                var pickedId = await dbContext.Database
                    .SqlQuery<Guid>($@"
                        SELECT id AS ""Value""
                        FROM administration.verification_decisions
                        WHERE is_exhausted = false
                          AND (lease_expires_at_utc IS NULL OR lease_expires_at_utc <= {nowUtc})
                          AND (
                                (processing_status IN ('PendingPromotion', 'PendingDraftReopen')
                                 AND ((lease_expires_at_utc IS NOT NULL AND lease_expires_at_utc <= {nowUtc})
                                      OR (lease_expires_at_utc IS NULL AND decided_at_utc <= {stalePendingCutoff})))
                             OR (processing_status IN ('PromotionFailed', 'DraftReopenFailed', 'RetryingUnderAdminOverride')
                                 AND (next_retry_at_utc IS NULL OR next_retry_at_utc <= {nowUtc}))
                          )
                        ORDER BY COALESCE(next_retry_at_utc, decided_at_utc) ASC
                        FOR UPDATE SKIP LOCKED
                        LIMIT 1")
                    .FirstOrDefaultAsync(cancellationToken);

                decision = pickedId == Guid.Empty
                    ? null
                    : await dbContext.VerificationDecisions.FirstOrDefaultAsync(d => d.Id == pickedId, cancellationToken);
            }
            else
            {
                decision = await dbContext.VerificationDecisions
                    .Where(d => !d.IsExhausted
                        && (d.LeaseExpiresAtUtc == null || d.LeaseExpiresAtUtc <= nowUtc)
                        && ((d.ProcessingStatus == VerificationProcessingStatus.PendingPromotion
                                || d.ProcessingStatus == VerificationProcessingStatus.PendingDraftReopen)
                               && ((d.LeaseExpiresAtUtc != null && d.LeaseExpiresAtUtc <= nowUtc)
                                   || (d.LeaseExpiresAtUtc == null && d.DecidedAtUtc <= stalePendingCutoff))
                            || (d.ProcessingStatus == VerificationProcessingStatus.PromotionFailed
                                || d.ProcessingStatus == VerificationProcessingStatus.DraftReopenFailed
                                || d.ProcessingStatus == VerificationProcessingStatus.RetryingUnderAdminOverride)
                               && (d.NextRetryAtUtc == null || d.NextRetryAtUtc <= nowUtc)))
                    .OrderBy(d => d.NextRetryAtUtc ?? d.DecidedAtUtc)
                    .FirstOrDefaultAsync(cancellationToken);
            }

            if (decision is null)
            {
                if (acquireTx is not null)
                {
                    await acquireTx.RollbackAsync(cancellationToken);
                }
                return null;
            }

            var token = Guid.NewGuid();
            decision.LeaseOwner = _workerInstanceId;
            decision.LeaseToken = token;
            decision.LeaseExpiresAtUtc = nowUtc.Add(leaseDuration);
            decision.LastAttemptAtUtc = nowUtc;

            await dbContext.SaveChangesAsync(cancellationToken);
            if (acquireTx is not null)
            {
                await acquireTx.CommitAsync(cancellationToken);
            }

            return (decision.Id, token);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            if (acquireTx is not null)
            {
                await acquireTx.RollbackAsync(CancellationToken.None);
            }
            _logger.LogError(ex, "Failed to acquire next retryable verification decision.");
            return null;
        }
    }

    private static IVerificationDecisionExecutionDispatcher? ResolveDispatcher(IServiceProvider sp)
    {
        var registered = sp.GetService<IVerificationDecisionExecutionDispatcher>();
        if (registered is not null)
        {
            return registered;
        }

        var dbContext = sp.GetService<AdministrationDbContext>();
        var promotionCoordinator = sp.GetService<IVerificationPromotionCoordinator>();
        var draftReopenCoordinator = sp.GetService<IDraftActionRequiredCoordinator>();
        if (dbContext is null || promotionCoordinator is null || draftReopenCoordinator is null)
        {
            return null;
        }

        return new VerificationDecisionExecutionDispatcher(
            dbContext,
            promotionCoordinator,
            draftReopenCoordinator,
            sp.GetService<ILogger<VerificationDecisionExecutionDispatcher>>()
                ?? Microsoft.Extensions.Logging.Abstractions.NullLogger<VerificationDecisionExecutionDispatcher>.Instance,
            sp.GetService<DbContextOptions<AdministrationDbContext>>(),
            sp.GetService<IDriverLicensePromotionCoordinator>(),
            sp.GetService<IDriverLicenseActionRequiredCoordinator>(),
            sp.GetService<IVehiclePromotionCoordinator>(),
            sp.GetService<IVehicleActionRequiredCoordinator>(),
            sp.GetService<ICommercialVerificationCoordinator>(),
            sp.GetService<ITransportOfficeVerificationCoordinator>(),
            sp.GetService<ITransportOfficeActionRequiredCoordinator>(),
            sp.GetService<ITransportCompanyVerificationCoordinator>(),
            sp.GetService<ITransportCompanyActionRequiredCoordinator>(),
            sp.GetService<IVerificationSnapshotReader>());
    }
}
