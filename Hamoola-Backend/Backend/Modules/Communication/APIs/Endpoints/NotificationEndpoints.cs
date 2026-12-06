using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Communication.Application.DTOs;
using Hamoola.Communication.Application.Interfaces;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.Communication.APIs.Endpoints;

public static class NotificationEndpoints
{
    public static IEndpointRouteBuilder MapNotificationEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/notifications")
            .RequireAuthorization()
            .WithTags("Notifications");

        group.MapGet("", async (
            [FromQuery] int? page,
            [FromQuery] int? pageSize,
            ClaimsPrincipal user,
            INotificationCenterService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId))
            {
                return Results.Unauthorized();
            }

            var result = await service.GetUserNotificationsAsync(
                userId,
                page ?? 1,
                pageSize ?? 20,
                cancellationToken);

            return Results.Ok(ApiResponse<PaginatedNotificationsDto>.Ok(result, "Notifications retrieved."));
        });

        group.MapGet("/unread-count", async (
            ClaimsPrincipal user,
            INotificationCenterService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId))
            {
                return Results.Unauthorized();
            }

            var result = await service.GetUnreadCountAsync(userId, cancellationToken);
            return Results.Ok(ApiResponse<UnreadNotificationsCountDto>.Ok(result, "Unread notifications count retrieved."));
        });

        group.MapPost("/{notificationId:guid}/read", async (
            Guid notificationId,
            ClaimsPrincipal user,
            INotificationCenterService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId))
            {
                return Results.Unauthorized();
            }

            var found = await service.MarkAsReadAsync(userId, notificationId, cancellationToken);
            if (!found)
            {
                return Results.NotFound(ApiResponse<object>.Fail("Notification not found.", ["NOTIFICATION_NOT_FOUND"]));
            }

            return Results.Ok(ApiResponse<object>.Ok(new { notificationId, isRead = true }, "Notification marked as read."));
        });

        group.MapPost("/read-all", async (
            ClaimsPrincipal user,
            INotificationCenterService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId))
            {
                return Results.Unauthorized();
            }

            var result = await service.MarkAllAsReadAsync(userId, cancellationToken);
            return Results.Ok(ApiResponse<MarkAllNotificationsReadDto>.Ok(result, "All notifications marked as read."));
        });

        return app;
    }

    private static bool TryGetUserId(ClaimsPrincipal user, out Guid userId)
    {
        var raw = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId) && userId != Guid.Empty;
    }
}
