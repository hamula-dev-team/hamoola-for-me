using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;

namespace Hamoola.Administration.Application.Services;

public sealed class AdminAuditService : IAdminAuditService
{
    private readonly IAdminAuditStore _store;
    private readonly TimeProvider _timeProvider;

    public AdminAuditService(IAdminAuditStore store, TimeProvider? timeProvider = null)
    {
        _store = store;
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    public async Task<AdminAuditLogDto> RecordAuditLogAsync(
        Guid performedByUserId,
        string performedByRole,
        string ipAddress,
        RecordAuditLogRequest request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var log = new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = performedByUserId,
            PerformedByRole = string.IsNullOrWhiteSpace(performedByRole) ? "Admin" : performedByRole,
            Action = request.Action,
            TargetType = request.TargetType,
            TargetId = request.TargetId,
            Details = request.Details,
            MetadataJson = request.MetadataJson,
            IpAddress = string.IsNullOrWhiteSpace(ipAddress) ? "unknown" : ipAddress,
            Severity = request.Severity,
            TimestampUtc = _timeProvider.GetUtcNow()
        };

        await _store.AddAsync(log, cancellationToken);
        return MapToDto(log);
    }

    public async Task<PagedResult<AdminAuditLogDto>> QueryLogsAsync(
        AuditLogQueryFilter filter,
        CancellationToken cancellationToken = default)
    {
        var result = await _store.QueryAsync(filter, cancellationToken);
        var dtos = result.Items.Select(MapToDto).ToList();
        return new PagedResult<AdminAuditLogDto>(
            dtos,
            result.Page,
            result.PageSize,
            result.TotalCount,
            result.TotalPages);
    }

    public async Task<AdminAuditLogDto?> GetLogByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var log = await _store.GetByIdAsync(id, cancellationToken);
        return log is null ? null : MapToDto(log);
    }

    public Task<int> GetTotalCountAsync(CancellationToken cancellationToken = default)
    {
        return _store.CountAsync(cancellationToken);
    }

    public Task<AdminAuditSummaryDto> GetSummaryAsync(CancellationToken cancellationToken = default)
    {
        return _store.GetSummaryAsync(cancellationToken);
    }

    private static AdminAuditLogDto MapToDto(AdminAuditLog log) => new(
        log.Id,
        log.PerformedByUserId,
        log.PerformedByRole,
        log.Action,
        log.TargetType,
        log.TargetId,
        log.Details,
        log.MetadataJson,
        log.IpAddress,
        log.Severity,
        log.TimestampUtc);
}
