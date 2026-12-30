using Hamoola.BuildingBlocks.Notifications;
using Hamoola.Modules.Notifications.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.Modules.Notifications.Infrastructure.Services;

/// <summary>
/// Non-blocking, idempotent PostgreSQL publisher for in-app notifications.
/// Honors user category preferences while enforcing Criticality Lock (Critical &amp; Disputes always deliver).
/// </summary>
internal sealed class DatabaseNotificationPublisher(
    NotificationsDbContext db,
    TimeProvider timeProvider,
    ILogger<DatabaseNotificationPublisher> logger) : INotificationPublisher
{
    public async Task PublishAsync(NotificationPublishRequest request, CancellationToken ct = default)
    {
        try
        {
            await PublishCoreAsync(request, ct);
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            // Notifications must never break or roll back core financial/marketplace/execution flows.
            logger.LogWarning(
                ex,
                "Failed to publish in-app notification Event={EventCode} Scope={PortalScope} Dedupe={DedupeKey}.",
                request.EventCode,
                request.PortalScope,
                request.DedupeKey);
        }
    }

    public async Task PublishBatchAsync(IReadOnlyCollection<NotificationPublishRequest> requests, CancellationToken ct = default)
    {
        foreach (var req in requests)
        {
            await PublishAsync(req, ct);
        }
    }

    private async Task PublishCoreAsync(NotificationPublishRequest req, CancellationToken ct)
    {
        var isCriticalOrMandatory =
            string.Equals(req.Severity, NotificationSeverities.Critical, StringComparison.OrdinalIgnoreCase)
            || NotificationCategories.IsMandatoryCategory(req.Category);

        if (!isCriticalOrMandatory)
        {
            var ownerType = req.RecipientAccountId.HasValue
                ? "PortalAccount"
                : req.RecipientStaffId.HasValue
                    ? "StaffMember"
                    : null;
            var ownerId = req.RecipientAccountId ?? req.RecipientStaffId;

            if (ownerType is not null && ownerId.HasValue)
            {
                var muted = await db.NotificationPreferences.AsNoTracking()
                    .AnyAsync(p => p.PortalScope == req.PortalScope
                                && p.OwnerType == ownerType
                                && p.OwnerId == ownerId.Value
                                && p.Category == req.Category
                                && !p.InAppEnabled, ct);

                if (muted)
                {
                    return;
                }
            }
        }

        var id = Guid.CreateVersion7();
        var nowUtc = timeProvider.GetUtcNow();
        var dedupeKey = string.IsNullOrWhiteSpace(req.DedupeKey) ? null : req.DedupeKey.Trim();
        var metadataJson = string.IsNullOrWhiteSpace(req.MetadataJson) ? "{}" : req.MetadataJson.Trim();

        // Atomic ON CONFLICT DO NOTHING guarantees safe idempotency across retries and concurrent dispatches.
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO notifications.in_app_notifications (
                notification_id,
                portal_scope,
                recipient_account_id,
                recipient_staff_id,
                target_staff_role,
                category,
                severity,
                event_code,
                title_ar,
                title_en,
                body_ar,
                body_en,
                action_route,
                entity_type,
                entity_id,
                dedupe_key,
                metadata_json,
                is_read,
                read_at_utc,
                archived_at_utc,
                created_at_utc
            ) VALUES (
                {id},
                {req.PortalScope.Trim()},
                {req.RecipientAccountId},
                {req.RecipientStaffId},
                {(string.IsNullOrWhiteSpace(req.TargetStaffRole) ? null : req.TargetStaffRole.Trim())},
                {req.Category.Trim()},
                {req.Severity.Trim()},
                {req.EventCode.Trim()},
                {req.TitleAr.Trim()},
                {req.TitleEn.Trim()},
                {req.BodyAr.Trim()},
                {req.BodyEn.Trim()},
                {(string.IsNullOrWhiteSpace(req.ActionRoute) ? null : req.ActionRoute.Trim())},
                {(string.IsNullOrWhiteSpace(req.EntityType) ? null : req.EntityType.Trim())},
                {req.EntityId},
                {dedupeKey},
                CAST({metadataJson} AS jsonb),
                false,
                NULL,
                NULL,
                {nowUtc}
            )
            ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
            """, ct);
    }
}
