using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Administration.Application.Features.Auth;
using Hamoola.Modules.Administration.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.Modules.Administration.APIs.Endpoints;

internal static class AdminAuthEndpoints
{
    public static void MapAdministrationAuthRoutes(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/administration/auth")
            .WithTags("Administration - Auth");

        group.MapPost("/login", async (
            AdminLoginCommand command,
            AdminLoginHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.HandleAsync(command, cancellationToken);
            return result.ToHttpResult(AdministrationErrors.AuthLoginSuccess, localization);
        }).AllowAnonymous();

        group.MapGet("/me", async (
            HttpContext httpContext,
            GetCurrentAdminStaffHandler handler,
            ILocalizationCatalog localization,
            CancellationToken cancellationToken) =>
        {
            var sub = httpContext.User.FindFirst(HamoolaAuthConstants.SubjectClaim)?.Value;
            _ = Guid.TryParse(sub, out var staffId);
            var result = await handler.HandleAsync(staffId, cancellationToken);
            return result.ToHttpResult(AdministrationErrors.AuthMeSuccess, localization);
        }).RequireAuthorization(HamoolaAuthConstants.PolicyAdminStaff);
    }
}
