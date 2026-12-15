using System.Text.Json.Serialization;

namespace Hamoola.BuildingBlocks.Contracts;

/// <summary>
/// Unified HTTP API response envelope carrying both a deterministic hierarchical code and localized message.
/// </summary>
public sealed record ApiResponse<T>(
    bool Success,
    string Code,
    string Message,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] T? Data = default,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<ApiFieldError>? Errors = null);

/// <summary>
/// Represents a localized field-level validation error entry.
/// </summary>
public sealed record ApiFieldError(string Field, string Code, string Message);

/// <summary>
/// Factory helpers for creating <see cref="ApiResponse{T}"/> instances.
/// </summary>
public static class ApiResponse
{
    public static ApiResponse<T> Ok<T>(string code, string message, T data)
        => new(true, code, message, data);

    public static ApiResponse<object?> Fail(string code, string message, IReadOnlyList<ApiFieldError>? errors = null)
        => new(false, code, message, null, errors is { Count: > 0 } ? errors : null);
}
