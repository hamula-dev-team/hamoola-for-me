namespace Hamoola.BuildingBlocks.Results;

/// <summary>
/// Semantic HTTP category of an expected business, authorization, validation, or concurrency failure.
/// </summary>
public enum ErrorKind
{
    /// <summary>HTTP 400 Bad Request — malformed request payload or input validation failure.</summary>
    Validation = 400,

    /// <summary>HTTP 401 Unauthorized — authentication required or credentials invalid.</summary>
    Unauthorized = 401,

    /// <summary>HTTP 403 Forbidden — authenticated actor lacks role or operational clearance.</summary>
    Forbidden = 403,

    /// <summary>HTTP 404 Not Found — requested resource does not exist.</summary>
    NotFound = 404,

    /// <summary>HTTP 409 Conflict — state conflict or optimistic concurrency token mismatch.</summary>
    Conflict = 409,

    /// <summary>HTTP 422 Unprocessable Entity — domain invariant violation.</summary>
    Unprocessable = 422,

    /// <summary>HTTP 429 Too Many Requests — rate-limit or resend cooldown exceeded.</summary>
    TooManyRequests = 429,

    /// <summary>HTTP 503 Service Unavailable — downstream delivery provider unavailable.</summary>
    ServiceUnavailable = 503,

    /// <summary>HTTP 500 Internal Server Error — unexpected unrecoverable error.</summary>
    Unexpected = 500
}

/// <summary>
/// Structured domain or application failure carrying only deterministic localization keys and format arguments.
/// User-facing Arabic/English copy is resolved at the API boundary via .resx resources.
/// </summary>
public sealed record DomainError(
    string Code,
    ErrorKind Kind = ErrorKind.Unprocessable,
    IReadOnlyDictionary<string, string[]>? FieldErrors = null,
    params object[] Args)
{
    /// <summary>Represents the absence of an error on successful outcomes.</summary>
    public static readonly DomainError None = new(string.Empty, ErrorKind.Validation);

    /// <summary>Creates an HTTP 400 validation error.</summary>
    public static DomainError Validation(string code, params object[] args)
        => new(code, ErrorKind.Validation, null, args);

    /// <summary>Creates an HTTP 400 validation error carrying field-level localization keys.</summary>
    public static DomainError ValidationWithFields(
        string code,
        IReadOnlyDictionary<string, string[]> fieldErrors,
        params object[] args)
        => new(code, ErrorKind.Validation, fieldErrors, args);

    /// <summary>Creates an HTTP 401 unauthorized error.</summary>
    public static DomainError Unauthorized(string code, params object[] args)
        => new(code, ErrorKind.Unauthorized, null, args);

    /// <summary>Creates an HTTP 403 forbidden error.</summary>
    public static DomainError Forbidden(string code, params object[] args)
        => new(code, ErrorKind.Forbidden, null, args);

    /// <summary>Creates an HTTP 404 not-found error.</summary>
    public static DomainError NotFound(string code, params object[] args)
        => new(code, ErrorKind.NotFound, null, args);

    /// <summary>Creates an HTTP 409 conflict error.</summary>
    public static DomainError Conflict(string code, params object[] args)
        => new(code, ErrorKind.Conflict, null, args);

    /// <summary>Creates an HTTP 422 unprocessable entity error.</summary>
    public static DomainError Unprocessable(string code, params object[] args)
        => new(code, ErrorKind.Unprocessable, null, args);

    /// <summary>Creates an HTTP 429 rate-limit error.</summary>
    public static DomainError TooManyRequests(string code, params object[] args)
        => new(code, ErrorKind.TooManyRequests, null, args);

    /// <summary>Creates an HTTP 503 service-unavailable error.</summary>
    public static DomainError ServiceUnavailable(string code, params object[] args)
        => new(code, ErrorKind.ServiceUnavailable, null, args);

    /// <summary>Creates an HTTP 500 unexpected error.</summary>
    public static DomainError Unexpected(string code, params object[] args)
        => new(code, ErrorKind.Unexpected, null, args);
}
