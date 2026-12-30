using System.Data;
using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using Dapper;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Staff.Application.Features.SystemSettings;
using Hamoola.Modules.Staff.Domain.Entities;
using Hamoola.Modules.Staff.Domain.Enums;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Caching.Memory;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

/// <summary>
/// Implements Staff system settings persistence, optimistic concurrency, audit logging, secret protection, and cached cross-module reads.
/// </summary>
internal sealed class SystemSettingsStore(
    StaffDbContext dbContext,
    IMemoryCache cache,
    IDataProtectionProvider dataProtectionProvider) : ISystemSettingsRepository, ISystemSettingsReader
{
    private const string ProtectorPurpose = "Hamoola.Staff.SystemSettings.Secrets.v1";
    private const string RedactedAuditValue = "[REDACTED]";
    private static readonly TimeSpan CacheTtl = TimeSpan.FromSeconds(30);
    private readonly IDataProtector _protector = dataProtectionProvider.CreateProtector(ProtectorPurpose);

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
                x.IsSensitive,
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
                MaskValueIfSensitive(x.ValueText, x.IsSensitive),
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
                RowVersionToken.Format(x.RowVersion),
                x.IsSensitive))
            .ToList();
    }

    public async Task<SystemSettingDto?> GetByKeyAsync(string key, CancellationToken cancellationToken)
    {
        var normalized = key.Trim().ToLowerInvariant();
        var row = await dbContext.Set<SystemSetting>()
            .AsNoTracking()
            .Where(x => x.Key == normalized)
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
                x.IsSensitive,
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
                MaskValueIfSensitive(row.ValueText, row.IsSensitive),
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
                RowVersionToken.Format(row.RowVersion),
                row.IsSensitive);
    }

    public Task<SystemSetting?> GetTrackedForUpdateAsync(string key, CancellationToken cancellationToken)
    {
        var normalized = key.Trim().ToLowerInvariant();
        return dbContext.Set<SystemSetting>()
            .FirstOrDefaultAsync(x => x.Key == normalized, cancellationToken);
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
            if (setting.IsSensitive)
            {
                setting.ApplyProtectedValue(_protector.Protect(setting.ValueText));
            }

            await dbContext.SaveChangesAsync(cancellationToken);

            var metadata = BuildAuditMetadata(setting, expectedVersion, oldValue);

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
            foreach (var (setting, _, _) in items)
            {
                if (setting.IsSensitive)
                {
                    setting.ApplyProtectedValue(_protector.Protect(setting.ValueText));
                }
            }

            await dbContext.SaveChangesAsync(cancellationToken);

            var connection = dbContext.Database.GetDbConnection();
            var dbTx = tx.GetDbTransaction();

            foreach (var (setting, expectedVersion, oldValue) in items)
            {
                var metadata = BuildAuditMetadata(setting, expectedVersion, oldValue);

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
                entry.Size = 1;
                var row = await dbContext.Set<SystemSetting>()
                    .AsNoTracking()
                    .Where(x => x.Key == normalizedKey)
                    .Select(x => new { x.ValueText, x.IsSensitive })
                    .FirstOrDefaultAsync(cancellationToken);

                if (row is null)
                {
                    return null;
                }

                return row.IsSensitive
                    ? UnprotectSafely(row.ValueText)
                    : row.ValueText;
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
                entry.Size = 1;
                var items = await dbContext.Set<SystemSetting>()
                    .AsNoTracking()
                    .Where(x => x.Category == normalizedCategory)
                    .Select(x => new { x.Key, x.ValueText, x.IsSensitive })
                    .ToListAsync(cancellationToken);

                return (IReadOnlyDictionary<string, string>)items.ToDictionary(
                    x => x.Key,
                    x => x.IsSensitive ? UnprotectSafely(x.ValueText) : x.ValueText,
                    StringComparer.Ordinal);
            });

        return result ?? new Dictionary<string, string>();
    }

    private static string MaskValueIfSensitive(string valueText, bool isSensitive)
        => isSensitive
            ? (string.IsNullOrWhiteSpace(valueText) ? string.Empty : SystemSetting.MaskedSecretSentinel)
            : valueText;

    private static string BuildAuditMetadata(SystemSetting setting, int expectedVersion, string oldValue)
        => JsonSerializer.Serialize(new
        {
            setting_key = setting.Key,
            category = setting.Category,
            old_value = setting.IsSensitive ? RedactedAuditValue : oldValue,
            new_value = setting.IsSensitive ? RedactedAuditValue : setting.ValueText,
            expected_version = expectedVersion,
            new_version = setting.Version
        });

    private string UnprotectSafely(string storedValue)
    {
        if (string.IsNullOrWhiteSpace(storedValue))
        {
            return string.Empty;
        }

        try
        {
            return _protector.Unprotect(storedValue);
        }
        catch (CryptographicException)
        {
            return storedValue;
        }
    }

    private void InvalidateCache(string key, string category)
    {
        cache.Remove(BuildKeyCacheKey(key.Trim().ToLowerInvariant()));
        cache.Remove(BuildCategoryCacheKey(category.Trim().ToUpperInvariant()));
    }

    private static string BuildKeyCacheKey(string normalizedKey) => $"admin:setting:{normalizedKey}";
    private static string BuildCategoryCacheKey(string normalizedCategory) => $"admin:settings-cat:{normalizedCategory}";
}
