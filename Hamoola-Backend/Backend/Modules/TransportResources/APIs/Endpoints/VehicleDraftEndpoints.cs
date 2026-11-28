using System.Security.Claims;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.TransportResources.Application.DTOs;
using Hamoola.TransportResources.Application.Interfaces;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;

namespace Hamoola.TransportResources.APIs.Endpoints;

public static class VehicleDraftEndpoints
{
    public static IEndpointRouteBuilder MapVehicleDraftEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/transport-resources/drivers/me")
            .RequireAuthorization()
            .WithTags("Driver Vehicles & Drafts");

        group.MapGet("/vehicles", async (
            ClaimsPrincipal user,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var profileId = GetUserId(user);
            var result = await service.GetDriverVehiclesAsync(profileId, cancellationToken);
            return ToActionResult(result, "Driver vehicles retrieved.");
        });

        group.MapGet("/vehicle-drafts", async (
            ClaimsPrincipal user,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var profileId = GetUserId(user);
            var result = await service.GetDriverDraftsAsync(profileId, cancellationToken);
            return ToActionResult(result, "Driver vehicle drafts retrieved.");
        });

        group.MapPost("/vehicle-drafts", async (
            ClaimsPrincipal user,
            [FromBody] CreateVehicleDraftRequest request,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var userId = GetUserId(user);
            var result = await service.CreateDraftAsync(userId, userId, request, cancellationToken);
            return ToActionResult(result, "Vehicle draft created.");
        });

        group.MapPut("/vehicle-drafts/{draftId:guid}", async (
            ClaimsPrincipal user,
            [FromRoute] Guid draftId,
            [FromBody] UpdateVehicleDraftRequest request,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var profileId = GetUserId(user);
            var result = await service.SaveDraftAsync(profileId, draftId, request, cancellationToken);
            return ToActionResult(result, "Vehicle draft saved.");
        });

        group.MapGet("/vehicle-drafts/{draftId:guid}/readiness", async (
            ClaimsPrincipal user,
            [FromRoute] Guid draftId,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var profileId = GetUserId(user);
            var result = await service.GetReadinessAsync(profileId, draftId, cancellationToken);
            return ToActionResult(result, "Vehicle draft readiness evaluated.");
        });

        group.MapPost("/vehicle-drafts/{draftId:guid}/documents", async (
            ClaimsPrincipal user,
            [FromRoute] Guid draftId,
            [FromForm] string documentType,
            [FromForm] int? expectedEditVersion,
            IFormFile file,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            if (file is null || file.Length == 0)
            {
                return Results.BadRequest(ApiResponse<object>.Fail("A non-empty file is required."));
            }

            var profileId = GetUserId(user);
            await using var stream = file.OpenReadStream();
            var result = await service.UploadDocumentAsync(
                profileId,
                draftId,
                documentType,
                file.FileName,
                file.ContentType,
                stream,
                expectedEditVersion,
                cancellationToken);
            return ToActionResult(result, "Vehicle document uploaded.");
        }).DisableAntiforgery();

        group.MapPost("/vehicle-drafts/{draftId:guid}/submit", async (
            ClaimsPrincipal user,
            [FromRoute] Guid draftId,
            [FromBody] SubmitVehicleDraftRequest request,
            IVehicleDraftService service,
            CancellationToken cancellationToken) =>
        {
            var profileId = GetUserId(user);
            var result = await service.SubmitDraftAsync(profileId, draftId, request, cancellationToken);
            return ToActionResult(result, "Vehicle draft submitted for review.");
        });

        return app;
    }

    private static Guid GetUserId(ClaimsPrincipal user)
    {
        var raw = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        return Guid.TryParse(raw, out var id) ? id : Guid.Empty;
    }

    private static IResult ToActionResult<T>(VehicleOperationResult<T> result, string successMessage)
    {
        if (result.Succeeded)
        {
            return Results.Json(ApiResponse<T>.Ok(result.Value!, successMessage), statusCode: result.StatusCode);
        }

        return Results.Json(ApiResponse<object>.Fail(result.ErrorMessage ?? "Operation failed."), statusCode: result.StatusCode);
    }
}

