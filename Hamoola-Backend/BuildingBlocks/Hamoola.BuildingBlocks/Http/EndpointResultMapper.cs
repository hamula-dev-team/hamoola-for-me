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
                ApiResponse<T>.Ok(result.Value, traceId: traceId));
        }

        return ToError<T>(result.Error, traceId, moduleLocalizer, sharedLocalizer);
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

        return ToError<bool>(result.Error, traceId, moduleLocalizer, sharedLocalizer);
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
                locationFactory(result.Value),
                ApiResponse<T>.Ok(result.Value, traceId: traceId));
        }

        return ToError<T>(result.Error, traceId, moduleLocalizer, sharedLocalizer);
    }

    /// <summary>
    /// Converts a <see cref="Result{T}"/> into a localized HTTP <see cref="IResult"/> using <typeparamref name="TResource"/> and <see cref="SharedResource"/>.
    /// </summary>
    public static IResult ToHttpResult<TValue, TResource>(
        this Result<TValue> result,
        string successCode,
        IStringLocalizer<TResource> localizer,
        IStringLocalizer<SharedResource> sharedLocalizer,
        HttpContext? httpContext = null,
        object? meta = null)
    {
        var traceId = ResolveTraceId(httpContext);
        if (result.IsSuccess)
        {
            var message = ResolveText(localizer, sharedLocalizer, successCode, null, "Common.Success");
            return Microsoft.AspNetCore.Http.Results.Ok(
                ApiResponse<TValue>.Ok(result.Value, message, meta, traceId, successCode));
        }

        return result.Error.ToErrorHttpResult(localizer, sharedLocalizer, traceId);
    }

    /// <summary>
    /// Converts an untyped <see cref="Result"/> into a localized HTTP <see cref="IResult"/> using <typeparamref name="TResource"/> and <see cref="SharedResource"/>.
    /// </summary>
    public static IResult ToHttpResult<TResource>(
        this Result result,
        string successCode,
        IStringLocalizer<TResource> localizer,
        IStringLocalizer<SharedResource> sharedLocalizer,
        HttpContext? httpContext = null,
        object? meta = null)
    {
        var traceId = ResolveTraceId(httpContext);
        if (result.IsSuccess)
        {
            var message = ResolveText(localizer, sharedLocalizer, successCode, null, "Common.Success");
            return Microsoft.AspNetCore.Http.Results.Ok(
                ApiResponse.Ok<object?>(null, message, meta, traceId, successCode));
        }

        return result.Error.ToErrorHttpResult(localizer, sharedLocalizer, traceId);
    }

    /// <summary>
    /// Converts a <see cref="DomainError"/> into a localized HTTP error envelope carrying status code, localized text, field errors, and trace ID.
    /// </summary>
    public static IResult ToErrorHttpResult<TResource>(
        this DomainError error,
        IStringLocalizer<TResource> localizer,
        IStringLocalizer<SharedResource> sharedLocalizer,
        HttpContext? httpContext = null)
        => error.ToErrorHttpResult(localizer, sharedLocalizer, ResolveTraceId(httpContext));

    internal static IResult ToErrorHttpResult<TResource>(
        this DomainError error,
        IStringLocalizer<TResource> localizer,
        IStringLocalizer<SharedResource> sharedLocalizer,
        string? traceId)
    {
        var fallbackCode = ResolveFallbackCode(error.Kind);
        var statusCode = (int)error.Kind;
        var message = ResolveText(localizer, sharedLocalizer, error.Code, error.Args, fallbackCode);

        IReadOnlyDictionary<string, string[]>? validationErrors = null;
        if (error.FieldErrors is { Count: > 0 })
        {
            var resolvedFields = new Dictionary<string, string[]>(error.FieldErrors.Count, StringComparer.Ordinal);
            foreach (var (field, keys) in error.FieldErrors)
            {
                resolvedFields[field] = keys
                    .Select(key => ResolveText(localizer, sharedLocalizer, key, null, key))
                    .ToArray();
            }

            validationErrors = resolvedFields;
        }

        return Microsoft.AspNetCore.Http.Results.Json(
            ApiResponse.Fail(error.Code, message, validationErrors, traceId),
            statusCode: statusCode);
    }

    /// <summary>
    /// Resolves a localization key cleanly from module resources first, then <see cref="SharedResource"/>, then <paramref name="fallbackCode"/>.
    /// </summary>
    public static string ResolveText<TResource>(
        IStringLocalizer<TResource> localizer,
        IStringLocalizer<SharedResource> sharedLocalizer,
        string code,
        object[]? args = null,
        string? fallbackCode = null)
    {
        var hasArgs = args is { Length: > 0 };
        var localized = hasArgs ? localizer[code, args!] : localizer[code];
        if (!localized.ResourceNotFound)
        {
            return localized.Value;
        }

        var shared = hasArgs ? sharedLocalizer[code, args!] : sharedLocalizer[code];
        if (!shared.ResourceNotFound)
        {
            return shared.Value;
        }

        if (!string.IsNullOrWhiteSpace(fallbackCode) && !string.Equals(fallbackCode, code, StringComparison.Ordinal))
        {
            var fallback = sharedLocalizer[fallbackCode];
            if (!fallback.ResourceNotFound)
            {
                return fallback.Value;
            }
        }

        return code;
    }

    /// <summary>Resolves the active distributed trace identifier or HTTP request identifier when available.</summary>
    public static string? ResolveTraceId(HttpContext? httpContext)
        => Activity.Current?.Id ?? httpContext?.TraceIdentifier;

    private static IResult ToError<T>(
        DomainError error,
        string? traceId,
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

    private static string ResolveFallbackCode(ErrorKind kind) => kind switch
    {
        ErrorKind.Validation => "Common.ValidationFailed",
        ErrorKind.Unauthorized => "Common.Auth.Unauthorized",
        ErrorKind.Forbidden => "Common.Auth.Forbidden",
        ErrorKind.NotFound => "Common.NotFound",
        ErrorKind.Conflict => "Common.Conflict",
        ErrorKind.TooManyRequests => "Common.TooManyRequests",
        ErrorKind.ServiceUnavailable => "Common.ServiceUnavailable",
        ErrorKind.Unexpected => "Common.UnexpectedError",
        _ => "Common.ValidationFailed"
    };
}
