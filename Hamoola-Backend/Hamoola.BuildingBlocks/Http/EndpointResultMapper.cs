using System.Diagnostics;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Results;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Localization;

namespace Hamoola.BuildingBlocks.Http;

/// <summary>
/// Translates <see cref="Result"/> and <see cref="Result{T}"/> outcomes into unified
/// <see cref="ApiResponse{T}"/> HTTP responses with localized messages and trace IDs.
/// </summary>
public static class EndpointResultMapper
{
    /// <summary>Maps a typed result to <c>200 OK</c> or the localized error status code.</summary>
    public static IResult ToOk<T>(
        Result<T> result,
        HttpContext httpContext,
        IStringLocalizer moduleLocalizer,
        IStringLocalizer<SharedResource> sharedLocalizer)
    {
        var traceId = ResolveTraceId(httpContext);
        if (result.IsSuccess)
        {
            return Microsoft.AspNetCore.Http.Results.Ok(
                ApiResponse<T>.Ok(result.Value!, traceId: traceId));
        }

        return ToError<T>(result.Error!, traceId, moduleLocalizer, sharedLocalizer);
    }

    /// <summary>Maps a void result to <c>200 OK</c> or the localized error status code.</summary>
    public static IResult ToOk(
        Result result,
        HttpContext httpContext,
        IStringLocalizer moduleLocalizer,
        IStringLocalizer<SharedResource> sharedLocalizer)
    {
        var traceId = ResolveTraceId(httpContext);
        if (result.IsSuccess)
        {
            return Microsoft.AspNetCore.Http.Results.Ok(
                ApiResponse<bool>.Ok(true, traceId: traceId));
        }

        return ToError<bool>(result.Error!, traceId, moduleLocalizer, sharedLocalizer);
    }

    /// <summary>Maps a creation result to <c>201 Created</c> or the localized error status code.</summary>
    public static IResult ToCreated<T>(
        Result<T> result,
        Func<T, string> locationFactory,
        HttpContext httpContext,
        IStringLocalizer moduleLocalizer,
        IStringLocalizer<SharedResource> sharedLocalizer)
    {
        var traceId = ResolveTraceId(httpContext);
        if (result.IsSuccess)
        {
            return Microsoft.AspNetCore.Http.Results.Created(
                locationFactory(result.Value!),
                ApiResponse<T>.Ok(result.Value!, traceId: traceId));
        }

        return ToError<T>(result.Error!, traceId, moduleLocalizer, sharedLocalizer);
    }

    /// <summary>Resolves the request trace identifier consistently for success and failure responses.</summary>
    public static string ResolveTraceId(HttpContext httpContext)
        => Activity.Current?.Id ?? httpContext.TraceIdentifier;

    private static IResult ToError<T>(
        DomainError error,
        string traceId,
        IStringLocalizer moduleLocalizer,
        IStringLocalizer<SharedResource> sharedLocalizer)
    {
        var message = ResolveText(error.Code, error.Args, moduleLocalizer, sharedLocalizer);
        var validationErrors = LocalizeFieldErrors(error.FieldErrors, moduleLocalizer, sharedLocalizer);

        var payload = ApiResponse<T>.Fail(error.Code, message, validationErrors, traceId);
        return Microsoft.AspNetCore.Http.Results.Json(payload, statusCode: (int)error.Kind);
    }

    private static IReadOnlyDictionary<string, string[]>? LocalizeFieldErrors(
        IReadOnlyDictionary<string, string[]>? fieldErrors,
        IStringLocalizer moduleLocalizer,
        IStringLocalizer<SharedResource> sharedLocalizer)
    {
        if (fieldErrors is null || fieldErrors.Count == 0)
        {
            return null;
        }

        var localized = new Dictionary<string, string[]>(fieldErrors.Count, StringComparer.OrdinalIgnoreCase);
        foreach (var (field, keys) in fieldErrors)
        {
            localized[field] = keys
                .Select(k => ResolveText(k, [], moduleLocalizer, sharedLocalizer))
                .ToArray();
        }

        return localized;
    }

    private static string ResolveText(
        string key,
        object[] args,
        IStringLocalizer moduleLocalizer,
        IStringLocalizer<SharedResource> sharedLocalizer)
    {
        var moduleEntry = args.Length > 0 ? moduleLocalizer[key, args] : moduleLocalizer[key];
        if (!moduleEntry.ResourceNotFound)
        {
            return moduleEntry.Value;
        }

        var sharedEntry = args.Length > 0 ? sharedLocalizer[key, args] : sharedLocalizer[key];
        return sharedEntry.Value;
    }
}
