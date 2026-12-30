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
/// Cross-module read contract exposing authentication, OTP, SMS gateway, and verification queue settings.
/// Sensitive values are transparently unprotected for internal backend consumers.
/// </summary>
public interface ISystemSettingsReader
{
    /// <summary>Returns the raw string value for <paramref name="key"/>, or <c>null</c> if absent.</summary>
    Task<string?> GetRawValueAsync(string key, CancellationToken cancellationToken);

    /// <summary>Returns a parsed integer setting value or <paramref name="fallback"/> if absent or invalid.</summary>
    Task<int> GetInt32Async(string key, int fallback, CancellationToken cancellationToken);

    /// <summary>Returns all key/value pairs inside <paramref name="category"/>.</summary>
    Task<IReadOnlyDictionary<string, string>> GetCategoryValuesAsync(string category, CancellationToken cancellationToken);
}

/// <summary>
/// Diagnostic outcome returned when testing the configured Android SMS Gateway from the Admin portal.
/// </summary>
public sealed record SmsGatewayTestResult(
    bool Delivered,
    string Provider,
    string Endpoint,
    string Detail);

/// <summary>
/// Cross-module contract allowing Staff endpoints to test live Android SMS Gateway connectivity via Identity.
/// </summary>
public interface ISmsGatewayTestService
{
    /// <summary>Dispatches a test SMS through the configured Android SMS Gateway regardless of the active OTP provider toggle.</summary>
    Task<Hamoola.BuildingBlocks.Results.Result<SmsGatewayTestResult>> SendTestSmsAsync(
        string phoneNumber,
        string? message,
        CancellationToken cancellationToken);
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

/// <summary>Shared localization keys for cross-module verification gates.</summary>
public static class VerificationCrossModuleErrorCodes
{
    public const string AccountVerificationDocumentExpired = "Common.Account.VerificationDocumentExpired";
}

/// <summary>
/// Operational document-expiry snapshot for a portal account, read from <c>documents.approved_attachments</c>.
/// </summary>
public sealed record VerificationOperationalEligibilitySnapshot(
    bool HasExpiredMandatoryDocument,
    string? FirstExpiredDocumentType = null,
    DateOnly? FirstExpiredAt = null);

/// <summary>
/// Verification-owned cross-module contract checking whether a portal account has any current mandatory document in <c>EXPIRED</c> state.
/// </summary>
public interface IVerificationOperationalEligibilityReader
{
    Task<VerificationOperationalEligibilitySnapshot> CheckOperationalEligibilityAsync(
        Guid portalAccountId,
        CancellationToken cancellationToken);
}

internal sealed class PermissiveVerificationOperationalEligibilityReader : IVerificationOperationalEligibilityReader
{
    public Task<VerificationOperationalEligibilitySnapshot> CheckOperationalEligibilityAsync(
        Guid portalAccountId,
        CancellationToken cancellationToken)
        => Task.FromResult(new VerificationOperationalEligibilitySnapshot(false));
}

/// <summary>
/// Notification payload emitted by Verification when a dossier decision or document expiry event occurs.
/// </summary>
public sealed record VerificationUserNotificationPayload(
    Guid UserId,
    Guid PortalAccountId,
    Guid RequestId,
    string EventType,
    string TitleKey,
    string BodyKey,
    string? SectionCode,
    string? RejectionCode,
    string? RejectType,
    DateTimeOffset OccurredAtUtc);

/// <summary>
/// Cross-module user notification boundary until <c>identity.notifications</c> / Outbox contract is finalized.
/// </summary>
public interface IVerificationUserNotifier
{
    Task NotifyAsync(VerificationUserNotificationPayload payload, CancellationToken cancellationToken);
}

internal sealed class NullVerificationUserNotifier : IVerificationUserNotifier
{
    public Task NotifyAsync(VerificationUserNotificationPayload payload, CancellationToken cancellationToken)
        => Task.CompletedTask;
}
