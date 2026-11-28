using System.Text.Json;
using System.Text.Json.Nodes;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Administration.Infrastructure;

/// <summary>
/// Persistent PostgreSQL implementation for <see cref="IAdminAuditStore"/>, cross-module
/// <see cref="IAdminAuditWriter"/>, and <see cref="IAdminAuditGovernanceReader"/>.
/// </summary>
public sealed class PostgreSqlAdminAuditStore(
    AdministrationDbContext dbContext,
    DbContextOptions<AdministrationDbContext> dbOptions)
    : IAdminAuditStore, IAdminAuditWriter, IAdminAuditGovernanceReader
{
    private static readonly string[] SensitiveKeywords =
    [
        "password",
        "otp",
        "refreshtoken",
        "accesstoken",
        "securitystamp",
        "secret",
        "bearer ",
        "documentcontent",
        "filebytes"
    ];

    public async Task WriteAsync(AdminAuditWriteRequest request, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var entry = new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = request.PerformedByUserId,
            PerformedByRole = Truncate(string.IsNullOrWhiteSpace(request.PerformedByRole) ? "Administrator" : request.PerformedByRole.Trim(), 100),
            Action = Truncate(request.Action.Trim(), 100),
            TargetType = Truncate(request.TargetType.Trim(), 100),
            TargetId = TruncateNullable(request.TargetId?.Trim(), 100),
            Details = SanitizeText(request.Details, 2000),
            MetadataJson = BuildSanitizedMetadataJson(request.MetadataJson, request.CorrelationId),
            IpAddress = Truncate(string.IsNullOrWhiteSpace(request.IpAddress) ? "internal" : request.IpAddress.Trim(), 50),
            Severity = MapSeverity(request.Severity),
            TimestampUtc = request.TimestampUtc
        };

        if (request.SharedTransaction is not null)
        {
            var connection = request.SharedTransaction.Connection
                ?? throw new InvalidOperationException("SharedTransaction must have an open database connection.");

            await using var isolatedDb = new AdministrationDbContext(dbOptions);
            isolatedDb.Database.SetDbConnection(connection, contextOwnsConnection: false);
            await isolatedDb.Database.UseTransactionAsync(request.SharedTransaction, cancellationToken);

            isolatedDb.AdminAuditLogs.Add(entry);
            await isolatedDb.SaveChangesAsync(cancellationToken);
            return;
        }

        dbContext.AdminAuditLogs.Add(entry);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task AddAsync(AdminAuditLog log, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(log);

        var sanitizedEntry = new AdminAuditLog
        {
            Id = log.Id == Guid.Empty ? Guid.NewGuid() : log.Id,
            PerformedByUserId = log.PerformedByUserId,
            PerformedByRole = Truncate(string.IsNullOrWhiteSpace(log.PerformedByRole) ? "Admin" : log.PerformedByRole.Trim(), 100),
            Action = Truncate(log.Action.Trim(), 100),
            TargetType = Truncate(log.TargetType.Trim(), 100),
            TargetId = TruncateNullable(log.TargetId?.Trim(), 100),
            Details = SanitizeText(log.Details, 2000),
            MetadataJson = BuildSanitizedMetadataJson(log.MetadataJson, correlationId: null),
            IpAddress = Truncate(string.IsNullOrWhiteSpace(log.IpAddress) ? "unknown" : log.IpAddress.Trim(), 50),
            Severity = log.Severity,
            TimestampUtc = log.TimestampUtc
        };

        dbContext.AdminAuditLogs.Add(sanitizedEntry);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public Task<AdminAuditLog?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        dbContext.AdminAuditLogs
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == id, cancellationToken);

    public Task<int> CountAsync(CancellationToken cancellationToken = default) =>
        dbContext.AdminAuditLogs
            .AsNoTracking()
            .CountAsync(cancellationToken);

    public async Task<PagedResult<AdminAuditLog>> QueryAsync(
        AuditLogQueryFilter filter,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.AdminAuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(filter.Action))
        {
            var action = filter.Action.Trim().ToLowerInvariant();
            query = query.Where(l => l.Action.ToLower() == action);
        }

        if (!string.IsNullOrWhiteSpace(filter.TargetType))
        {
            var targetType = filter.TargetType.Trim().ToLowerInvariant();
            query = query.Where(l => l.TargetType.ToLower() == targetType);
        }

        if (!string.IsNullOrWhiteSpace(filter.TargetId))
        {
            var targetId = filter.TargetId.Trim().ToLowerInvariant();
            query = query.Where(l => l.TargetId != null && l.TargetId.ToLower() == targetId);
        }

        if (filter.PerformedByUserId.HasValue)
        {
            var actorId = filter.PerformedByUserId.Value;
            query = query.Where(l => l.PerformedByUserId == actorId);
        }

        if (filter.Severity.HasValue)
        {
            var severity = filter.Severity.Value;
            query = query.Where(l => l.Severity == severity);
        }

        if (filter.FromDateUtc.HasValue)
        {
            var from = filter.FromDateUtc.Value;
            query = query.Where(l => l.TimestampUtc >= from);
        }

        if (filter.ToDateUtc.HasValue)
        {
            var to = filter.ToDateUtc.Value;
            query = query.Where(l => l.TimestampUtc <= to);
        }

        var page = Math.Max(1, filter.Page);
        var pageSize = Math.Clamp(filter.PageSize, 1, 100);
        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling((double)totalCount / pageSize);

        var items = await query
            .OrderByDescending(l => l.TimestampUtc)
            .ThenByDescending(l => l.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<AdminAuditLog>(items, page, pageSize, totalCount, totalPages);
    }

    public async Task<AdminAuditSummaryDto> GetSummaryAsync(CancellationToken cancellationToken = default)
    {
        var query = dbContext.AdminAuditLogs.AsNoTracking();
        var totalCount = await query.CountAsync(cancellationToken);

        var severityGroups = await query
            .GroupBy(l => l.Severity)
            .Select(g => new { Severity = g.Key, Count = g.Count() })
            .ToListAsync(cancellationToken);

        var actionGroups = await query
            .GroupBy(l => l.Action)
            .Select(g => new { Action = g.Key, Count = g.Count() })
            .ToListAsync(cancellationToken);

        return new AdminAuditSummaryDto(
            totalCount,
            severityGroups.ToDictionary(x => x.Severity.ToString(), x => x.Count),
            actionGroups.ToDictionary(x => x.Action, x => x.Count));
    }

    public async Task<AccountSuspensionDetails?> GetLatestSuspensionAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return null;
        }

        var targetId = userId.ToString("D");
        var entry = await dbContext.AdminAuditLogs
            .AsNoTracking()
            .Where(l =>
                l.TargetId == targetId &&
                l.Action == "UserAccountSuspended" &&
                (l.TargetType == "ApplicationUser" || l.TargetType == "UserAccount"))
            .OrderByDescending(l => l.TimestampUtc)
            .ThenByDescending(l => l.Id)
            .FirstOrDefaultAsync(cancellationToken);

        if (entry is null)
        {
            return null;
        }

        string? reason = null;
        string? correlationId = null;

        if (!string.IsNullOrWhiteSpace(entry.MetadataJson))
        {
            try
            {
                using var doc = JsonDocument.Parse(entry.MetadataJson);
                if (doc.RootElement.ValueKind == JsonValueKind.Object)
                {
                    if (doc.RootElement.TryGetProperty("reason", out var reasonEl) &&
                        reasonEl.ValueKind == JsonValueKind.String)
                    {
                        reason = reasonEl.GetString();
                    }

                    if (doc.RootElement.TryGetProperty("correlationId", out var corrEl) &&
                        corrEl.ValueKind == JsonValueKind.String)
                    {
                        correlationId = corrEl.GetString();
                    }
                }
            }
            catch (JsonException)
            {
                // Ignore malformed historical JSON
            }
        }

        reason ??= ExtractReasonFromDetails(entry.Details) ?? "Administrative suspension";
        return new AccountSuspensionDetails(userId, reason, entry.TimestampUtc, correlationId);
    }

    private static string? ExtractReasonFromDetails(string? details)
    {
        if (string.IsNullOrWhiteSpace(details))
        {
            return null;
        }

        const string marker = "Reason:";
        var idx = details.IndexOf(marker, StringComparison.OrdinalIgnoreCase);
        if (idx >= 0)
        {
            var extracted = details[(idx + marker.Length)..].Trim();
            return string.IsNullOrWhiteSpace(extracted) ? details.Trim() : extracted;
        }

        return details.Trim();
    }

    private static AdminAuditSeverity MapSeverity(AdminAuditWriteSeverity severity) => severity switch
    {
        AdminAuditWriteSeverity.Info => AdminAuditSeverity.Info,
        AdminAuditWriteSeverity.Warning => AdminAuditSeverity.Warning,
        AdminAuditWriteSeverity.Security => AdminAuditSeverity.Security,
        AdminAuditWriteSeverity.Critical => AdminAuditSeverity.Critical,
        _ => AdminAuditSeverity.Info
    };

    private static string? SanitizeText(string? input, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return input;
        }

        var trimmed = input.Trim();
        foreach (var keyword in SensitiveKeywords)
        {
            if (trimmed.Contains(keyword, StringComparison.OrdinalIgnoreCase))
            {
                return Truncate("[REDACTED_SENSITIVE_AUDIT_TEXT]", maxLength);
            }
        }

        return Truncate(trimmed, maxLength);
    }

    private static string? BuildSanitizedMetadataJson(string? metadataJson, string? correlationId)
    {
        var hasCorrelation = !string.IsNullOrWhiteSpace(correlationId);
        if (string.IsNullOrWhiteSpace(metadataJson) && !hasCorrelation)
        {
            return null;
        }

        JsonObject obj;
        if (!string.IsNullOrWhiteSpace(metadataJson))
        {
            try
            {
                var parsed = JsonNode.Parse(metadataJson);
                if (parsed is JsonObject parsedObj)
                {
                    obj = parsedObj;
                    ScrubJsonObject(obj);
                }
                else
                {
                    obj = new JsonObject { ["rawMetadata"] = "[NON_OBJECT_METADATA]" };
                }
            }
            catch (JsonException)
            {
                obj = new JsonObject { ["rawMetadata"] = SanitizeText(metadataJson, 500) };
            }
        }
        else
        {
            obj = new JsonObject();
        }

        if (hasCorrelation && !obj.ContainsKey("correlationId"))
        {
            obj["correlationId"] = correlationId!.Trim();
        }

        return obj.ToJsonString();
    }

    private static void ScrubJsonObject(JsonObject obj)
    {
        var keys = obj.Select(kvp => kvp.Key).ToList();
        foreach (var key in keys)
        {
            if (SensitiveKeywords.Any(s => key.Contains(s.Trim(), StringComparison.OrdinalIgnoreCase)) ||
                string.Equals(key, "token", StringComparison.OrdinalIgnoreCase))
            {
                obj[key] = "[REDACTED]";
                continue;
            }

            if (obj[key] is JsonObject nested)
            {
                ScrubJsonObject(nested);
            }
            else if (obj[key] is JsonValue val && val.TryGetValue<string>(out var strVal))
            {
                obj[key] = SanitizeText(strVal, 1000);
            }
        }
    }

    private static string Truncate(string value, int maxLength) =>
        value.Length <= maxLength ? value : value[..maxLength];

    private static string? TruncateNullable(string? value, int maxLength) =>
        value is null ? null : (value.Length <= maxLength ? value : value[..maxLength]);
}

