namespace Hamoola.BuildingBlocks.Results;

/// <summary>
/// Semantic category of an expected business or validation failure.
/// </summary>
public enum ErrorType
{
    Validation = 0,
    NotFound = 1,
    Conflict = 2,
    Unauthorized = 3,
    Forbidden = 4,
    TooManyRequests = 5,
    ServiceUnavailable = 6,
    Unexpected = 7
}

/// <summary>
/// Represents a domain or application failure identified strictly by a deterministic localization key.
/// </summary>
public sealed record Error(
    string Code,
    ErrorType Type,
    IReadOnlyDictionary<string, object?>? Args = null)
{
    public static readonly Error None = new(string.Empty, ErrorType.Validation);

    public static Error Validation(string code, IReadOnlyDictionary<string, object?>? args = null)
        => new(code, ErrorType.Validation, args);

    public static Error NotFound(string code, IReadOnlyDictionary<string, object?>? args = null)
        => new(code, ErrorType.NotFound, args);

    public static Error Conflict(string code, IReadOnlyDictionary<string, object?>? args = null)
        => new(code, ErrorType.Conflict, args);

    public static Error Unauthorized(string code, IReadOnlyDictionary<string, object?>? args = null)
        => new(code, ErrorType.Unauthorized, args);

    public static Error Forbidden(string code, IReadOnlyDictionary<string, object?>? args = null)
        => new(code, ErrorType.Forbidden, args);

    public static Error TooManyRequests(string code, IReadOnlyDictionary<string, object?>? args = null)
        => new(code, ErrorType.TooManyRequests, args);

    public static Error ServiceUnavailable(string code, IReadOnlyDictionary<string, object?>? args = null)
        => new(code, ErrorType.ServiceUnavailable, args);

    public static Error Unexpected(string code, IReadOnlyDictionary<string, object?>? args = null)
        => new(code, ErrorType.Unexpected, args);
}
