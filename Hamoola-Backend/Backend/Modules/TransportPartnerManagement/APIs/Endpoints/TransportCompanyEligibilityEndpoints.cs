using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.TransportPartnerManagement.APIs.Endpoints;

public static class TransportCompanyEligibilityEndpoints
{
    public static IEndpointRouteBuilder MapTransportCompanyEligibilityEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/user-management/transport-companies/me/eligibility")
            .RequireAuthorization()
            .WithTags("User Management — TransportCompany Operational Eligibility");

        group.MapGet("", async (
            ClaimsPrincipal user,
            ITransportCompanyOperationalEligibilityService service,
            CancellationToken cancellationToken) =>
        {
            if (!TryGetUserId(user, out var userId)) return Results.Unauthorized();
            var result = await service.EvaluateMyEligibilityAsync(userId, cancellationToken);
            if (result.Succeeded)
            {
                return Results.Json(ApiResponse<TransportCompanyOperationalEligibilityDto>.Ok(result.Value!, "Operational eligibility evaluated successfully."), statusCode: result.StatusCode);
            }

            return Results.Json(
                ApiResponse<object>.Fail(result.ErrorMessage ?? "Operation failed.", result.ErrorCode is null ? null : [result.ErrorCode]),
                statusCode: result.StatusCode);
        });

        return app;
    }

    private static bool TryGetUserId(ClaimsPrincipal principal, out Guid userId)
    {
        var raw = principal.FindFirstValue(ClaimTypes.NameIdentifier) ?? principal.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }
}

