using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Hamoola.UserManagement.Infrastructure.Workers;

public sealed class DocumentCleanupWorker : BackgroundService
{
    private readonly IPhysicalStorageEngine _storageEngine;
    private readonly PhysicalStorageOptions _options;
    private readonly ILogger<DocumentCleanupWorker> _logger;
    private readonly IServiceScopeFactory? _scopeFactory;

    public DocumentCleanupWorker(
        IPhysicalStorageEngine storageEngine,
        IOptions<PhysicalStorageOptions> options,
        ILogger<DocumentCleanupWorker> logger,
        IServiceScopeFactory? scopeFactory = null)
    {
        _storageEngine = storageEngine;
        _options = options.Value;
        _logger = logger;
        _scopeFactory = scopeFactory;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("DocumentCleanupWorker started. Retention: {Hours} hours, Interval: {Interval} minutes.",
            _options.TempFileRetentionHours, _options.CleanupIntervalMinutes);

        var interval = TimeSpan.FromMinutes(Math.Max(1, _options.CleanupIntervalMinutes));

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await PerformCleanupAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Unexpected error occurred during document cleanup cycle.");
            }

            try
            {
                await Task.Delay(interval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }

        _logger.LogInformation("DocumentCleanupWorker stopped.");
    }

    public async Task<int> PerformCleanupAsync(CancellationToken cancellationToken = default)
    {
        var retention = TimeSpan.FromHours(Math.Max(1, _options.TempFileRetentionHours));
        var expiredFiles = await _storageEngine.ListExpiredTempFilesAsync(retention, cancellationToken);

        HashSet<string> activeRecoveryTempPaths = [];
        if (_scopeFactory is not null && expiredFiles.Count > 0)
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetService<UserManagementDbContext>();
            if (db is not null)
            {
                var activePaths = await db.DocumentUploadOperations
                    .AsNoTracking()
                    .Where(o =>
                        o.Status != DocumentUploadStatus.Completed &&
                        o.Status != DocumentUploadStatus.Compensated &&
                        o.TempRelativePath != null)
                    .Select(o => o.TempRelativePath!)
                    .ToListAsync(cancellationToken);

                activeRecoveryTempPaths = activePaths
                    .Select(NormalizePath)
                    .ToHashSet(StringComparer.OrdinalIgnoreCase);
            }
        }

        int cleanedCount = 0;

        if (expiredFiles.Count == 0)
        {
            _logger.LogDebug("No expired temporary documents to clean.");
        }
        else
        {
            _logger.LogInformation("Found {Count} expired temporary files to clean.", expiredFiles.Count);

            foreach (var file in expiredFiles)
            {
                if (cancellationToken.IsCancellationRequested)
                {
                    break;
                }

                // Safety check: ensure file is strictly within temp directory
                if (!file.RelativePath.StartsWith(_options.TempDirectoryName, StringComparison.OrdinalIgnoreCase))
                {
                    _logger.LogWarning("Skipping file {Path} as it is outside temp directory.", file.RelativePath);
                    continue;
                }

                // Do not delete temp files that are still awaiting DocumentUploadRecoveryWorker promotion
                if (activeRecoveryTempPaths.Contains(NormalizePath(file.RelativePath)))
                {
                    _logger.LogInformation("Preserving temp file {Path} because an active upload recovery operation references it.", file.RelativePath);
                    continue;
                }

                try
                {
                    var deleted = await _storageEngine.DeleteFileAsync(file.RelativePath, cancellationToken);
                    if (deleted)
                    {
                        cleanedCount++;
                        _logger.LogInformation("Cleaned expired temp file {Path} (Age: {Age})",
                            file.RelativePath, DateTimeOffset.UtcNow - file.LastModifiedAtUtc);
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Failed to delete expired temp file {Path}", file.RelativePath);
                }
            }
        }

        cleanedCount += await CleanProvenOrphanPermanentFilesAsync(
            TimeSpan.FromHours(Math.Max(24, _options.TempFileRetentionHours)),
            cancellationToken);

        _logger.LogInformation("DocumentCleanupWorker completed cycle. Successfully cleaned {Count} files.", cleanedCount);
        return cleanedCount;
    }

    /// <summary>
    /// Deletes proven orphan physical files outside temp storage ONLY when:
    /// 1) older than <paramref name="minAge"/>,
    /// 2) NOT referenced by any ProfileDocuments row (Uploaded, PendingPromotion, Superseded, Rejected),
    /// 3) NOT referenced by any VerificationSnapshotDocuments row (historical snapshot protection),
    /// 4) NOT referenced by any non-Compensated DocumentUploadOperations row.
    /// </summary>
    public async Task<int> CleanProvenOrphanPermanentFilesAsync(
        TimeSpan? minAge = null,
        CancellationToken cancellationToken = default)
    {
        if (_scopeFactory is null)
        {
            return 0;
        }

        var ageThreshold = minAge ?? TimeSpan.FromHours(24);
        var candidateFiles = await _storageEngine.ListPermanentFilesAsync(ageThreshold, cancellationToken);
        if (candidateFiles.Count == 0)
        {
            return 0;
        }

        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetService<UserManagementDbContext>();
        if (db is null)
        {
            return 0;
        }

        var profilePaths = await db.ProfileDocuments
            .AsNoTracking()
            .Select(d => d.StoragePath)
            .ToListAsync(cancellationToken);

        var snapshotPaths = await db.VerificationSnapshotDocuments
            .AsNoTracking()
            .Select(s => s.StoragePath)
            .ToListAsync(cancellationToken);

        var opPaths = await db.DocumentUploadOperations
            .AsNoTracking()
            .Where(o => o.Status != DocumentUploadStatus.Compensated && o.PermanentRelativePath != null)
            .Select(o => o.PermanentRelativePath!)
            .ToListAsync(cancellationToken);

        var protectedPaths = profilePaths
            .Concat(snapshotPaths)
            .Concat(opPaths)
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .Select(NormalizePath)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        int removedOrphans = 0;
        foreach (var file in candidateFiles)
        {
            if (cancellationToken.IsCancellationRequested)
            {
                break;
            }

            if (file.RelativePath.StartsWith(_options.TempDirectoryName, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var normalized = NormalizePath(file.RelativePath);
            if (protectedPaths.Contains(normalized))
            {
                continue;
            }

            try
            {
                if (await _storageEngine.DeleteFileAsync(file.RelativePath, cancellationToken))
                {
                    removedOrphans++;
                    _logger.LogWarning("Audited orphan cleanup deleted unreferenced permanent file {Path} (LastModified: {LastModified})",
                        file.RelativePath, file.LastModifiedAtUtc);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to delete proven orphan permanent file {Path}", file.RelativePath);
            }
        }

        return removedOrphans;
    }

    private static string NormalizePath(string path) => path.Replace('\\', '/').TrimStart('/');
}

