using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Notifications.Application.Features.Notifications;
using Hamoola.Modules.Notifications.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Notifications.APIs;

internal static class NotificationsEndpoints
{
    public static void MapNotificationsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        MapScopeGroup(
            endpoints.MapGroup("/api/v1/notifications")
                .WithTags("Notifications — Portal Inbox (ShipperWeb & PartnerWeb)"),
            adminPortal: false);

        MapScopeGroup(
            endpoints.MapGroup("/api/v1/admin/notifications")
                .WithTags("Notifications — AdminWeb Control Tower Inbox"),
            adminPortal: true);
    }

    private static void MapScopeGroup(RouteGroupBuilder group, bool adminPortal)
    {
        group.MapGet("/unread-summary", async (
            NotificationInboxService service,
            HttpContext http,
            IStringLocalizer<NotificationsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.GetUnreadSummaryAsync(adminPortal, ct),
                http,
                loc,
                shared));

        group.MapGet("", async (
            string? tab,
            string? category,
            string? search,
            int? page,
            int? pageSize,
            NotificationInboxService service,
            HttpContext http,
            IStringLocalizer<NotificationsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await service.ListInboxAsync(
                adminPortal,
                tab,
                category,
                search,
                page is > 0 ? page.Value : 1,
                pageSize is > 0 ? pageSize.Value : 20,
                ct);

            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<InAppNotificationDto>>.Ok(
                res.Value.Items,
                meta: res.Value.Meta,
                traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        group.MapPost("/{notificationId:guid}/read", async (
            Guid notificationId,
            NotificationInboxService service,
            HttpContext http,
            IStringLocalizer<NotificationsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.SetReadStateAsync(adminPortal, notificationId, markAsRead: true, ct),
                http,
                loc,
                shared));

        group.MapPost("/{notificationId:guid}/unread", async (
            Guid notificationId,
            NotificationInboxService service,
            HttpContext http,
            IStringLocalizer<NotificationsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.SetReadStateAsync(adminPortal, notificationId, markAsRead: false, ct),
                http,
                loc,
                shared));

        group.MapPost("/mark-all-read", async (
            MarkAllReadRequest? request,
            NotificationInboxService service,
            HttpContext http,
            IStringLocalizer<NotificationsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.MarkAllReadAsync(adminPortal, request?.Category, ct),
                http,
                loc,
                shared));

        group.MapGet("/preferences", async (
            NotificationInboxService service,
            HttpContext http,
            IStringLocalizer<NotificationsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.GetPreferencesAsync(adminPortal, ct),
                http,
                loc,
                shared));

        group.MapPut("/preferences", async (
            UpdateNotificationPreferenceRequest request,
            NotificationInboxService service,
            HttpContext http,
            IStringLocalizer<NotificationsResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.UpdatePreferenceAsync(adminPortal, request, ct),
                http,
                loc,
                shared));
    }
}
