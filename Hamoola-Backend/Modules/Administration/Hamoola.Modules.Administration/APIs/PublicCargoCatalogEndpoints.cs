using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Sync;
using Hamoola.Modules.Administration.Application.Features.Geography.Suggestions;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>Public read-only delta synchronization and shipper suggestion endpoints for Cargo catalogs.</summary>
internal static class PublicCargoCatalogEndpoints
{
    public static IEndpointRouteBuilder MapPublicCargoCatalogEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/public/catalogs/cargo")
            .WithTags("Public - Catalog Sync");

        group.MapGet("/sync", async (
            long? cargoVersion,
            long? unitsVersion,
            long? packagingVersion,
            long? documentsVersion,
            long? itemTypesVersion,
            PublicCargoCatalogSyncService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.SyncAsync(
                    cargoVersion ?? 0,
                    unitsVersion ?? 0,
                    packagingVersion ?? 0,
                    documentsVersion ?? 0,
                    ct,
                    itemTypesVersion ?? 0),
                http,
                loc,
                shared))
            .WithName("SyncPublicCargoCatalogs")
            .WithSummary("Delta synchronization endpoint returning active Cargo Categories, Sub-Item Types, Units, Packaging & Document Types when client versions lag.")
            .Produces<ApiResponse<PublicCargoCatalogSyncResponse>>(StatusCodes.Status200OK);

        var suggestions = endpoints.MapGroup("/api/v1/catalogs/cargo-item-suggestions")
            .WithTags("Catalogs - Cargo Item Suggestions");

        suggestions.MapGet("/check-duplicate", async (
            Guid cargoCategoryId,
            string? proposedName,
            CargoItemSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.CheckDuplicateAsync(cargoCategoryId, proposedName, ct),
                http, loc, shared))
            .WithName("CheckCargoItemSuggestionDuplicate")
            .WithSummary("Checks if an active cargo item suggestion with the same normalized name already exists in the category.")
            .Produces<ApiResponse<CargoItemSuggestionCheckResult>>(StatusCodes.Status200OK);

        suggestions.MapPost("/", async (
            SubmitCargoItemSuggestionRequest request,
            CargoItemSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.SubmitAsync(request, ct),
                http, loc, shared))
            .WithName("SubmitCargoItemSuggestion")
            .WithSummary("Submits a cargo item suggestion (or appeal for a rejected suggestion) without modifying the active load draft.")
            .Produces<ApiResponse<CargoItemSuggestionCheckResult>>(StatusCodes.Status200OK);

        suggestions.MapGet("/mine", async (
            CargoItemSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.ListMineAsync(ct),
                http, loc, shared))
            .WithName("ListMyCargoItemSuggestions")
            .WithSummary("Lists cargo item suggestions submitted or followed by the authenticated shipper account.")
            .Produces<ApiResponse<IReadOnlyList<MyCargoItemSuggestionDto>>>(StatusCodes.Status200OK);

        suggestions.MapPost("/{id:guid}/clarify", async (
            Guid id,
            ClarifyCargoItemSuggestionRequest request,
            CargoItemSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.ClarifyAsync(id, request, ct),
                http, loc, shared))
            .WithName("ClarifyCargoItemSuggestion")
            .WithSummary("Submits shipper clarification (and optional category/description correction) for a NeedsClarification suggestion.")
            .Produces<ApiResponse<MyCargoItemSuggestionDto>>(StatusCodes.Status200OK);

        suggestions.MapPost("/{id:guid}/withdraw", async (
            Guid id,
            CargoItemSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.WithdrawAsync(id, ct),
                http, loc, shared))
            .WithName("WithdrawCargoItemSuggestion")
            .WithSummary("Withdraws an unfollowed Pending/NeedsClarification suggestion owned by the caller, freeing its name.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        suggestions.MapPost("/{id:guid}/hide", async (
            Guid id,
            CargoItemSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.HideMineAsync(id, ct),
                http, loc, shared))
            .WithName("HideMyCargoItemSuggestion")
            .WithSummary("Hides a closed suggestion from the caller's personal list without breaking global moderation or dedupe.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        endpoints.MapPost("/api/v1/catalogs/custom-location-suggestions", async (
            SubmitPublicLocationSuggestionRequest request,
            ICurrentActorContext actor,
            ICustomLocationSuggestionIngestion svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            if (!actor.IsAuthenticated || actor.ActorUserId is null)
            {
                return EndpointResultMapper.ToOk(
                    Result<CustomLocationSuggestionIngestionResult>.Failure(
                        new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized)),
                    http, loc, shared);
            }

            // Explicit independent submission: caller supplies public location data only (never private stop coordinates).
            var sourceKey = request.ClientRequestId.HasValue && request.ClientRequestId.Value != Guid.Empty
                ? request.ClientRequestId.Value
                : Guid.CreateVersion7();

            var evt = new CustomLocationSuggestedEvent(
                SourceLoadLocationId: sourceKey,
                CountryId: request.CountryId,
                ParentRegionId: request.ParentRegionId,
                ParentCityId: request.ParentCityId,
                TargetLevel: request.TargetLevel,
                EnteredName: request.EnteredName,
                SampleLatitude: request.SampleLatitude,
                SampleLongitude: request.SampleLongitude,
                OccurredAtUtc: DateTimeOffset.UtcNow,
                PendingParentCityName: request.PendingParentCityName,
                SampleLandmark: request.SampleLandmark);

            return EndpointResultMapper.ToOk(
                await svc.IngestAsync(evt, ct),
                http, loc, shared);
        })
            .WithTags("Catalogs - Custom Location Suggestions")
            .WithName("SubmitPublicLocationSuggestion")
            .WithSummary("Explicitly submits a missing public City or District suggestion independently from load publishing.")
            .Produces<ApiResponse<CustomLocationSuggestionIngestionResult>>(StatusCodes.Status200OK);

        return endpoints;
    }
}

public sealed record SubmitPublicLocationSuggestionRequest(
    Guid CountryId,
    Guid ParentRegionId,
    Guid? ParentCityId,
    string TargetLevel,
    string EnteredName,
    decimal? SampleLatitude = null,
    decimal? SampleLongitude = null,
    string? PendingParentCityName = null,
    string? SampleLandmark = null,
    Guid? ClientRequestId = null);
