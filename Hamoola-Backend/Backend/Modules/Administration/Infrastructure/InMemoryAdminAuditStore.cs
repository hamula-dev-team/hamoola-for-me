using System.Collections.Concurrent;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;

namespace Hamoola.Administration.Infrastructure;

public sealed class InMemoryAdminAuditStore : IAdminAuditStore
{
    private readonly ConcurrentDictionary<Guid, AdminAuditLog> _logs = new();

    public Task AddAsync(AdminAuditLog log, CancellationToken cancellationToken = default)
    {
        _logs[log.Id] = log;
        return Task.CompletedTask;
    }

    public Task<AdminAuditLog?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        _logs.TryGetValue(id, out var log);
        return Task.FromResult(log);
    }

    public Task<int> CountAsync(CancellationToken cancellationToken = default)
    {
        return Task.FromResult(_logs.Count);
    }

    public Task<PagedResult<AdminAuditLog>> QueryAsync(AuditLogQueryFilter filter, CancellationToken cancellationToken = default)
    {
        var query = _logs.Values.AsEnumerable();

        if (!string.IsNullOrWhiteSpace(filter.Action))
        {
            query = query.Where(l => string.Equals(l.Action, filter.Action, StringComparison.OrdinalIgnoreCase));
        }

        if (!string.IsNullOrWhiteSpace(filter.TargetType))
        {
            query = query.Where(l => string.Equals(l.TargetType, filter.TargetType, StringComparison.OrdinalIgnoreCase));
        }

        if (!string.IsNullOrWhiteSpace(filter.TargetId))
        {
            query = query.Where(l => string.Equals(l.TargetId, filter.TargetId, StringComparison.OrdinalIgnoreCase));
        }

        if (filter.PerformedByUserId.HasValue)
        {
            query = query.Where(l => l.PerformedByUserId == filter.PerformedByUserId.Value);
        }

        if (filter.Severity.HasValue)
        {
            query = query.Where(l => l.Severity == filter.Severity.Value);
        }

        if (filter.FromDateUtc.HasValue)
        {
            query = query.Where(l => l.TimestampUtc >= filter.FromDateUtc.Value);
        }

        if (filter.ToDateUtc.HasValue)
        {
            query = query.Where(l => l.TimestampUtc <= filter.ToDateUtc.Value);
        }

        var ordered = query.OrderByDescending(l => l.TimestampUtc).ToList();
        var totalCount = ordered.Count;
        var page = Math.Max(1, filter.Page);
        var pageSize = Math.Clamp(filter.PageSize, 1, 100);
        var totalPages = (int)Math.Ceiling((double)totalCount / pageSize);

        var pagedItems = ordered
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToList();

        return Task.FromResult(new PagedResult<AdminAuditLog>(
            pagedItems,
            page,
            pageSize,
            totalCount,
            totalPages));
    }

    public Task<AdminAuditSummaryDto> GetSummaryAsync(CancellationToken cancellationToken = default)
    {
        var logs = _logs.Values.ToList();
        var totalCount = logs.Count;
        var bySeverity = logs
            .GroupBy(l => l.Severity.ToString())
            .ToDictionary(g => g.Key, g => g.Count());
        var byAction = logs
            .GroupBy(l => l.Action)
            .ToDictionary(g => g.Key, g => g.Count());

        return Task.FromResult(new AdminAuditSummaryDto(totalCount, bySeverity, byAction));
    }
}
