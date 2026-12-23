namespace Hamoola.BuildingBlocks.Contracts;

/// <summary>
/// Live operational verification and suspension state snapshot for an external portal account.
/// </summary>
public sealed record AccountAccessSnapshot(
    Guid UserId,
    Guid AccountId,
    string PortalCode,
    string AccountType,
    string VerificationStatus,
    string AccountStatus,
    string GlobalStatus,
    bool IsOperationalAllowed);

/// <summary>
/// Narrow cross-module gate queried by shipment/marketplace/finance flows before sensitive operations.
/// </summary>
public interface IPortalAccountReader
{
    /// <summary>
    /// Returns the live operational and verification state for <paramref name="accountId"/>, or <c>null</c> if absent.
    /// </summary>
    Task<AccountAccessSnapshot?> GetAccountAccessSnapshotAsync(
        Guid accountId,
        CancellationToken cancellationToken);
}

/// <summary>
/// Minimal internal staff display projection shared across bounded contexts.
/// </summary>
public sealed record StaffDisplaySummary(
    Guid StaffId,
    string EmployeeCode,
    string FullNameAr,
    string FullNameEn,
    bool IsSuperAdmin);

/// <summary>
/// Read-only cross-module contract exposing internal staff metadata and codes without leaking Staff internals.
/// </summary>
public interface IStaffSummaryReader
{
    /// <summary>Returns employee codes indexed by staff identifier.</summary>
    Task<IReadOnlyDictionary<Guid, string>> GetEmployeeCodesByIdsAsync(
        IReadOnlyCollection<Guid> staffIds,
        CancellationToken cancellationToken);

    /// <summary>Returns display summaries indexed by staff identifier.</summary>
    Task<IReadOnlyDictionary<Guid, StaffDisplaySummary>> GetStaffDisplaySummariesByIdsAsync(
        IReadOnlyCollection<Guid> staffIds,
        CancellationToken cancellationToken);

    /// <summary>Checks whether <paramref name="staffId"/> currently holds an active SuperAdmin role.</summary>
    Task<bool> IsSuperAdminAsync(
        Guid staffId,
        CancellationToken cancellationToken);

    /// <summary>Returns identifiers of all active staff members holding an active SuperAdmin role.</summary>
    Task<IReadOnlySet<Guid>> GetSuperAdminStaffIdsAsync(
        CancellationToken cancellationToken);
}

/// <summary>
/// Structured staff permission audit entry recorded across bounded contexts.
/// </summary>
public sealed record StaffAuditEntry(
    Guid ActorStaffId,
    string ActionCode,
    string TargetSchema,
    string TargetTable,
    Guid? TargetRecordId,
    string? PermissionUsed,
    string? Reason);

/// <summary>
/// Narrow cross-module writer appending immutable staff audit entries into the Staff module log.
/// </summary>
public interface IStaffAuditWriter
{
    /// <summary>Appends an immutable staff audit log entry.</summary>
    Task WriteAsync(StaffAuditEntry entry, CancellationToken cancellationToken);
}

/// <summary>
/// Narrow authorization reader verifying active staff sign-in status and assigned permissions.
/// </summary>
public interface IStaffAuthorizationReader
{
    /// <summary>Evaluates whether <paramref name="staffId"/> is active and holds an optional permission code.</summary>
    Task<bool> AuthorizeStaffAsync(
        Guid staffId,
        string? requiredPermission,
        CancellationToken cancellationToken);
}

/// <summary>
/// Cross-module read contract exposing non-sensitive authentication, OTP, and verification queue settings.
/// </summary>
public interface ISystemSettingsReader
{
    /// <summary>Returns the raw string value for <paramref name="key"/>, or <c>null</c> if absent.</summary>
    Task<string?> GetRawValueAsync(string key, CancellationToken cancellationToken);

    /// <summary>Returns a parsed integer setting value or <paramref name="fallback"/> if absent or invalid.</summary>
    Task<int> GetInt32Async(string key, int fallback, CancellationToken cancellationToken);

    /// <summary>Returns all non-sensitive key/value pairs inside <paramref name="category"/>.</summary>
    Task<IReadOnlyDictionary<string, string>> GetCategoryValuesAsync(string category, CancellationToken cancellationToken);
}

/// <summary>
/// Cross-module real-time broadcaster pushing verification queue updates and revocation notices to connected AdminWeb SSE streams.
/// </summary>
public interface IVerificationQueueRealtimeNotifier
{
    /// <summary>Pushes an immediate real-time notification signal to all active queue SSE watchers.</summary>
    void NotifyQueueChanged(string reason = "QUEUE_UPDATED");
}

internal sealed class NullVerificationQueueRealtimeNotifier : IVerificationQueueRealtimeNotifier
{
    public void NotifyQueueChanged(string reason = "QUEUE_UPDATED") { }
}
