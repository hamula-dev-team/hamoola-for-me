using System.Data.Common;
using Dapper;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

internal sealed record StaffSqlAuditEntry(
    Guid ActorStaffId,
    string? PermissionUsed,
    string ActionCode,
    string TargetSchema,
    string TargetTable,
    Guid? TargetRecordId,
    string? Reason,
    string MetadataJson = "{}");

/// <summary>
/// Centralizes SQL insertion into <c>audit.logs</c> across all Staff/RBAC/SystemSettings repositories.
/// </summary>
internal static class StaffAuditLogSql
{
    private const string InsertSql = """
        INSERT INTO audit.logs (
            actor_type, actor_id, permission_used, action_code,
            target_schema, target_table, target_id,
            reason, metadata
        ) VALUES (
            'STAFF', @ActorStaffId, @PermissionUsed, @ActionCode,
            @TargetSchema, @TargetTable, @TargetId,
            @Reason, CAST(@MetadataJson AS jsonb)
        );
        """;

    public static Task InsertAsync(
        DbConnection connection,
        DbTransaction? transaction,
        StaffSqlAuditEntry entry,
        CancellationToken cancellationToken) =>
        connection.ExecuteAsync(new CommandDefinition(
            InsertSql,
            new
            {
                entry.ActorStaffId,
                PermissionUsed = string.IsNullOrWhiteSpace(entry.PermissionUsed) ? null : entry.PermissionUsed.Trim(),
                ActionCode = entry.ActionCode.Trim().ToUpperInvariant(),
                TargetSchema = entry.TargetSchema.Trim().ToLowerInvariant(),
                TargetTable = entry.TargetTable.Trim().ToLowerInvariant(),
                TargetId = entry.TargetRecordId,
                Reason = string.IsNullOrWhiteSpace(entry.Reason) ? null : entry.Reason.Trim(),
                MetadataJson = string.IsNullOrWhiteSpace(entry.MetadataJson) ? "{}" : entry.MetadataJson
            },
            transaction: transaction,
            cancellationToken: cancellationToken));
}
