namespace Hamoola.BuildingBlocks.Notifications;

/// <summary>Canonical portal target scopes for platform-wide in-app notifications.</summary>
public static class NotificationPortalScopes
{
    public const string ShipperWeb = "ShipperWeb";
    public const string PartnerWeb = "PartnerWeb";
    public const string AdminWeb = "AdminWeb";
}

/// <summary>Canonical notification categories shared across portals and preferences.</summary>
public static class NotificationCategories
{
    public const string Marketplace = "Marketplace";
    public const string Execution = "Execution";
    public const string Finance = "Finance";
    public const string Disputes = "Disputes";
    public const string System = "System";

    public static readonly IReadOnlyList<string> All =
    [
        Marketplace,
        Execution,
        Finance,
        Disputes,
        System,
    ];

    /// <summary>Disputes cannot be muted by users to preserve legal/safety visibility.</summary>
    public static bool IsMandatoryCategory(string category)
        => string.Equals(category, Disputes, StringComparison.OrdinalIgnoreCase);
}

/// <summary>Canonical severity levels aligned with the Hamoola semantic design system.</summary>
public static class NotificationSeverities
{
    public const string Info = "Info";
    public const string Success = "Success";
    public const string Warning = "Warning";
    public const string Critical = "Critical";
}

/// <summary>Canonical AdminWeb broadcast role targets (no direct Staff schema coupling).</summary>
public static class NotificationStaffRoles
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Admin = "Admin";
    public const string FinanceAdmin = "FinanceAdmin";
    public const string AllStaff = "AllStaff";
}

/// <summary>
/// Cross-module publish request accepted by <see cref="INotificationPublisher"/>.
/// Callers must never embed raw OTP digits, exact private coordinates, or sensitive balances in titles/bodies.
/// </summary>
public sealed record NotificationPublishRequest(
    string PortalScope,
    Guid? RecipientAccountId,
    Guid? RecipientStaffId,
    string? TargetStaffRole,
    string Category,
    string Severity,
    string EventCode,
    string TitleAr,
    string TitleEn,
    string BodyAr,
    string BodyEn,
    string? ActionRoute = null,
    string? EntityType = null,
    Guid? EntityId = null,
    string? DedupeKey = null,
    string? MetadataJson = null);

/// <summary>
/// Narrow cross-module contract for publishing in-app notifications safely and idempotently.
/// </summary>
public interface INotificationPublisher
{
    /// <summary>Publishes a single notification best-effort; duplicate <c>DedupeKey</c> entries are ignored safely.</summary>
    Task PublishAsync(NotificationPublishRequest request, CancellationToken ct = default);

    /// <summary>Publishes a batch of notifications best-effort.</summary>
    Task PublishBatchAsync(IReadOnlyCollection<NotificationPublishRequest> requests, CancellationToken ct = default);
}

internal sealed class NullNotificationPublisher : INotificationPublisher
{
    public Task PublishAsync(NotificationPublishRequest request, CancellationToken ct = default)
        => Task.CompletedTask;

    public Task PublishBatchAsync(IReadOnlyCollection<NotificationPublishRequest> requests, CancellationToken ct = default)
        => Task.CompletedTask;
}
