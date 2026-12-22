namespace Hamoola.BuildingBlocks.Contracts;

/// <summary>
/// Unified HTTP API response envelope carrying outcome flags, typed payload, status code key, localized message, field validation errors, metadata, and distributed trace identifier.
/// </summary>
public sealed record ApiResponse<T>(
    bool Success,
    T? Data,
    string? Code,
    string? Message,
    IReadOnlyDictionary<string, string[]>? ValidationErrors = null,
    object? Meta = null,
    string? TraceId = null)
{
    /// <summary>
    /// Creates a successful <see cref="ApiResponse{T}"/> envelope.
    /// </summary>
    public static ApiResponse<T> Ok(
        T data,
        string? message = null,
        object? meta = null,
        string? traceId = null,
        string? code = null)
        => new(true, data, code, message, null, meta, traceId);

    /// <summary>
    /// Creates a failed <see cref="ApiResponse{T}"/> envelope.
    /// </summary>
    public static ApiResponse<T> Fail(
        string code,
        string message,
        IReadOnlyDictionary<string, string[]>? validationErrors = null,
        string? traceId = null)
        => new(false, default, code, message, validationErrors, null, traceId);
}

/// <summary>
/// Non-generic static factory helpers for <see cref="ApiResponse{T}"/>.
/// </summary>
public static class ApiResponse
{
    /// <summary>
    /// Creates a successful response envelope carrying <paramref name="data"/>.
    /// </summary>
    public static ApiResponse<T> Ok<T>(
        T data,
        string? message = null,
        object? meta = null,
        string? traceId = null,
        string? code = null)
        => ApiResponse<T>.Ok(data, message, meta, traceId, code);

    /// <summary>
    /// Creates a failed untyped response envelope.
    /// </summary>
    public static ApiResponse<object?> Fail(
        string code,
        string message,
        IReadOnlyDictionary<string, string[]>? validationErrors = null,
        string? traceId = null)
        => ApiResponse<object?>.Fail(code, message, validationErrors, traceId);
}
