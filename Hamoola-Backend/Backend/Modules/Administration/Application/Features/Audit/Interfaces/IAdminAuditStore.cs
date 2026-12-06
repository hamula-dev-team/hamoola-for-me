using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Entities;

namespace Hamoola.Administration.Application.Interfaces;

public interface IAdminAuditStore
{
    Task AddAsync(AdminAuditLog log, CancellationToken cancellationToken = default);
    Task<PagedResult<AdminAuditLog>> QueryAsync(AuditLogQueryFilter filter, CancellationToken cancellationToken = default);
    Task<AdminAuditLog?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<int> CountAsync(CancellationToken cancellationToken = default);
    Task<AdminAuditSummaryDto> GetSummaryAsync(CancellationToken cancellationToken = default);
}
