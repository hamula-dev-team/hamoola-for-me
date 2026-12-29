using System.Data;
using System.Globalization;
using System.Text.Json;
using Dapper;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Staff.Application.Features.SystemSettings;
using Hamoola.Modules.Staff.Domain.Entities;
using Hamoola.Modules.Staff.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Caching.Memory;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

/// <summary>
/// Implements Staff system settings persistence, optimistic concurrency, audit logging, and cached cross-module reads.
/// </summary>
internal sealed class SystemSettingsStore(
    StaffDbContext dbContext,
    IMemoryCache cache) : ISystemSettingsRepository, ISystemSettingsReader
{
    private static readonly TimeSpan CacheTtl = TimeSpan.FromSeconds(30);

    public async Task<IReadOnlyList<SystemSettingDto>> GetAllAsync(
        string? category,
        bool includeSensitive,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<SystemSetting>().AsNoTracking();

        if (!includeSensitive)
        {
            query = query.Where(x => !x.IsSensitive);
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            var normalizedCategory = category.Trim().ToUpperInvariant();
            query = query.Where(x => x.Category == normalizedCategory);
        }

        var rows = await query
            .OrderBy(x => x.Category)
            .ThenBy(x => x.Key)
            .Select(x => new
            {
                x.Key,
                x.Category,
                x.ValueType,
                x.ValueText,
                x.DefaultValueText,
                x.MinNumericValue,
                x.MaxNumericValue,
                x.NameAr,
                x.NameEn,
                x.DescriptionAr,
                x.DescriptionEn,
                x.UnitAr,
                x.UnitEn,
                x.IsEditable,
                x.Version,
                x.UpdatedAt,
                x.RowVersion
            })
            .ToListAsync(cancellationToken);

        return rows
            .Select(x => new SystemSettingDto(
                x.Key,
                x.Category,
                SettingValueTypeCodec.ToDatabaseValue(x.ValueType),
                x.ValueText,
                x.DefaultValueText,
                x.MinNumericValue,
                x.MaxNumericValue,
                x.NameAr,
                x.NameEn,
                x.DescriptionAr,
                x.DescriptionEn,
                x.UnitAr,
                x.UnitEn,
                x.IsEditable,
                x.Version,
                x.UpdatedAt,
                RowVersionToken.Format(x.RowVersion)))
            .ToList();
    }

    public async Task<SystemSettingDto?> GetByKeyAsync(string key, CancellationToken cancellationToken)
    {
        var normalized = key.Trim().ToLowerInvariant();
        var row = await dbContext.Set<SystemSetting>()
            .AsNoTracking()
            .Where(x => x.Key == normalized && !x.IsSensitive)
            .Select(x => new
            {
                x.Key,
                x.Category,
                x.ValueType,
                x.ValueText,
                x.DefaultValueText,
                x.MinNumericValue,
                x.MaxNumericValue,
                x.NameAr,
                x.NameEn,
                x.DescriptionAr,
                x.DescriptionEn,
                x.UnitAr,
                x.UnitEn,
                x.IsEditable,
                x.Version,
                x.UpdatedAt,
                x.RowVersion
            })
            .FirstOrDefaultAsync(cancellationToken);

        return row is null
            ? null
            : new SystemSettingDto(
                row.Key,
                row.Category,
                SettingValueTypeCodec.ToDatabaseValue(row.ValueType),
                row.ValueText,
                row.DefaultValueText,
                row.MinNumericValue,
                row.MaxNumericValue,
                row.NameAr,
                row.NameEn,
                row.DescriptionAr,
                row.DescriptionEn,
                row.UnitAr,
                row.UnitEn,
                row.IsEditable,
                row.Version,
                row.UpdatedAt,
                RowVersionToken.Format(row.RowVersion));
    }

    public Task<SystemSetting?> GetTrackedForUpdateAsync(string key, CancellationToken cancellationToken)
    {
        var normalized = key.Trim().ToLowerInvariant();
        return dbContext.Set<SystemSetting>()
            .FirstOrDefaultAsync(x => x.Key == normalized && !x.IsSensitive, cancellationToken);
    }

    public async Task<bool> StaffHasActivePermissionAsync(
        Guid staffId,
        string permissionCode,
        CancellationToken cancellationToken)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var tx = dbContext.Database.CurrentTransaction?.GetDbTransaction();
            return await connection.ExecuteScalarAsync<bool>(
                new CommandDefinition(
                    "SELECT staff.staff_has_permission(@StaffId, @PermissionCode);",
                    new { StaffId = staffId, PermissionCode = permissionCode },
                    transaction: tx,
                    cancellationToken: cancellationToken));
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    public async Task<bool> SaveUpdatedSettingAsync(
        SystemSetting setting,
        int expectedVersion,
        string oldValue,
        Guid actorStaffId,
        string? reason,
        CancellationToken cancellationToken)
    {
        await using var ownedTransaction = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;
        var tx = ownedTransaction ?? dbContext.Database.CurrentTransaction!;

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);

            var metadata = JsonSerializer.Serialize(new
            {
                setting_key = setting.Key,
                category = setting.Category,
                old_value = oldValue,
                new_value = setting.ValueText,
                expected_version = expectedVersion,
                new_version = setting.Version
            });

            var connection = dbContext.Database.GetDbConnection();
            await StaffAuditLogSql.InsertAsync(
                connection,
                tx.GetDbTransaction(),
                new StaffSqlAuditEntry(
                    actorStaffId,
                    "settings.manage",
                    "SYSTEM_SETTING_UPDATED",
                    "settings",
                    "entries",
                    null,
                    reason,
                    metadata),
                cancellationToken);

            if (ownedTransaction is not null)
            {
                await ownedTransaction.CommitAsync(cancellationToken);
            }

            InvalidateCache(setting.Key, setting.Category);
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            if (ownedTransaction is not null)
            {
                await ownedTransaction.RollbackAsync(cancellationToken);
            }
            return false;
        }
        catch
        {
            if (ownedTransaction is not null)
            {
                await ownedTransaction.RollbackAsync(cancellationToken);
            }
            throw;
        }
    }

    public async Task<bool> SaveBatchUpdatedSettingsAsync(
        IReadOnlyList<(SystemSetting Setting, int ExpectedVersion, string OldValue)> items,
        Guid actorStaffId,
        string? reason,
        CancellationToken cancellationToken)
    {
        if (items.Count == 0)
        {
            return true;
        }

        await using var ownedTransaction = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;
        var tx = ownedTransaction ?? dbContext.Database.CurrentTransaction!;

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);

            var connection = dbContext.Database.GetDbConnection();
            var dbTx = tx.GetDbTransaction();

            foreach (var (setting, expectedVersion, oldValue) in items)
            {
                var metadata = JsonSerializer.Serialize(new
                {
                    setting_key = setting.Key,
                    category = setting.Category,
                    old_value = oldValue,
                    new_value = setting.ValueText,
                    expected_version = expectedVersion,
                    new_version = setting.Version
                });

                await StaffAuditLogSql.InsertAsync(
                    connection,
                    dbTx,
                    new StaffSqlAuditEntry(
                        actorStaffId,
                        "settings.manage",
                        "SYSTEM_SETTING_UPDATED",
                        "settings",
                        "entries",
                        null,
                        reason,
                        metadata),
                    cancellationToken);
            }

            if (ownedTransaction is not null)
            {
                await ownedTransaction.CommitAsync(cancellationToken);
            }

            foreach (var (setting, _, _) in items)
            {
                InvalidateCache(setting.Key, setting.Category);
            }

            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            if (ownedTransaction is not null)
            {
                await ownedTransaction.RollbackAsync(cancellationToken);
            }
            return false;
        }
        catch
        {
            if (ownedTransaction is not null)
            {
                await ownedTransaction.RollbackAsync(cancellationToken);
            }
            throw;
        }
    }

    public async Task<string?> GetRawValueAsync(string key, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(key))
        {
            return null;
        }

        var normalizedKey = key.Trim().ToLowerInvariant();
        return await cache.GetOrCreateAsync(
            BuildKeyCacheKey(normalizedKey),
            async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow = CacheTtl;
                return await dbContext.Set<SystemSetting>()
                    .AsNoTracking()
                    .Where(x => x.Key == normalizedKey && !x.IsSensitive)
                    .Select(x => x.ValueText)
                    .FirstOrDefaultAsync(cancellationToken);
            });
    }

    public async Task<int> GetInt32Async(string key, int fallback, CancellationToken cancellationToken)
    {
        var raw = await GetRawValueAsync(key, cancellationToken);
        return int.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsed)
            ? parsed
            : fallback;
    }

    public async Task<IReadOnlyDictionary<string, string>> GetCategoryValuesAsync(
        string category,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(category))
        {
            return new Dictionary<string, string>();
        }

        var normalizedCategory = category.Trim().ToUpperInvariant();
        var result = await cache.GetOrCreateAsync(
            BuildCategoryCacheKey(normalizedCategory),
            async entry =>
            {
                entry.AbsoluteExpirationRelativeToNow = CacheTtl;
                var items = await dbContext.Set<SystemSetting>()
                    .AsNoTracking()
                    .Where(x => x.Category == normalizedCategory && !x.IsSensitive)
                    .Select(x => new { x.Key, x.ValueText })
                    .ToListAsync(cancellationToken);

                return (IReadOnlyDictionary<string, string>)items.ToDictionary(x => x.Key, x => x.ValueText, StringComparer.Ordinal);
            });

        return result ?? new Dictionary<string, string>();
    }

    private void InvalidateCache(string key, string category)
    {
        cache.Remove(BuildKeyCacheKey(key.Trim().ToLowerInvariant()));
        cache.Remove(BuildCategoryCacheKey(category.Trim().ToUpperInvariant()));
    }

    private static string BuildKeyCacheKey(string normalizedKey) => $"admin:setting:{normalizedKey}";
    private static string BuildCategoryCacheKey(string normalizedCategory) => $"admin:settings-cat:{normalizedCategory}";
}
