using Hamoola.Administration.Application.DTOs;

namespace Hamoola.Administration.Application.Interfaces;

public interface IAdminAuditService
{
    Task<AdminAuditLogDto> RecordAuditLogAsync(
        Guid performedByUserId,
        string performedByRole,
        string ipAddress,
        RecordAuditLogRequest request,
        CancellationToken cancellationToken = default);

    Task<PagedResult<AdminAuditLogDto>> QueryLogsAsync(
        AuditLogQueryFilter filter,
        CancellationToken cancellationToken = default);

    Task<AdminAuditLogDto?> GetLogByIdAsync(
        Guid id,
        CancellationToken cancellationToken = default);

    Task<int> GetTotalCountAsync(
        CancellationToken cancellationToken = default);

    Task<AdminAuditSummaryDto> GetSummaryAsync(
        CancellationToken cancellationToken = default);
}
