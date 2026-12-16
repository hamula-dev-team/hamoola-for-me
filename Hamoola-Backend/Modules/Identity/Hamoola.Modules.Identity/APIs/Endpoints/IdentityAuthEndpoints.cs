using System.IdentityModel.Tokens.Jwt;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Security;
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

        group.MapPost("/set-password", async (
            SetPasswordCommand command,
            SetPasswordHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthSetPasswordSuccess, localization);
        });

        group.MapPost("/login", async (
            LoginCommand command,
            LoginHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthLoginSuccess, localization);
        });

        group.MapGet("/me", async (
            HttpContext httpContext,
            GetCurrentUserHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var sub = httpContext.User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
            _ = Guid.TryParse(sub, out var userId);
            var result = await handler.HandleAsync(userId, cancellationToken);
            return result.ToHttpResult(IdentityErrors.AuthMeSuccess, localization);
        }).RequireAuthorization(HamoolaAuthConstants.PolicyExternalUser);
    }
}
