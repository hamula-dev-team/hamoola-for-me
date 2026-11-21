
namespace Hamoola.BuildingBlocks.Responses;

public record ApiResponse<T>(
    bool Succeeded,
    string Message,
    T? Data,
    IReadOnlyList<string> Errors)
{
    public static ApiResponse<T> Ok(T data, string message)
    {
        return new ApiResponse<T>(
            true,
            message,
            data,
            Array.Empty<string>());
    }

    public static ApiResponse<T> Fail(
        string message,
        IReadOnlyList<string>? errors = null)
    {
        return new ApiResponse<T>(
            false,
            message,
            default,
            errors ?? Array.Empty<string>());
    }
}
