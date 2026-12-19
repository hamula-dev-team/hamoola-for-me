namespace Hamoola.BuildingBlocks.Contracts;

/// <summary>Unified HTTP response envelope shared across all Hamoola API endpoints.</summary>
/// <typeparam name="T">Payload type carried in <see cref="Data"/> on success.</typeparam>
public sealed record ApiResponse<T>(
    bool Success,
    T? Data,
    string? Code = null,
    string? Message = null,
    IReadOnlyDictionary<string, string[]>? ValidationErrors = null,
    object? Meta = null,
    string? TraceId = null)
{
    /// <summary>Creates a successful API response envelope.</summary>
    public static ApiResponse<T> Ok(
        T data,
        string? message = null,
        object? meta = null,
        string? traceId = null)
        => new(true, data, null, message, null, meta, traceId);

    /// <summary>Creates a standardized error response envelope.</summary>
    public static ApiResponse<T> Fail(
        string code,
        string message,
        IReadOnlyDictionary<string, string[]>? validationErrors = null,
        string? traceId = null)
        => new(false, default, code, message, validationErrors, null, traceId);
}
