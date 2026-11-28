using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Workers;

public sealed class VerificationCaseIngestionRetryWorker(
    IServiceScopeFactory scopeFactory,
    TimeProvider timeProvider,
    ILogger<VerificationCaseIngestionRetryWorker> logger) : BackgroundService, IVerificationCaseIngestionRetryService
{
    private const int MaxIngestionAttempts = 6; // 1 initial attempt + 5 scheduled retries
    private static readonly TimeSpan PollInterval = TimeSpan.FromSeconds(15);
    private static readonly TimeSpan LeaseDuration = TimeSpan.FromMinutes(2);
    private static readonly TimeSpan[] BackoffSchedule =
    [
        TimeSpan.FromSeconds(30),
        TimeSpan.FromMinutes(2),
        TimeSpan.FromMinutes(5),
        TimeSpan.FromMinutes(15),
        TimeSpan.FromMinutes(30)
    ];

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("VerificationCaseIngestionRetryWorker started.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ProcessPendingIngestionsAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unhandled error in VerificationCaseIngestionRetryWorker cycle.");
            }

            try
            {
                await Task.Delay(PollInterval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }

        logger.LogInformation("VerificationCaseIngestionRetryWorker stopped.");
    }

    public async Task<int> ProcessPendingIngestionsAsync(CancellationToken cancellationToken = default)
    {
        var now = timeProvider.GetUtcNow();
        using var listScope = scopeFactory.CreateScope();
        var listDb = listScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var dueRequestIds = await listDb.VerificationRequests
            .AsNoTracking()
            .Where(r =>
                ((r.IngestionStatus == CaseIngestionStatus.RetryPending &&
                  (r.NextIngestionRetryAtUtc == null || r.NextIngestionRetryAtUtc <= now)) ||
                 ((r.IngestionStatus == CaseIngestionStatus.NotAttempted ||
                   r.IngestionStatus == CaseIngestionStatus.InProgress) &&
                  (r.IngestionLeaseExpiresAtUtc == null || r.IngestionLeaseExpiresAtUtc <= now))))
            .OrderBy(r => r.SubmittedAtUtc)
            .Take(20)
            .Select(r => r.Id)
            .ToListAsync(cancellationToken);

        int processed = 0;
        var workerId = $"ingestion-worker-{Guid.NewGuid():N}";

        foreach (var requestId in dueRequestIds)
        {
            if (cancellationToken.IsCancellationRequested) break;

            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var ingestionService = scope.ServiceProvider.GetService<IVerificationCaseIngestionService>();
            if (ingestionService is null)
            {
                break;
            }

            var req = await db.VerificationRequests
                .Include(r => r.UserProfile)
                .Include(r => r.Snapshot)
                .FirstOrDefaultAsync(r => r.Id == requestId, cancellationToken);

            if (req is null || req.IngestionStatus == CaseIngestionStatus.Delivered)
            {
                continue;
            }

            now = timeProvider.GetUtcNow();
            if (req.IngestionLeaseExpiresAtUtc is not null && req.IngestionLeaseExpiresAtUtc > now)
            {
                continue;
            }

            if (req.IngestionStatus == CaseIngestionStatus.RetryPending &&
                req.NextIngestionRetryAtUtc is not null &&
                req.NextIngestionRetryAtUtc > now)
            {
                continue;
            }

            // Acquire exclusive optimistic concurrency lease before calling external module (AD-030)
            req.IngestionStatus = CaseIngestionStatus.InProgress;
            req.IngestionLeaseOwner = workerId;
            req.IngestionLeaseExpiresAtUtc = now + LeaseDuration;
            req.LastIngestionAttemptAtUtc = now;
            req.UpdatedAtUtc = now;
            req.ConcurrencyVersion++;

            try
            {
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException)
            {
                db.ChangeTracker.Clear();
                continue;
            }

            processed++;
            await ExecuteSingleIngestionAttemptAsync(db, ingestionService, req, timeProvider, logger, cancellationToken);
        }

        return processed;
    }

    public async Task<CaseIngestionStatus> RetryRequestIngestionAsync(
        Guid verificationRequestId,
        CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var ingestionService = scope.ServiceProvider.GetService<IVerificationCaseIngestionService>()
            ?? throw new InvalidOperationException("IVerificationCaseIngestionService is not registered.");

        var req = await db.VerificationRequests
            .Include(r => r.UserProfile)
            .Include(r => r.Snapshot)
            .FirstOrDefaultAsync(r => r.Id == verificationRequestId, cancellationToken)
            ?? throw new KeyNotFoundException($"VerificationRequest {verificationRequestId} not found.");

        if (req.IngestionStatus == CaseIngestionStatus.Delivered)
        {
            return CaseIngestionStatus.Delivered;
        }

        var now = timeProvider.GetUtcNow();
        req.IngestionStatus = CaseIngestionStatus.InProgress;
        req.IngestionLeaseOwner = $"manual-{Guid.NewGuid():N}";
        req.IngestionLeaseExpiresAtUtc = now + LeaseDuration;
        req.LastIngestionAttemptAtUtc = now;
        req.UpdatedAtUtc = now;
        req.ConcurrencyVersion++;
        await db.SaveChangesAsync(cancellationToken);

        await ExecuteSingleIngestionAttemptAsync(db, ingestionService, req, timeProvider, logger, cancellationToken);
        return req.IngestionStatus;
    }

    private static async Task ExecuteSingleIngestionAttemptAsync(
        UserManagementDbContext db,
        IVerificationCaseIngestionService ingestionService,
        VerificationRequest req,
        TimeProvider timeProvider,
        ILogger logger,
        CancellationToken cancellationToken)
    {
        if (req.UserProfile is null || req.Snapshot is null)
        {
            req.IngestionStatus = CaseIngestionStatus.Failed;
            req.LastIngestionError = "Missing UserProfile or VerificationSnapshot for case ingestion.";
            req.IngestionLeaseOwner = null;
            req.IngestionLeaseExpiresAtUtc = null;
            req.NextIngestionRetryAtUtc = null;
            req.UpdatedAtUtc = timeProvider.GetUtcNow();
            req.ConcurrencyVersion++;
            await db.SaveChangesAsync(CancellationToken.None);
            return;
        }

        var phoneNumber = await db.RegistrationProcesses
            .AsNoTracking()
            .Where(p => p.IdentityUserId == req.UserProfile.UserId)
            .OrderByDescending(p => p.UpdatedAtUtc)
            .Select(p => p.PhoneNumberE164)
            .FirstOrDefaultAsync(cancellationToken) ?? string.Empty;

        var ingestionReq = new VerificationCaseIngestionRequest(
            req.Id,
            req.UserProfile.UserId,
            req.UserProfileId,
            req.SnapshotId,
            req.Snapshot.AccountType,
            req.SubmissionNumber,
            req.UserProfile.FullName,
            phoneNumber,
            req.SubmittedAtUtc,
            req.DraftSubjectType);

        VerificationCaseIngestionResult result;
        try
        {
            result = await ingestionService.IngestCaseAsync(ingestionReq, cancellationToken);
        }
        catch (Exception ex) when (!cancellationToken.IsCancellationRequested || ex is TimeoutException)
        {
            result = new VerificationCaseIngestionResult(false, null, ex.Message);
        }

        var completedNow = timeProvider.GetUtcNow();
        req.IngestionAttemptCount++;
        req.IngestionLeaseOwner = null;
        req.IngestionLeaseExpiresAtUtc = null;
        req.UpdatedAtUtc = completedNow;
        req.ConcurrencyVersion++;

        if (result.Succeeded && result.VerificationCaseId.HasValue)
        {
            req.IngestionStatus = CaseIngestionStatus.Delivered;
            req.IngestionCaseId = result.VerificationCaseId.Value;
            req.IngestionDeliveredAtUtc = completedNow;
            req.LastIngestionError = null;
            req.NextIngestionRetryAtUtc = null;
            logger.LogInformation("Successfully ingested VerificationRequest {RequestId} into Case {CaseId} on attempt {Attempts}",
                req.Id, result.VerificationCaseId.Value, req.IngestionAttemptCount);
        }
        else
        {
            var err = result.ErrorMessage ?? "Unknown ingestion failure.";
            req.LastIngestionError = err.Length <= 1900 ? err : err[..1900];

            if (req.IngestionAttemptCount >= MaxIngestionAttempts)
            {
                req.IngestionStatus = CaseIngestionStatus.Failed;
                req.NextIngestionRetryAtUtc = null;
                logger.LogError("Case ingestion exhausted {Attempts} attempts for VerificationRequest {RequestId}: {Error}",
                    req.IngestionAttemptCount, req.Id, req.LastIngestionError);
            }
            else
            {
                var delayIndex = Math.Clamp(req.IngestionAttemptCount - 1, 0, BackoffSchedule.Length - 1);
                req.IngestionStatus = CaseIngestionStatus.RetryPending;
                req.NextIngestionRetryAtUtc = completedNow + BackoffSchedule[delayIndex];
                logger.LogWarning("Case ingestion failed for VerificationRequest {RequestId} (attempt {Attempt}), scheduled retry at {NextRetry}: {Error}",
                    req.Id, req.IngestionAttemptCount, req.NextIngestionRetryAtUtc, req.LastIngestionError);
            }
        }

        await db.SaveChangesAsync(CancellationToken.None);
    }
}

