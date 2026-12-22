namespace Hamoola.BuildingBlocks.Results;

/// <summary>
/// Represents the outcome of an operation without a return payload.
/// </summary>
public class Result
{
    protected Result(bool isSuccess, DomainError error)
    {
        if (isSuccess && error != DomainError.None)
        {
            throw new InvalidOperationException("A successful result cannot contain an error.");
        }

        if (!isSuccess && error == DomainError.None)
        {
            throw new InvalidOperationException("A failed result must specify an error.");
        }

        IsSuccess = isSuccess;
        Error = error;
    }

    /// <summary>Indicates whether the operation succeeded.</summary>
    public bool IsSuccess { get; }

    /// <summary>Indicates whether the operation failed.</summary>
    public bool IsFailure => !IsSuccess;

    /// <summary>The domain error carried on failure, or <see cref="DomainError.None"/> on success.</summary>
    public DomainError Error { get; }

    /// <summary>Creates a successful untyped result.</summary>
    public static Result Success() => new(true, DomainError.None);

    /// <summary>Creates a failed untyped result carrying <paramref name="error"/>.</summary>
    public static Result Failure(DomainError error) => new(false, error);

    /// <summary>Creates a successful typed result carrying <paramref name="value"/>.</summary>
    public static Result<TValue> Success<TValue>(TValue value) => new(value, true, DomainError.None);

    /// <summary>Creates a failed typed result carrying <paramref name="error"/>.</summary>
    public static Result<TValue> Failure<TValue>(DomainError error) => new(default, false, error);
}

/// <summary>
/// Represents the outcome of an operation carrying a typed return payload.
/// </summary>
public sealed class Result<TValue> : Result
{
    private readonly TValue? _value;

    internal Result(TValue? value, bool isSuccess, DomainError error)
        : base(isSuccess, error)
    {
        _value = value;
    }

    /// <summary>The typed payload returned on success.</summary>
    public TValue Value => IsSuccess
        ? _value!
        : throw new InvalidOperationException("Cannot access Value on a failed result.");
}
