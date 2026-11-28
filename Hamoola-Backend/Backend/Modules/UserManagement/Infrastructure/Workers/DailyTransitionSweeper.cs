using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;
using NpgsqlTypes;

namespace Hamoola.UserManagement.Infrastructure.Workers;

/// <summary>
/// Daily transition sweeper running at 00:00:05 Yemen time (Asia/Aden - UTC+3).
/// Evaluates SSOT temporal validity for current Approved non-legacy licenses,
/// activates ready versions, clears expired pointers to NULL, and executes
/// conditional atomic SQL updates guarded by authorization_status and xmin.
/// </summary>
public sealed class DailyTransitionSweeper : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<DailyTransitionSweeper> _logger;
    private readonly TimeSpan? _overrideInterval;

    public DailyTransitionSweeper(
        IServiceScopeFactory scopeFactory,
        ILogger<DailyTransitionSweeper> logger,
        TimeSpan? checkInterval = null)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
        _overrideInterval = checkInterval;
    }

    public static TimeSpan ComputeDelayUntilNextYemenMidnight(DateTimeOffset utcNow)
    {
        var yemenNow = TimeZoneInfo.ConvertTime(utcNow, YemenCalendarTimeProvider.YemenTimeZone);
        var targetToday = new DateTimeOffset(
            yemenNow.Year, yemenNow.Month, yemenNow.Day,
            0, 0, 5,
            yemenNow.Offset);

        var nextRunYemen = yemenNow < targetToday
            ? targetToday
            : targetToday.AddDays(1);

        var delay = nextRunYemen - yemenNow;
        return delay > TimeSpan.Zero ? delay : TimeSpan.FromSeconds(5);
    }

    private static readonly TimeSpan FailureRetryDelay = TimeSpan.FromMinutes(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation(
            "DailyTransitionSweeper started (Mode={Mode}).",
            _overrideInterval.HasValue ? $"CustomInterval({_overrideInterval.Value})" : "YemenMidnight(00:00:05 Asia/Aden)");

        while (!stoppingToken.IsCancellationRequested)
        {
            bool sweepSucceeded;
            try
            {
                await SweepDailyTransitionsAsync(null, stoppingToken);
                sweepSucceeded = true;
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                sweepSucceeded = false;
                _logger.LogError(
                    ex,
                    "Unexpected error occurred during daily transition sweeper run. Retrying in {RetryDelay}.",
                    FailureRetryDelay);
            }

            try
            {
                var delay = sweepSucceeded
                    ? (_overrideInterval ?? ComputeDelayUntilNextYemenMidnight(DateTimeOffset.UtcNow))
                    : FailureRetryDelay;
                await Task.Delay(delay, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }

        _logger.LogInformation("DailyTransitionSweeper stopped.");
    }

    public async Task<int> SweepDailyTransitionsAsync(DateOnly? overrideToday = null, CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var today = overrideToday ?? YemenCalendarTimeProvider.TodayInYemen;
        var now = DateTimeOffset.UtcNow;
        var isRelational = dbContext.Database.IsRelational();
        int transitionsCount = 0;
        var affectedProfileIds = new HashSet<Guid>();

        // Target exclusively current licenses with AuthorizationStatus == Approved (symbolic constant, no magic numbers)
        var approvedLicenses = await dbContext.TransportCompanyLicenses
            .AsNoTracking()
            .Include(l => l.Versions)
            .Where(l => l.IsCurrent && l.AuthorizationStatus == TransportCompanyAuthorizationStatus.Approved)
            .ToListAsync(cancellationToken);

        foreach (var snapshot in approvedLicenses)
        {
            var newVersionId = SelectEffectiveNonLegacyVersionId(snapshot.Versions, today);
            if (snapshot.ActiveEffectiveVersionId != newVersionId)
            {
                if (isRelational)
                {
                    var updated = await ApplyConditionalLicenseUpdateAsync(
                        dbContext,
                        snapshot.Id,
                        snapshot.ActiveEffectiveVersionId,
                        newVersionId,
                        snapshot.xmin,
                        now,
                        today,
                        cancellationToken);

                    if (updated)
                    {
                        transitionsCount++;
                        affectedProfileIds.Add(snapshot.TransportCompanyProfileId);
                    }
                }
                else
                {
                    var tracked = await dbContext.TransportCompanyLicenses
                        .FirstOrDefaultAsync(
                            l => l.Id == snapshot.Id &&
                                 l.IsCurrent &&
                                 l.AuthorizationStatus == TransportCompanyAuthorizationStatus.Approved,
                            cancellationToken);

                    if (tracked is not null && tracked.ActiveEffectiveVersionId == snapshot.ActiveEffectiveVersionId)
                    {
                        tracked.ActiveEffectiveVersionId = newVersionId;
                        tracked.UpdatedAtUtc = now;
                        await dbContext.SaveChangesAsync(cancellationToken);
                        transitionsCount++;
                        affectedProfileIds.Add(snapshot.TransportCompanyProfileId);
                    }
                }
            }
            else
            {
                affectedProfileIds.Add(snapshot.TransportCompanyProfileId);
            }
        }

        // Recalculate AccountVerificationStatus for touched approved-license company profiles
        foreach (var profileId in affectedProfileIds)
        {
            await SyncCompanyAccountVerificationStatusAsync(dbContext, profileId, today, now, cancellationToken);
        }

        _logger.LogInformation("DailyTransitionSweeper completed for date {Today}. Activated/updated {Count} license transitions.", today, transitionsCount);
        return transitionsCount;
    }

    private static Guid? SelectEffectiveNonLegacyVersionId(
        IEnumerable<TransportCompanyLicenseVersion> versions,
        DateOnly today)
    {
        return versions
            .Where(v => v.IsCurrent &&
                        !v.IsLegacyRecord &&
                        v.EffectiveFrom <= today &&
                        (v.IsIndefinite || (v.EffectiveTo.HasValue && v.EffectiveTo.Value >= today)))
            .OrderByDescending(v => v.EffectiveFrom)
            .ThenByDescending(v => v.VersionNumber)
            .Select(v => (Guid?)v.Id)
            .FirstOrDefault();
    }

    internal async Task<bool> ApplyConditionalLicenseUpdateAsync(
        UserManagementDbContext dbContext,
        Guid licenseId,
        Guid? expectedOldVersionId,
        Guid? calculatedNewVersionId,
        uint expectedXmin,
        DateTimeOffset nowUtc,
        DateOnly today,
        CancellationToken cancellationToken)
    {
        var affected = await ExecuteConditionalSqlUpdateAsync(
            dbContext, licenseId, expectedOldVersionId, calculatedNewVersionId, expectedXmin, nowUtc, cancellationToken);

        if (affected == 1)
        {
            return true;
        }

        // Conflict detected (0 rows affected): immediately re-read latest committed row from PostgreSQL
        var fresh = await dbContext.TransportCompanyLicenses
            .AsNoTracking()
            .Include(l => l.Versions)
            .FirstOrDefaultAsync(l => l.Id == licenseId, cancellationToken);

        if (fresh is null ||
            !fresh.IsCurrent ||
            fresh.AuthorizationStatus != TransportCompanyAuthorizationStatus.Approved)
        {
            _logger.LogWarning(
                "Sweeper aborted update for License {LicenseId} after concurrency conflict: latest state is IsCurrent={IsCurrent}, Status={Status}. Respecting administrative override.",
                licenseId, fresh?.IsCurrent, fresh?.AuthorizationStatus);
            return false;
        }

        // Still Approved & Current (e.g., concurrent renewal promoted): re-evaluate SSOT from fresh versions
        var recalculatedVersionId = SelectEffectiveNonLegacyVersionId(fresh.Versions, today);
        if (fresh.ActiveEffectiveVersionId == recalculatedVersionId)
        {
            return false;
        }

        var retryAffected = await ExecuteConditionalSqlUpdateAsync(
            dbContext, fresh.Id, fresh.ActiveEffectiveVersionId, recalculatedVersionId, fresh.xmin, nowUtc, cancellationToken);

        if (retryAffected == 0)
        {
            _logger.LogWarning(
                "Sweeper bounded retry aborted for License {LicenseId} due to repeated concurrent modification.",
                licenseId);
            return false;
        }

        return true;
    }

    private static Task<int> ExecuteConditionalSqlUpdateAsync(
        UserManagementDbContext dbContext,
        Guid licenseId,
        Guid? expectedOldVersionId,
        Guid? newVersionId,
        uint expectedXmin,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        const string sql = @"
            UPDATE user_management.transport_company_licenses
            SET active_effective_version_id = @newVersionId,
                updated_at_utc = @currentUtc
            WHERE id = @id
              AND is_current = true
              AND authorization_status = @approvedStatus
              AND active_effective_version_id IS NOT DISTINCT FROM @expectedOldVersionId
              AND xmin = @expectedXmin;";

        var parameters = new object[]
        {
            new NpgsqlParameter("@newVersionId", NpgsqlDbType.Uuid) { Value = (object?)newVersionId ?? DBNull.Value },
            new NpgsqlParameter("@currentUtc", NpgsqlDbType.TimestampTz) { Value = nowUtc },
            new NpgsqlParameter("@id", NpgsqlDbType.Uuid) { Value = licenseId },
            new NpgsqlParameter("@approvedStatus", NpgsqlDbType.Integer) { Value = (int)TransportCompanyAuthorizationStatus.Approved },
            new NpgsqlParameter("@expectedOldVersionId", NpgsqlDbType.Uuid) { Value = (object?)expectedOldVersionId ?? DBNull.Value },
            new NpgsqlParameter("@expectedXmin", NpgsqlDbType.Xid) { Value = expectedXmin }
        };

        return dbContext.Database.ExecuteSqlRawAsync(sql, parameters, cancellationToken);
    }

    private async Task SyncCompanyAccountVerificationStatusAsync(
        UserManagementDbContext dbContext,
        Guid profileId,
        DateOnly today,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        try
        {
            var companyProfile = await dbContext.TransportCompanyProfiles
                .Include(p => p.UserProfile)
                .FirstOrDefaultAsync(p => p.UserProfileId == profileId, cancellationToken);

            if (companyProfile is null)
            {
                return;
            }

            var allCompanyLicenses = await dbContext.TransportCompanyLicenses
                .AsNoTracking()
                .Include(l => l.ActiveEffectiveVersion)
                .Where(l => l.TransportCompanyProfileId == profileId && l.IsCurrent)
                .ToListAsync(cancellationToken);

            var newStatus = AccountVerificationStatusCalculator.Calculate(
                companyProfile.UserProfile?.IsIdentityApproved ?? false,
                null,
                companyProfile.IsFoundationApproved,
                allCompanyLicenses,
                today);

            if (companyProfile.AccountVerificationStatus != newStatus)
            {
                companyProfile.AccountVerificationStatus = newStatus;
                companyProfile.UpdatedAtUtc = nowUtc;
                await dbContext.SaveChangesAsync(cancellationToken);
            }
        }
        catch (DbUpdateConcurrencyException ex)
        {
            _logger.LogWarning(ex,
                "Concurrency conflict updating AccountVerificationStatus for profile {ProfileId} during daily sweep; reloading latest state.",
                profileId);
            foreach (var entry in dbContext.ChangeTracker.Entries().Where(e => e.State == EntityState.Modified))
            {
                entry.CurrentValues.SetValues(entry.OriginalValues);
                entry.State = EntityState.Unchanged;
            }
        }
    }
}
