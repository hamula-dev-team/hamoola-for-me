using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Notifications;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Notifications.Application.Abstractions;
using Hamoola.Modules.Notifications.Domain;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Notifications.Application.Features.Notifications;

internal sealed class NotificationInboxService(
    INotificationsDbContext db,
    ICurrentActorContext actor,
    TimeProvider timeProvider)
{
    private const string OwnerTypeAccount = "PortalAccount";
    private const string OwnerTypeStaff = "StaffMember";

    public async Task<Result<NotificationUnreadSummaryDto>> GetUnreadSummaryAsync(
        bool adminPortal,
        CancellationToken ct = default)
    {
        var scopeResult = ResolveActorScope(adminPortal);
        if (!scopeResult.IsSuccess) return Result<NotificationUnreadSummaryDto>.Failure(scopeResult.Error!);
        var ctx = scopeResult.Value!;

        if (!adminPortal)
        {
            var baseQuery = db.InAppNotifications.AsNoTracking()
                .Where(n => n.PortalScope == ctx.PortalScope
                         && n.RecipientAccountId == ctx.OwnerId
                         && n.ArchivedAtUtc == null);

            var totalUnread = await baseQuery.CountAsync(n => !n.IsRead, ct);
            var criticalUnread = await baseQuery.CountAsync(n => !n.IsRead && n.Severity == NotificationSeverities.Critical, ct);
            var latest = await baseQuery
                .OrderByDescending(n => n.CreatedAtUtc)
                .Select(n => (DateTimeOffset?)n.CreatedAtUtc)
                .FirstOrDefaultAsync(ct);

            return Result<NotificationUnreadSummaryDto>.Success(
                new NotificationUnreadSummaryDto(totalUnread, criticalUnread, latest));
        }

        var adminVisible = BuildAdminVisibleQuery(ctx);
        var readIds = db.StaffBroadcastReads.AsNoTracking()
            .Where(r => r.StaffId == ctx.OwnerId)
            .Select(r => r.NotificationId);

        var unreadAdmin = adminVisible.Where(n =>
            (n.RecipientStaffId != null && !n.IsRead)
            || (n.TargetStaffRole != null && !readIds.Contains(n.NotificationId)));

        var adminTotal = await unreadAdmin.CountAsync(ct);
        var adminCritical = await unreadAdmin.CountAsync(n => n.Severity == NotificationSeverities.Critical, ct);
        var adminLatest = await adminVisible
            .OrderByDescending(n => n.CreatedAtUtc)
            .Select(n => (DateTimeOffset?)n.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);

        return Result<NotificationUnreadSummaryDto>.Success(
            new NotificationUnreadSummaryDto(adminTotal, adminCritical, adminLatest));
    }

    public async Task<Result<(IReadOnlyList<InAppNotificationDto> Items, PaginationMeta Meta)>> ListInboxAsync(
        bool adminPortal,
        string? tab,
        string? category,
        string? search,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var scopeResult = ResolveActorScope(adminPortal);
        if (!scopeResult.IsSuccess) return Result<(IReadOnlyList<InAppNotificationDto>, PaginationMeta)>.Failure(scopeResult.Error!);
        var ctx = scopeResult.Value!;

        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var normalizedTab = (tab ?? "all").Trim().ToLowerInvariant();
        var normalizedCategory = NormalizeCategoryOrNull(category);
        var searchTerm = string.IsNullOrWhiteSpace(search) ? null : search.Trim();

        if (!adminPortal)
        {
            var query = db.InAppNotifications.AsNoTracking()
                .Where(n => n.PortalScope == ctx.PortalScope
                         && n.RecipientAccountId == ctx.OwnerId
                         && n.ArchivedAtUtc == null);

            if (normalizedTab == "unread")
                query = query.Where(n => !n.IsRead);
            else if (normalizedTab == "urgent")
                query = query.Where(n => n.Severity == NotificationSeverities.Critical || n.Severity == NotificationSeverities.Warning);

            if (normalizedCategory is not null)
                query = query.Where(n => n.Category == normalizedCategory);

            if (searchTerm is not null)
            {
                var pattern = $"%{searchTerm}%";
                query = query.Where(n =>
                    EF.Functions.ILike(n.TitleAr, pattern)
                    || EF.Functions.ILike(n.TitleEn, pattern)
                    || EF.Functions.ILike(n.BodyAr, pattern)
                    || EF.Functions.ILike(n.BodyEn, pattern)
                    || EF.Functions.ILike(n.EventCode, pattern));
            }

            var totalCount = await query.CountAsync(ct);
            var rows = await query
                .OrderByDescending(n => n.CreatedAtUtc)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync(ct);

            var items = rows.Select(n => MapToDto(n, n.IsRead, n.ReadAtUtc)).ToList();
            return Result<(IReadOnlyList<InAppNotificationDto>, PaginationMeta)>.Success(
                (items, BuildMeta(page, pageSize, totalCount)));
        }

        var adminBase = BuildAdminVisibleQuery(ctx);
        var readSetQuery = db.StaffBroadcastReads.AsNoTracking()
            .Where(r => r.StaffId == ctx.OwnerId);

        if (normalizedTab == "unread")
        {
            adminBase = adminBase.Where(n =>
                (n.RecipientStaffId != null && !n.IsRead)
                || (n.TargetStaffRole != null && !readSetQuery.Any(r => r.NotificationId == n.NotificationId)));
        }
        else if (normalizedTab == "urgent")
        {
            adminBase = adminBase.Where(n =>
                n.Severity == NotificationSeverities.Critical || n.Severity == NotificationSeverities.Warning);
        }

        if (normalizedCategory is not null)
            adminBase = adminBase.Where(n => n.Category == normalizedCategory);

        if (searchTerm is not null)
        {
            var pattern = $"%{searchTerm}%";
            adminBase = adminBase.Where(n =>
                EF.Functions.ILike(n.TitleAr, pattern)
                || EF.Functions.ILike(n.TitleEn, pattern)
                || EF.Functions.ILike(n.BodyAr, pattern)
                || EF.Functions.ILike(n.BodyEn, pattern)
                || EF.Functions.ILike(n.EventCode, pattern));
        }

        var adminCount = await adminBase.CountAsync(ct);
        var adminRows = await adminBase
            .OrderByDescending(n => n.CreatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        var broadcastIds = adminRows
            .Where(n => n.TargetStaffRole is not null)
            .Select(n => n.NotificationId)
            .ToList();

        var receiptMap = broadcastIds.Count == 0
            ? new Dictionary<Guid, DateTimeOffset>()
            : await db.StaffBroadcastReads.AsNoTracking()
                .Where(r => r.StaffId == ctx.OwnerId && broadcastIds.Contains(r.NotificationId))
                .ToDictionaryAsync(r => r.NotificationId, r => r.ReadAtUtc, ct);

        var adminDtos = adminRows.Select(n =>
        {
            if (n.TargetStaffRole is not null)
            {
                var hasReceipt = receiptMap.TryGetValue(n.NotificationId, out var readAt);
                return MapToDto(n, hasReceipt, hasReceipt ? readAt : null);
            }
            return MapToDto(n, n.IsRead, n.ReadAtUtc);
        }).ToList();

        return Result<(IReadOnlyList<InAppNotificationDto>, PaginationMeta)>.Success(
            (adminDtos, BuildMeta(page, pageSize, adminCount)));
    }

    public async Task<Result<InAppNotificationDto>> SetReadStateAsync(
        bool adminPortal,
        Guid notificationId,
        bool markAsRead,
        CancellationToken ct = default)
    {
        var scopeResult = ResolveActorScope(adminPortal);
        if (!scopeResult.IsSuccess) return Result<InAppNotificationDto>.Failure(scopeResult.Error!);
        var ctx = scopeResult.Value!;
        var nowUtc = timeProvider.GetUtcNow();

        var notification = await db.InAppNotifications
            .FirstOrDefaultAsync(n => n.NotificationId == notificationId && n.ArchivedAtUtc == null, ct);

        if (notification is null)
            return Result<InAppNotificationDto>.Failure(new DomainError("Notifications.Item.NotFound", ErrorKind.NotFound));

        if (!adminPortal)
        {
            if (notification.PortalScope != ctx.PortalScope || notification.RecipientAccountId != ctx.OwnerId)
                return Result<InAppNotificationDto>.Failure(new DomainError("Notifications.Access.Forbidden", ErrorKind.Forbidden));

            if (markAsRead) notification.MarkRead(nowUtc);
            else notification.MarkUnread();

            await db.SaveChangesAsync(ct);
            return Result<InAppNotificationDto>.Success(MapToDto(notification, notification.IsRead, notification.ReadAtUtc));
        }

        if (notification.PortalScope != NotificationPortalScopes.AdminWeb)
            return Result<InAppNotificationDto>.Failure(new DomainError("Notifications.Access.Forbidden", ErrorKind.Forbidden));

        if (notification.RecipientStaffId is not null)
        {
            if (notification.RecipientStaffId != ctx.OwnerId)
                return Result<InAppNotificationDto>.Failure(new DomainError("Notifications.Access.Forbidden", ErrorKind.Forbidden));

            if (markAsRead) notification.MarkRead(nowUtc);
            else notification.MarkUnread();

            await db.SaveChangesAsync(ct);
            return Result<InAppNotificationDto>.Success(MapToDto(notification, notification.IsRead, notification.ReadAtUtc));
        }

        if (notification.TargetStaffRole is null || !ctx.VisibleStaffRoles.Contains(notification.TargetStaffRole))
            return Result<InAppNotificationDto>.Failure(new DomainError("Notifications.Access.Forbidden", ErrorKind.Forbidden));

        var existingReceipt = await db.StaffBroadcastReads
            .FirstOrDefaultAsync(r => r.NotificationId == notificationId && r.StaffId == ctx.OwnerId, ct);

        if (markAsRead)
        {
            if (existingReceipt is null)
            {
                existingReceipt = StaffBroadcastRead.Create(notificationId, ctx.OwnerId, nowUtc);
                db.StaffBroadcastReads.Add(existingReceipt);
                await db.SaveChangesAsync(ct);
            }
            return Result<InAppNotificationDto>.Success(MapToDto(notification, true, existingReceipt.ReadAtUtc));
        }

        if (existingReceipt is not null)
        {
            db.StaffBroadcastReads.Remove(existingReceipt);
            await db.SaveChangesAsync(ct);
        }

        return Result<InAppNotificationDto>.Success(MapToDto(notification, false, null));
    }

    public async Task<Result<MarkAllReadResultDto>> MarkAllReadAsync(
        bool adminPortal,
        string? category,
        CancellationToken ct = default)
    {
        var scopeResult = ResolveActorScope(adminPortal);
        if (!scopeResult.IsSuccess) return Result<MarkAllReadResultDto>.Failure(scopeResult.Error!);
        var ctx = scopeResult.Value!;
        var nowUtc = timeProvider.GetUtcNow();
        var normalizedCategory = NormalizeCategoryOrNull(category);

        if (!adminPortal)
        {
            var unreadQuery = db.InAppNotifications
                .Where(n => n.PortalScope == ctx.PortalScope
                         && n.RecipientAccountId == ctx.OwnerId
                         && n.ArchivedAtUtc == null
                         && !n.IsRead);

            if (normalizedCategory is not null)
                unreadQuery = unreadQuery.Where(n => n.Category == normalizedCategory);

            var rows = await unreadQuery.ToListAsync(ct);
            foreach (var row in rows) row.MarkRead(nowUtc);
            if (rows.Count > 0) await db.SaveChangesAsync(ct);

            return Result<MarkAllReadResultDto>.Success(new MarkAllReadResultDto(rows.Count));
        }

        var directQuery = db.InAppNotifications
            .Where(n => n.PortalScope == NotificationPortalScopes.AdminWeb
                     && n.RecipientStaffId == ctx.OwnerId
                     && n.ArchivedAtUtc == null
                     && !n.IsRead);

        if (normalizedCategory is not null)
            directQuery = directQuery.Where(n => n.Category == normalizedCategory);

        var directRows = await directQuery.ToListAsync(ct);
        foreach (var row in directRows) row.MarkRead(nowUtc);

        var alreadyReadIds = db.StaffBroadcastReads.AsNoTracking()
            .Where(r => r.StaffId == ctx.OwnerId)
            .Select(r => r.NotificationId);

        var broadcastQuery = db.InAppNotifications.AsNoTracking()
            .Where(n => n.PortalScope == NotificationPortalScopes.AdminWeb
                     && n.TargetStaffRole != null
                     && ctx.VisibleStaffRoles.Contains(n.TargetStaffRole)
                     && n.ArchivedAtUtc == null
                     && !alreadyReadIds.Contains(n.NotificationId));

        if (normalizedCategory is not null)
            broadcastQuery = broadcastQuery.Where(n => n.Category == normalizedCategory);

        var unreadBroadcastIds = await broadcastQuery
            .Select(n => n.NotificationId)
            .ToListAsync(ct);

        foreach (var id in unreadBroadcastIds)
        {
            db.StaffBroadcastReads.Add(StaffBroadcastRead.Create(id, ctx.OwnerId, nowUtc));
        }

        var totalMarked = directRows.Count + unreadBroadcastIds.Count;
        if (totalMarked > 0) await db.SaveChangesAsync(ct);

        return Result<MarkAllReadResultDto>.Success(new MarkAllReadResultDto(totalMarked));
    }

    public async Task<Result<IReadOnlyList<NotificationPreferenceItemDto>>> GetPreferencesAsync(
        bool adminPortal,
        CancellationToken ct = default)
    {
        var scopeResult = ResolveActorScope(adminPortal);
        if (!scopeResult.IsSuccess) return Result<IReadOnlyList<NotificationPreferenceItemDto>>.Failure(scopeResult.Error!);
        var ctx = scopeResult.Value!;

        var saved = await db.NotificationPreferences.AsNoTracking()
            .Where(p => p.PortalScope == ctx.PortalScope
                     && p.OwnerType == ctx.OwnerType
                     && p.OwnerId == ctx.OwnerId)
            .ToDictionaryAsync(p => p.Category, p => p.InAppEnabled, StringComparer.OrdinalIgnoreCase, ct);

        var items = NotificationCategories.All.Select(cat =>
        {
            var locked = NotificationCategories.IsMandatoryCategory(cat);
            var enabled = locked || !saved.TryGetValue(cat, out var flag) || flag;
            return new NotificationPreferenceItemDto(cat, enabled, locked);
        }).ToList();

        return Result<IReadOnlyList<NotificationPreferenceItemDto>>.Success(items);
    }

    public async Task<Result<NotificationPreferenceItemDto>> UpdatePreferenceAsync(
        bool adminPortal,
        UpdateNotificationPreferenceRequest request,
        CancellationToken ct = default)
    {
        var scopeResult = ResolveActorScope(adminPortal);
        if (!scopeResult.IsSuccess) return Result<NotificationPreferenceItemDto>.Failure(scopeResult.Error!);
        var ctx = scopeResult.Value!;

        var normalizedCat = NormalizeCategoryOrNull(request.Category);
        if (normalizedCat is null)
            return Result<NotificationPreferenceItemDto>.Failure(new DomainError("Notifications.Preferences.InvalidCategory", ErrorKind.Validation));

        var locked = NotificationCategories.IsMandatoryCategory(normalizedCat);
        if (locked && !request.InAppEnabled)
            return Result<NotificationPreferenceItemDto>.Failure(new DomainError("Notifications.Preferences.MandatoryCategoryLocked", ErrorKind.Validation));

        var nowUtc = timeProvider.GetUtcNow();
        var existing = await db.NotificationPreferences
            .FirstOrDefaultAsync(p => p.PortalScope == ctx.PortalScope
                                   && p.OwnerType == ctx.OwnerType
                                   && p.OwnerId == ctx.OwnerId
                                   && p.Category == normalizedCat, ct);

        if (existing is null)
        {
            existing = NotificationPreference.Create(
                ctx.PortalScope,
                ctx.OwnerType,
                ctx.OwnerId,
                normalizedCat,
                request.InAppEnabled,
                nowUtc);
            db.NotificationPreferences.Add(existing);
        }
        else
        {
            existing.SetEnabled(request.InAppEnabled, nowUtc);
        }

        await db.SaveChangesAsync(ct);
        return Result<NotificationPreferenceItemDto>.Success(
            new NotificationPreferenceItemDto(normalizedCat, existing.InAppEnabled, locked));
    }

    private IQueryable<InAppNotification> BuildAdminVisibleQuery(ActorNotificationScope ctx)
    {
        return db.InAppNotifications.AsNoTracking()
            .Where(n => n.PortalScope == NotificationPortalScopes.AdminWeb
                     && n.ArchivedAtUtc == null
                     && (n.RecipientStaffId == ctx.OwnerId
                         || (n.TargetStaffRole != null && ctx.VisibleStaffRoles.Contains(n.TargetStaffRole))));
    }

    private Result<ActorNotificationScope> ResolveActorScope(bool adminPortal)
    {
        if (!actor.IsAuthenticated)
            return Result<ActorNotificationScope>.Failure(new DomainError("Notifications.Access.Unauthorized", ErrorKind.Unauthorized));

        if (adminPortal)
        {
            if (!actor.IsInRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin, HamoolaActorRoles.FinanceAdmin))
                return Result<ActorNotificationScope>.Failure(new DomainError("Notifications.Access.Forbidden", ErrorKind.Forbidden));

            var staffId = actor.ActorUserId;
            if (staffId is null || staffId == Guid.Empty)
                return Result<ActorNotificationScope>.Failure(new DomainError("Notifications.Access.Unauthorized", ErrorKind.Unauthorized));

            var visibleRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                NotificationStaffRoles.AllStaff,
            };

            if (actor.IsInRole(HamoolaActorRoles.SuperAdmin))
            {
                visibleRoles.Add(NotificationStaffRoles.SuperAdmin);
                visibleRoles.Add(NotificationStaffRoles.Admin);
                visibleRoles.Add(NotificationStaffRoles.FinanceAdmin);
            }
            else if (actor.IsInRole(HamoolaActorRoles.FinanceAdmin))
            {
                visibleRoles.Add(NotificationStaffRoles.FinanceAdmin);
            }
            else
            {
                visibleRoles.Add(NotificationStaffRoles.Admin);
            }

            return Result<ActorNotificationScope>.Success(new ActorNotificationScope(
                NotificationPortalScopes.AdminWeb,
                OwnerTypeStaff,
                staffId.Value,
                visibleRoles.ToArray()));
        }

        var accountId = actor.AccountId;
        if (accountId is null || accountId == Guid.Empty)
            return Result<ActorNotificationScope>.Failure(new DomainError("Notifications.Access.Forbidden", ErrorKind.Forbidden));

        string portalScope;
        if (actor.IsInRole(HamoolaActorRoles.ShipperOwner))
        {
            portalScope = NotificationPortalScopes.ShipperWeb;
        }
        else if (actor.IsInRole(HamoolaActorRoles.PartnerDispatcher, HamoolaActorRoles.IndependentDriver, HamoolaActorRoles.FleetDriver))
        {
            portalScope = NotificationPortalScopes.PartnerWeb;
        }
        else
        {
            return Result<ActorNotificationScope>.Failure(new DomainError("Notifications.Access.Forbidden", ErrorKind.Forbidden));
        }

        return Result<ActorNotificationScope>.Success(new ActorNotificationScope(
            portalScope,
            OwnerTypeAccount,
            accountId.Value,
            []));
    }

    private static string? NormalizeCategoryOrNull(string? category)
    {
        if (string.IsNullOrWhiteSpace(category)) return null;
        return NotificationCategories.All.FirstOrDefault(
            c => string.Equals(c, category.Trim(), StringComparison.OrdinalIgnoreCase));
    }

    private static InAppNotificationDto MapToDto(InAppNotification n, bool isRead, DateTimeOffset? readAtUtc)
        => new(
            n.NotificationId,
            n.PortalScope,
            n.Category,
            n.Severity,
            n.EventCode,
            n.TitleAr,
            n.TitleEn,
            n.BodyAr,
            n.BodyEn,
            n.ActionRoute,
            n.EntityType,
            n.EntityId,
            isRead,
            readAtUtc,
            n.CreatedAtUtc);

    private static PaginationMeta BuildMeta(int page, int pageSize, int totalCount)
        => new(
            Page: page,
            PageSize: pageSize,
            TotalCount: totalCount,
            HasNextPage: page * pageSize < totalCount);

    private sealed record ActorNotificationScope(
        string PortalScope,
        string OwnerType,
        Guid OwnerId,
        string[] VisibleStaffRoles);
}
