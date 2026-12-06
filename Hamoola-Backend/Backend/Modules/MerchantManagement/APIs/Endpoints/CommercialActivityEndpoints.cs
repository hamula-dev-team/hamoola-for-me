using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.MerchantManagement.Application.Features.Commercial;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.MerchantManagement.APIs.Endpoints;

public static class CommercialActivityEndpoints
{
    public static IEndpointRouteBuilder MapCommercialActivityEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/user-management/commercial-activities", async (
                ICommercialActivityCatalogService service,
                CancellationToken cancellationToken) =>
            {
                var items = await service.GetEligibleActivitiesAsync(cancellationToken);
                return Results.Ok(ApiResponse<IReadOnlyList<CommercialActivityDto>>.Ok(items, "Eligible commercial activities retrieved."));
            })
            .WithName("GetEligibleCommercialActivities")
            .WithTags("User Management — Commercial Activities")
            .WithSummary("Get active eligible transport, shipping, and logistics commercial activities");

        var adminGroup = endpoints.MapGroup("/api/user-management/admin/commercial-activities")
            .RequireAuthorization()
            .WithTags("User Management — Commercial Activities (Admin)");

        adminGroup.MapGet("", async (
                ClaimsPrincipal principal,
                ICommercialActivityCatalogService service,
                CancellationToken cancellationToken) =>
            {
                if (!IsAdminOrReviewer(principal)) return Results.Forbid();
                var items = await service.GetAllAsync(cancellationToken);
                return Results.Ok(ApiResponse<IReadOnlyList<CommercialActivityDto>>.Ok(items, "All commercial activities retrieved."));
            })
            .WithName("GetAllCommercialActivities");

        adminGroup.MapPost("", async (
                [FromBody] CreateCommercialActivityRequest request,
                ClaimsPrincipal principal,
                ICommercialActivityCatalogService service,
                CancellationToken cancellationToken) =>
            {
                if (!IsAdmin(principal)) return Results.Forbid();
                try
                {
                    var created = await service.CreateAsync(request, cancellationToken);
                    return Results.Created($"/api/user-management/commercial-activities/{created.Id}",
                        ApiResponse<CommercialActivityDto>.Ok(created, "Commercial activity created."));
                }
                catch (ArgumentException ex)
                {
                    return Results.BadRequest(ApiResponse<object>.Fail(ex.Message, ["INVALID_ACTIVITY"]));
                }
                catch (InvalidOperationException ex)
                {
                    return Results.Conflict(ApiResponse<object>.Fail(ex.Message, ["DUPLICATE_ACTIVITY_CODE"]));
                }
            })
            .WithName("CreateCommercialActivity");

        adminGroup.MapPut("/{id:guid}", async (
                Guid id,
                [FromBody] UpdateCommercialActivityRequest request,
                ClaimsPrincipal principal,
                ICommercialActivityCatalogService service,
                CancellationToken cancellationToken) =>
            {
                if (!IsAdmin(principal)) return Results.Forbid();
                try
                {
                    var updated = await service.UpdateAsync(id, request, cancellationToken);
                    return updated is null
                        ? Results.NotFound(ApiResponse<object>.Fail("Commercial activity not found.", ["NOT_FOUND"]))
                        : Results.Ok(ApiResponse<CommercialActivityDto>.Ok(updated, "Commercial activity updated."));
                }
                catch (ArgumentException ex)
                {
                    return Results.BadRequest(ApiResponse<object>.Fail(ex.Message, ["INVALID_ACTIVITY"]));
                }
            })
            .WithName("UpdateCommercialActivity");

        return endpoints;
    }

    private static bool IsAdmin(ClaimsPrincipal principal) =>
        principal.IsInRole("Admin") ||
        principal.IsInRole("SuperAdmin") ||
        principal.HasClaim("role", "Admin") ||
        principal.HasClaim("role", "SuperAdmin");

    private static bool IsAdminOrReviewer(ClaimsPrincipal principal) =>
        IsAdmin(principal) ||
        principal.IsInRole("VerificationReviewer") ||
        principal.HasClaim("role", "VerificationReviewer");
}
