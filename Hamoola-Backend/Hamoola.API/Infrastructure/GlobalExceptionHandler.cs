using System.Diagnostics;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Resources;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.Extensions.Localization;

namespace Hamoola.API.Infrastructure;

/// <summary>
/// Catches unhandled exceptions globally and translates them into a safe, localized
/// <see cref="ApiResponse{T}"/> payload with an HTTP 500 status code and trace identifier.
/// </summary>
internal sealed class GlobalExceptionHandler(
    IStringLocalizer<SharedResource> sharedLocalizer,
    ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var traceId = Activity.Current?.Id ?? httpContext.TraceIdentifier;
        logger.LogError(
            exception,
            "Unhandled exception on {Method} {Path}. TraceId={TraceId}",
            httpContext.Request.Method,
            httpContext.Request.Path,
            traceId);

        const string code = "Common.UnexpectedError";
        var message = sharedLocalizer[code].Value;

        httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await httpContext.Response.WriteAsJsonAsync(
            ApiResponse<object>.Fail(code, message, traceId: traceId),
            cancellationToken);

        return true;
    }
}
