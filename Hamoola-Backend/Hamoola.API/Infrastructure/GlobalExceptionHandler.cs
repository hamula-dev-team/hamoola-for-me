using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.Extensions.Localization;

namespace Hamoola.API.Infrastructure;

/// <summary>
/// Captures unhandled exceptions centrally and returns a localized <see cref="ApiResponse{T}"/> failure envelope with distributed trace ID.
/// </summary>
internal sealed class GlobalExceptionHandler(
    ILogger<GlobalExceptionHandler> logger,
    IStringLocalizer<SharedResource> sharedLocalizer) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var traceId = EndpointResultMapper.ResolveTraceId(httpContext);
        logger.LogError(
            exception,
            "Unhandled exception while executing {Method} {Path}. TraceId={TraceId}",
            httpContext.Request.Method,
            httpContext.Request.Path.Value,
            traceId);

        if (httpContext.Response.HasStarted)
        {
            return false;
        }

        const string code = "Common.UnexpectedError";
        var localized = sharedLocalizer[code];
        var message = localized.ResourceNotFound ? code : localized.Value;

        httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await httpContext.Response.WriteAsJsonAsync(
            ApiResponse.Fail(code, message, traceId: traceId),
            cancellationToken: cancellationToken);

        return true;
    }
}
