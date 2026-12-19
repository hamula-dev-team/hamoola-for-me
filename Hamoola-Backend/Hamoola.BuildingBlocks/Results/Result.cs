namespace Hamoola.BuildingBlocks.Results;

/// <summary>Maps domain/application error categories directly to HTTP status codes.</summary>
public enum ErrorKind
{
    Validation = 400,
    Unauthorized = 401,
    Forbidden = 403,
    NotFound = 404,
    Conflict = 409,
    Unprocessable = 422,
}

/// <summary>
/// Structured domain or application failure carrying only deterministic localization keys and format arguments.
/// User-facing Arabic/English copy is resolved at the API boundary via .resx resources.
/// </summary>
public sealed record DomainError(
    string Code,
    ErrorKind Kind = ErrorKind.Unprocessable,
    IReadOnlyDictionary<string, string[]>? FieldErrors = null,
    params object[] Args);

/// <summary>Non-generic operation outcome representing success or a structured <see cref="DomainError"/>.</summary>
public sealed class Result
{
    private Result(bool isSuccess, DomainError? error)
    {
        IsSuccess = isSuccess;
        Error = error;
    }

    public bool IsSuccess { get; }
    public bool IsFailure => !IsSuccess;
    public DomainError? Error { get; }

    public static Result Success() => new(true, null);
    public static Result Failure(DomainError error) => new(false, error);
}

/// <summary>Generic operation outcome carrying a typed value on success or a <see cref="DomainError"/> on failure.</summary>
public sealed class Result<T>
{
    private Result(bool isSuccess, T? value, DomainError? error)
    {
        IsSuccess = isSuccess;
        Value = value;
        Error = error;
    }

    public bool IsSuccess { get; }
    public bool IsFailure => !IsSuccess;
    public T? Value { get; }
    public DomainError? Error { get; }

    public static Result<T> Success(T value) => new(true, value, null);
    public static Result<T> Failure(DomainError error) => new(false, default, error);
}
