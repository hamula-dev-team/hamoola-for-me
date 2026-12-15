using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Results;
using Microsoft.AspNetCore.Http;

namespace Hamoola.BuildingBlocks.Http;

/// <summary>
/// Converts application <see cref="Result"/> outcomes into localized HTTP <see cref="ApiResponse{T}"/> results.
/// </summary>
public static class ResultEndpointExtensions
{
    public static IResult ToHttpResult<T>(
        this Result<T> result,
        string successCode,
        ILocalizationCatalog localization)
    {
        if (result.IsSuccess)
        {
            var message = localization.Resolve(successCode, fallbackCode: "Common.Success");
            return Microsoft.AspNetCore.Http.Results.Ok(ApiResponse.Ok(successCode, message, result.Value));
        }

        return result.Error.ToErrorHttpResult(localization);
    }

    public static IResult ToErrorHttpResult(this Error error, ILocalizationCatalog localization)
    {
        var fallbackCode = error.Type switch
        {
            ErrorType.Validation => "Common.ValidationFailed",
            ErrorType.Unauthorized => "Common.Unauthorized",
            ErrorType.Forbidden => "Common.Forbidden",
            ErrorType.NotFound => "Common.NotFound",
            ErrorType.Conflict => "Common.Conflict",
            ErrorType.TooManyRequests => "Common.TooManyRequests",
            ErrorType.ServiceUnavailable => "Common.ServiceUnavailable",
            _ => "Common.UnexpectedError"
        };

        var statusCode = error.Type switch
        {
            ErrorType.Validation => StatusCodes.Status400BadRequest,
            ErrorType.Unauthorized => StatusCodes.Status401Unauthorized,
            ErrorType.Forbidden => StatusCodes.Status403Forbidden,
            ErrorType.NotFound => StatusCodes.Status404NotFound,
            ErrorType.Conflict => StatusCodes.Status409Conflict,
            ErrorType.TooManyRequests => StatusCodes.Status429TooManyRequests,
            ErrorType.ServiceUnavailable => StatusCodes.Status503ServiceUnavailable,
            _ => StatusCodes.Status500InternalServerError
        };

        var message = localization.Resolve(error.Code, error.Args, fallbackCode);
        return Microsoft.AspNetCore.Http.Results.Json(ApiResponse.Fail(error.Code, message), statusCode: statusCode);
    }
}
