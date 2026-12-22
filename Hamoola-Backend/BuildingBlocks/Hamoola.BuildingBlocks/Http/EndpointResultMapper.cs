using System.Diagnostics;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Results;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Localization;

namespace Hamoola.BuildingBlocks.Http;

/// <summary>
/// Maps application <see cref="Result"/> and <see cref="DomainError"/> outcomes to localized <see cref="ApiResponse{T}"/> HTTP responses.
/// </summary>
public static class EndpointResultMapper
{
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

    /// <summary>Resolves the active distributed trace identifier or HTTP request identifier.</summary>
    public static string? ResolveTraceId(HttpContext? httpContext)
        => Activity.Current?.Id ?? httpContext?.TraceIdentifier;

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
