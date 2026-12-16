using System.Data;
using System.Text.Json;
using Dapper;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence;

internal sealed class AdminAuthRepository(AdministrationDbContext dbContext) : IAdminAuthRepository
{
    public async Task<Result<T>> ExecuteLoginTransactionAsync<T>(
        string normalizedEmail,
        Func<AdminStaffAuthContext?, AdminLoginEvaluationOutcome<T>> evaluate,
        CancellationToken cancellationToken)
    {
        var ownsTx = dbContext.Database.CurrentTransaction is null;
        var tx = ownsTx
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : dbContext.Database.CurrentTransaction!;

        try
        {
            var staleTracked = dbContext.ChangeTracker
                .Entries<AdminStaff>()
                .Where(e => string.Equals(e.Entity.Email, normalizedEmail, StringComparison.Ordinal))
                .ToList();
            foreach (var entry in staleTracked)
            {
                entry.State = EntityState.Detached;
            }

            var staff = await dbContext.Set<AdminStaff>()
                .FromSqlInterpolated(
                    $"""
                    SELECT *
                    FROM administration.admin_staff
                    WHERE email = {normalizedEmail}
                    FOR UPDATE
                    """)
                .FirstOrDefaultAsync(cancellationToken);

            var context = staff is null
                ? null
                : await LoadStaffAuthContextAsync(staff, cancellationToken);

            var outcome = evaluate(context);

            var hasMutations = outcome.PersistStaffChanges || outcome.AuditEntry is not null;
            if (outcome.PersistStaffChanges)
            {
                await dbContext.SaveChangesAsync(cancellationToken);
            }

            if (outcome.AuditEntry is not null)
            {
                await InsertAuditEntryAsync(outcome.AuditEntry, tx.GetDbTransaction(), cancellationToken);
            }

            if (ownsTx)
            {
                if (hasMutations)
                {
                    await tx.CommitAsync(cancellationToken);
                }
                else
                {
                    await tx.RollbackAsync(cancellationToken);
                }
            }

            return outcome.Result;
        }
        catch
        {
            if (ownsTx)
            {
                await tx.RollbackAsync(cancellationToken);
            }
            throw;
        }
    }

    public async Task<AdminStaffAuthContext?> GetStaffAuthContextReadOnlyAsync(
        Guid staffId,
        CancellationToken cancellationToken)
    {
        var staff = await dbContext.Set<AdminStaff>()
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == staffId, cancellationToken);

        return staff is null
            ? null
            : await LoadStaffAuthContextAsync(staff, cancellationToken);
    }

    private async Task<AdminStaffAuthContext> LoadStaffAuthContextAsync(
        AdminStaff staff,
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
            var dbTx = dbContext.Database.CurrentTransaction?.GetDbTransaction();

            var dept = await connection.QueryFirstOrDefaultAsync<DepartmentNameRow>(
                new CommandDefinition(
                    "SELECT name_ar AS NameAr, name_en AS NameEn FROM administration.admin_departments WHERE code = @Code;",
                    new { Code = staff.DepartmentCode },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));

            var roles = (await connection.QueryAsync<string>(
                new CommandDefinition(
                    """
                    SELECT asr.role_code
                    FROM administration.admin_staff_roles asr
                    JOIN administration.admin_roles ar ON ar.code = asr.role_code
                    WHERE asr.staff_id = @StaffId
                      AND asr.assignment_status = 'ACTIVE'
                      AND ar.is_active = TRUE
                    ORDER BY asr.role_code;
                    """,
                    new { StaffId = staff.Id },
                    transaction: dbTx,
                    cancellationToken: cancellationToken))).ToList();

            var permissions = (await connection.QueryAsync<string>(
                new CommandDefinition(
                    """
                    SELECT permission_code
                    FROM administration.get_staff_effective_permissions(@StaffId)
                    ORDER BY permission_code;
                    """,
                    new { StaffId = staff.Id },
                    transaction: dbTx,
                    cancellationToken: cancellationToken))).ToList();

            return new AdminStaffAuthContext(
                staff,
                dept?.NameAr ?? staff.DepartmentCode,
                dept?.NameEn ?? staff.DepartmentCode,
                roles,
                permissions);
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    private async Task InsertAuditEntryAsync(
        AdminAuditEntry audit,
        System.Data.Common.DbTransaction dbTransaction,
        CancellationToken cancellationToken)
    {
        var metadataJson = audit.Metadata is null ? "{}" : JsonSerializer.Serialize(audit.Metadata);
        var cleanReason = string.IsNullOrWhiteSpace(audit.Reason) ? null : audit.Reason.Trim();

        const string sql = """
            INSERT INTO administration.admin_audit_logs (
                actor_staff_id, permission_used, action_code,
                target_schema, target_table, target_id,
                reason, metadata
            ) VALUES (
                @ActorStaffId, NULL, @ActionCode,
                'administration', @TargetTable, @TargetId,
                @Reason, CAST(@Metadata AS jsonb)
            );
            """;

        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            await connection.ExecuteAsync(new CommandDefinition(
                sql,
                new
                {
                    audit.ActorStaffId,
                    audit.ActionCode,
                    audit.TargetTable,
                    audit.TargetId,
                    Reason = cleanReason,
                    Metadata = metadataJson
                },
                transaction: dbTransaction,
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

    private sealed class DepartmentNameRow
    {
        public string NameAr { get; init; } = string.Empty;
        public string NameEn { get; init; } = string.Empty;
    }
}
