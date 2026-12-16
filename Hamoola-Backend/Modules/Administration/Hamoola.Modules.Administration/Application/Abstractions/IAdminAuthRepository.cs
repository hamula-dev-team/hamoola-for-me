using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Domain.Entities;

namespace Hamoola.Modules.Administration.Application.Abstractions;

public sealed record AdminStaffAuthContext(
    AdminStaff Staff,
    string DepartmentNameAr,
    string DepartmentNameEn,
    IReadOnlyList<string> ActiveRoles,
    IReadOnlyList<string> EffectivePermissions);

public sealed record AdminAuditEntry(
    Guid ActorStaffId,
    string ActionCode,
    string TargetTable,
    Guid? TargetId,
    string? Reason,
    object? Metadata);

public sealed record AdminLoginEvaluationOutcome<T>(
    Result<T> Result,
    bool PersistStaffChanges,
    AdminAuditEntry? AuditEntry = null);

public interface IAdminAuthRepository
{
    Task<Result<T>> ExecuteLoginTransactionAsync<T>(
        string normalizedEmail,
        Func<AdminStaffAuthContext?, AdminLoginEvaluationOutcome<T>> evaluate,
        CancellationToken cancellationToken);

    Task<AdminStaffAuthContext?> GetStaffAuthContextReadOnlyAsync(
        Guid staffId,
        CancellationToken cancellationToken);
}
