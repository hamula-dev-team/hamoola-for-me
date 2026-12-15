using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.Modules.Identity.Application.Features.Auth;
using Hamoola.Modules.Identity.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.Modules.Identity.APIs.Endpoints;

internal static class IdentityAuthEndpoints
{
    public static void MapIdentityAuthRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/identity/auth")
            .WithTags("Identity - Auth");

        group.MapPost("/register", async (
            StartRegistrationCommand command,
            StartRegistrationHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(IdentityErrors.RegistrationStartSuccess, localization);
        });

        group.MapPost("/resend-otp", async (
            ResendOtpCommand command,
            ResendOtpHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(IdentityErrors.OtpResendSuccess, localization);
        });

        group.MapPost("/verify-otp", async (
            VerifyOtpCommand command,
            VerifyOtpHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(IdentityErrors.OtpVerifySuccess, localization);
        });
    }
}
