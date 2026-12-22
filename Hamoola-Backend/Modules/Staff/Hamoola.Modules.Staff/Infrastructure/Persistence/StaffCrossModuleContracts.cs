using System.Data;
using Dapper;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Staff.Application.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

/// <summary>
/// Implements cross-module authorization checks and immutable staff audit logging behind BuildingBlocks contracts.
/// </summary>
internal sealed class StaffAuthorizationReader(IAdminAuthRepository authRepository) : IStaffAuthorizationReader
{
    public async Task<bool> AuthorizeStaffAsync(
        Guid staffId,
        string? requiredPermission,
        CancellationToken cancellationToken)
    {
        if (staffId == Guid.Empty)
        {
            return false;
        }

        var context = await authRepository.GetStaffAuthContextReadOnlyAsync(staffId, cancellationToken);
        if (context is null ||
            !context.Staff.CanSignIn() ||
            context.ActiveRoles.Count == 0 ||
            context.EffectivePermissions.Count == 0)
        {
            return false;
        }

        if (string.IsNullOrWhiteSpace(requiredPermission))
        {
            return true;
        }

        return context.EffectivePermissions.Any(p =>
            string.Equals(p, requiredPermission.Trim(), StringComparison.OrdinalIgnoreCase));
    }
}

/// <summary>
/// Appends structured immutable audit log entries into <c>audit.logs</c>.
/// </summary>
internal sealed class StaffAuditWriter(StaffDbContext dbContext) : IStaffAuditWriter
{
    public async Task WriteAsync(StaffAuditEntry entry, CancellationToken cancellationToken)
    {
        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            await StaffAuditLogSql.InsertAsync(
                connection,
                dbContext.Database.CurrentTransaction?.GetDbTransaction(),
                new StaffSqlAuditEntry(
                    entry.ActorStaffId,
                    entry.PermissionUsed,
                    entry.ActionCode,
                    entry.TargetSchema,
                    entry.TargetTable,
                    entry.TargetRecordId,
                    entry.Reason),
                cancellationToken);
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }
}
