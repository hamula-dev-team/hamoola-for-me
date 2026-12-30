using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.Modules.Administration.Application.Abstractions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>
/// Unified, invalidation-only Server-Sent Events (SSE) endpoint for live AdminWeb operational queues (Rule 19).
/// Emits <c>event: queue_changed</c> with <c>{ topic, reason, emittedAtUtc }</c> — never PII or full payloads.
/// </summary>
internal static class AdminOperationsStreamEndpoints
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static RouteGroupBuilder MapAdminOperationsStreamEndpoints(this RouteGroupBuilder adminGroup)
    {
        var ops = adminGroup.MapGroup("/operations")
            .WithTags("Administration - Live Operations Stream");

        ops.MapGet("/stream", async (
            HttpContext httpContext,
            ICurrentActorContext actorContext,
            IAdminOperationsRealtimeStream realtimeStream,
            CancellationToken cancellationToken) =>
        {
            if (!actorContext.IsAuthenticated || actorContext.ActorUserId is not { } staffId || staffId == Guid.Empty)
            {
                return Results.Unauthorized();
            }

            if (!actorContext.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin))
            {
                return Results.Forbid();
            }

            if (!realtimeStream.TrySubscribe(staffId, out var subscriptionId, out var reader))
            {
                httpContext.Response.Headers.RetryAfter = "5";
                return Results.Json(
                    ApiResponse.Fail(
                        "Administration.Operations.SseLimitExceeded",
                        "Too many active real-time operations stream connections for this staff member.",
                        traceId: EndpointResultMapper.ResolveTraceId(httpContext)),
                    statusCode: StatusCodes.Status429TooManyRequests);
            }

            httpContext.Response.Headers.ContentType = "text/event-stream; charset=utf-8";
            httpContext.Response.Headers.CacheControl = "no-cache, no-transform";
            httpContext.Response.Headers["X-Accel-Buffering"] = "no";

            try
            {
                await httpContext.Response.WriteAsync(": connected\n\n", cancellationToken);
                await httpContext.Response.Body.FlushAsync(cancellationToken);

                while (!cancellationToken.IsCancellationRequested)
                {
                    using var keepaliveCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                    keepaliveCts.CancelAfter(TimeSpan.FromSeconds(20));

                    try
                    {
                        var evt = await reader.ReadAsync(keepaliveCts.Token);
                        var payload = JsonSerializer.Serialize(evt, JsonOptions);
                        await httpContext.Response.WriteAsync(
                            $"event: queue_changed\ndata: {payload}\n\n",
                            cancellationToken);
                        await httpContext.Response.Body.FlushAsync(cancellationToken);
                    }
                    catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
                    {
                        await httpContext.Response.WriteAsync(": keepalive\n\n", cancellationToken);
                        await httpContext.Response.Body.FlushAsync(cancellationToken);
                    }
                }
            }
            catch (OperationCanceledException)
            {
                // Client disconnected normally.
            }
            finally
            {
                realtimeStream.Unsubscribe(subscriptionId);
            }

            return Results.Empty;
        })
        .WithName("StreamAdminOperationsQueueChanges")
        .WithSummary("Streams lightweight invalidation-only SSE events (queue_changed) for live AdminWeb queues.")
        .RequireAuthorization();

        return adminGroup;
    }
}
