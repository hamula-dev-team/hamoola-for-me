using System.Data;
using System.Text.Json;
using Dapper;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Staff;
using Hamoola.Modules.Administration.Domain;
using Hamoola.Modules.Administration.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence;

internal sealed class AdminStaffWriteRepository(
    AdministrationDbContext dbContext,
    IAdminStaffReadRepository readRepository) : IAdminStaffWriteRepository
{
    public async Task<Result<AdminStaffDetailDto>> CreateStaffAsync(
        CreateAdminStaffPersistenceRequest request,
        CancellationToken cancellationToken)
    {
        var ownsTx = dbContext.Database.CurrentTransaction is null;
        var tx = ownsTx
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : dbContext.Database.CurrentTransaction!;

        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var dbTx = tx.GetDbTransaction();

            // 1. Validate unique email
            var emailExists = await connection.ExecuteScalarAsync<bool>(new CommandDefinition(
                "SELECT EXISTS(SELECT 1 FROM administration.admin_staff WHERE email = @Email);",
                new { Email = request.NormalizedEmail },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (emailExists)
            {
                return await AbortAsync<AdminStaffDetailDto>(ownsTx, tx, Error.Conflict(AdministrationErrors.StaffCreateEmailAlreadyExists), cancellationToken);
            }

            // 2. Validate active department
            var deptIsActive = await connection.ExecuteScalarAsync<bool?>(new CommandDefinition(
                "SELECT is_active FROM administration.admin_departments WHERE code = @Code;",
                new { Code = request.DepartmentCode },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (deptIsActive is not true)
            {
                return await AbortAsync<AdminStaffDetailDto>(ownsTx, tx, Error.Validation(AdministrationErrors.StaffCreateDepartmentNotFoundOrInactive), cancellationToken);
            }

            // 3. Validate all requested roles exist and are active
            var activeRoleCodes = (await connection.QueryAsync<string>(new CommandDefinition(
                "SELECT code FROM administration.admin_roles WHERE code = ANY(@Codes) AND is_active = TRUE;",
                new { Codes = request.RoleCodes.ToArray() },
                transaction: dbTx,
                cancellationToken: cancellationToken))).ToHashSet(StringComparer.Ordinal);

            if (request.RoleCodes.Any(code => !activeRoleCodes.Contains(code)))
            {
                return await AbortAsync<AdminStaffDetailDto>(ownsTx, tx, Error.Validation(AdministrationErrors.StaffCreateInvalidOrInactiveRole), cancellationToken);
            }

            // 4. Validate optional direct permissions exist, are active, and belong strictly to the staff department
            if (request.DirectPermissionCodes.Count > 0)
            {
                var foundPermissions = (await connection.QueryAsync<PermissionDepartmentRow>(new CommandDefinition(
                    "SELECT code AS Code, department_code AS DepartmentCode FROM administration.admin_permissions WHERE code = ANY(@Codes) AND is_active = TRUE;",
                    new { Codes = request.DirectPermissionCodes.ToArray() },
                    transaction: dbTx,
                    cancellationToken: cancellationToken))).ToDictionary(p => p.Code, p => p.DepartmentCode, StringComparer.Ordinal);

                foreach (var permCode in request.DirectPermissionCodes)
                {
                    if (!foundPermissions.TryGetValue(permCode, out var permDept))
                    {
                        return await AbortAsync<AdminStaffDetailDto>(ownsTx, tx, Error.Validation(AdministrationErrors.StaffCreateInvalidOrInactivePermission), cancellationToken);
                    }

                    if (!string.Equals(permDept, request.DepartmentCode, StringComparison.Ordinal))
                    {
                        return await AbortAsync<AdminStaffDetailDto>(ownsTx, tx, Error.Validation(AdministrationErrors.StaffCreateDirectPermissionDepartmentMismatch), cancellationToken);
                    }
                }
            }

            // 5. Generate sequential employee code and align timestamps to PostgreSQL transaction now()
            var dbNowRaw = await connection.ExecuteScalarAsync<DateTime>(new CommandDefinition(
                "SELECT now();",
                transaction: dbTx,
                cancellationToken: cancellationToken));
            var dbNow = new DateTimeOffset(DateTime.SpecifyKind(dbNowRaw, DateTimeKind.Utc));

            var nextSeq = await connection.ExecuteScalarAsync<long>(new CommandDefinition(
                $"SELECT nextval('{AdministrationDbContext.Schema}.{AdministrationDbContext.EmployeeCodeSequenceName}');",
                transaction: dbTx,
                cancellationToken: cancellationToken));

            var staffId = Guid.CreateVersion7();
            var employeeCode = AdminStaff.FormatEmployeeCode(nextSeq);

            var staff = AdminStaff.Create(
                staffId,
                employeeCode,
                request.FullNameAr,
                request.FullNameEn,
                request.JobTitleAr,
                request.JobTitleEn,
                request.NormalizedEmail,
                request.DepartmentCode,
                request.PasswordHash,
                request.ActorStaffId,
                dbNow);

            dbContext.Set<AdminStaff>().Add(staff);
            await dbContext.SaveChangesAsync(cancellationToken);

            // 6. Insert initial active role assignments
            const string insertRoleSql = """
                INSERT INTO administration.admin_staff_roles (
                    staff_id, role_code, assignment_status, assigned_by_staff_id, assigned_at
                ) VALUES (
                    @StaffId, @RoleCode, 'ACTIVE', @ActorStaffId, @Now
                );
                """;

            foreach (var roleCode in request.RoleCodes)
            {
                await connection.ExecuteAsync(new CommandDefinition(
                    insertRoleSql,
                    new { StaffId = staffId, RoleCode = roleCode, request.ActorStaffId, Now = dbNow },
                    transaction: dbTx,
                    cancellationToken: cancellationToken));
            }

            // 7. Insert initial direct permissions (DB trigger automatically appends AUTO_IMPLIED DEPENDENCY rows)
            if (request.DirectPermissionCodes.Count > 0)
            {
                const string insertPermSql = """
                    INSERT INTO administration.admin_staff_permissions (
                        staff_id, permission_code, grant_source, source_permission_code,
                        assignment_status, granted_by_staff_id, granted_at
                    ) VALUES (
                        @StaffId, @PermissionCode, 'DIRECT', NULL,
                        'ACTIVE', @ActorStaffId, @Now
                    );
                    """;

                foreach (var permCode in request.DirectPermissionCodes)
                {
                    await connection.ExecuteAsync(new CommandDefinition(
                        insertPermSql,
                        new { StaffId = staffId, PermissionCode = permCode, request.ActorStaffId, Now = dbNow },
                        transaction: dbTx,
                        cancellationToken: cancellationToken));
                }
            }

            // 8. Append immutable audit log entry
            var metadataJson = JsonSerializer.Serialize(new
            {
                employee_code = employeeCode,
                email = request.NormalizedEmail,
                department_code = request.DepartmentCode,
                role_codes = request.RoleCodes,
                direct_permission_codes = request.DirectPermissionCodes
            });

            await connection.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO administration.admin_audit_logs (
                    actor_staff_id, permission_used, action_code,
                    target_schema, target_table, target_id,
                    reason, metadata
                ) VALUES (
                    @ActorStaffId, 'administration.staff.manage', 'STAFF_CREATED',
                    'administration', 'admin_staff', @TargetId,
                    @Reason, CAST(@Metadata AS jsonb)
                );
                """,
                new
                {
                    request.ActorStaffId,
                    TargetId = staffId,
                    Reason = request.AuditReason,
                    Metadata = metadataJson
                },
                transaction: dbTx,
                cancellationToken: cancellationToken));

            if (ownsTx)
            {
                await tx.CommitAsync(cancellationToken);
            }

            var createdDetail = await readRepository.GetStaffDetailByIdAsync(staffId, cancellationToken);
            return createdDetail is null
                ? Result.Failure<AdminStaffDetailDto>(Error.NotFound(AdministrationErrors.StaffGetByIdNotFound))
                : Result.Success(createdDetail);
        }
        catch
        {
            if (ownsTx)
            {
                await tx.RollbackAsync(cancellationToken);
            }

            throw;
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }

    private static async Task<Result<T>> AbortAsync<T>(
        bool ownsTx,
        IDbContextTransaction tx,
        Error error,
        CancellationToken cancellationToken)
    {
        if (ownsTx)
        {
            await tx.RollbackAsync(cancellationToken);
        }

        return Result.Failure<T>(error);
    }

    private sealed record PermissionDepartmentRow(string Code, string DepartmentCode);
}
