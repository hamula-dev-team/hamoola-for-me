using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Workers;

public sealed class DraftInactivityWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<DraftInactivityWorker> _logger;
    private readonly TimeSpan _checkInterval;
    private readonly TimeSpan _inactivityThreshold;

    public DraftInactivityWorker(
        IServiceScopeFactory scopeFactory,
        TimeProvider timeProvider,
        ILogger<DraftInactivityWorker> logger,
        TimeSpan? checkInterval = null,
        TimeSpan? inactivityThreshold = null)
    {
        _scopeFactory = scopeFactory;
        _timeProvider = timeProvider;
        _logger = logger;
        _checkInterval = checkInterval ?? TimeSpan.FromHours(1);
        _inactivityThreshold = inactivityThreshold ?? TimeSpan.FromDays(90);
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("DraftInactivityWorker started with threshold: {Threshold} days, interval: {Interval}.",
            _inactivityThreshold.TotalDays, _checkInterval);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await FreezeInactiveDraftsAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Unexpected error occurred during draft inactivity check cycle.");
            }

            try
            {
                await Task.Delay(_checkInterval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }

        _logger.LogInformation("DraftInactivityWorker stopped.");
    }

    public async Task<int> FreezeInactiveDraftsAsync(CancellationToken cancellationToken = default)
    {
        using var scope = _scopeFactory.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var now = _timeProvider.GetUtcNow();
        var cutoff = now.Subtract(_inactivityThreshold);

        // SC-06 rules:
        // 1. Only active Drafts that had at least one saved modification (EditVersion > 1 or non-null payload)
        // 2. Initial empty drafts (EditVersion == 1 and no payload) are never frozen
        var inactiveDrafts = await dbContext.UserProfileDrafts
            .Where(d => d.DraftStatus == "Draft"
                        && (d.EditVersion > 1 || d.CommonIdentityPayload != null || d.SpecializedPayload != null)
                        && d.LastActivityAtUtc <= cutoff)
            .ToListAsync(cancellationToken);

        if (inactiveDrafts.Count == 0)
        {
            return 0;
        }

        _logger.LogInformation("Found {Count} inactive drafts eligible for freezing.", inactiveDrafts.Count);

        foreach (var draft in inactiveDrafts)
        {
            draft.DraftStatus = "Frozen";
            draft.FrozenAtUtc = now;
            draft.UpdatedAtUtc = now;
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Successfully froze {Count} inactive drafts.", inactiveDrafts.Count);

        return inactiveDrafts.Count;
    }
}

