using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.Geography.Hubs;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Spatial;
using Hamoola.Modules.Administration.Application.Features.Geography.Suggestions;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>Minimal API endpoints for Logistics Hubs, Spatial Validation, Boundary Imports, Coverage Readiness &amp; Custom Location Curation.</summary>
internal static class GeographyExtendedEndpoints
{
    public static RouteGroupBuilder MapLogisticsHubEndpoints(this RouteGroupBuilder geo)
    {
        geo.MapGet("/countries/{countryId:guid}/logistics-hubs", async (
            Guid countryId,
            Guid? regionId,
            string? hubKind,
            LogisticsHubsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListByCountryAsync(countryId, regionId, hubKind, ct), http, loc, shared))
            .WithName("ListGeographyLogisticsHubsByCountry")
            .WithSummary("Lists all public Logistics Hubs across a country with optional region/kind filters.")
            .Produces<ApiResponse<IReadOnlyList<LogisticsHubDto>>>(StatusCodes.Status200OK);

        geo.MapGet("/regions/{regionId:guid}/logistics-hubs", async (
            Guid regionId,
            string? hubKind,
            LogisticsHubsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListByRegionAsync(regionId, hubKind, ct), http, loc, shared))
            .WithName("ListGeographyLogisticsHubs")
            .WithSummary("Lists public Logistics Hubs (Ports, Border Crossings, Industrial Zones) belonging to a region.")
            .Produces<ApiResponse<IReadOnlyList<LogisticsHubDto>>>(StatusCodes.Status200OK);

        geo.MapPost("/logistics-hubs", async (
            LogisticsHubUpsertRequest request,
            LogisticsHubsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                h => $"/api/v1/admin/catalogs/geography/logistics-hubs/{h.HubId}",
                http,
                loc,
                shared))
            .WithName("CreateGeographyLogisticsHub")
            .WithSummary("Creates a new shared public Logistics Hub with spatial validation and port tolerance.")
            .Produces<ApiResponse<LogisticsHubDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<LogisticsHubDto>>(StatusCodes.Status422UnprocessableEntity);

        geo.MapPut("/logistics-hubs/{id:guid}", async (
            Guid id,
            LogisticsHubUpsertRequest request,
            LogisticsHubsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(id, request, ct), http, loc, shared))
            .WithName("UpdateGeographyLogisticsHub")
            .WithSummary("Updates a shared public Logistics Hub with optimistic concurrency via rowVersion.")
            .Produces<ApiResponse<LogisticsHubDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<LogisticsHubDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<LogisticsHubDto>>(StatusCodes.Status422UnprocessableEntity);

        geo.MapGet("/logistics-hubs/{hubId:guid}/access-points", async (
            Guid hubId,
            LogisticsHubAccessPointsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListByHubAsync(hubId, ct), http, loc, shared))
            .WithName("ListLogisticsHubAccessPoints")
            .WithSummary("Lists physical access points / gates belonging to a Logistics Hub.")
            .Produces<ApiResponse<IReadOnlyList<LogisticsHubAccessPointDto>>>(StatusCodes.Status200OK);

        geo.MapPost("/logistics-hubs/{hubId:guid}/access-points", async (
            Guid hubId,
            LogisticsHubAccessPointUpsertRequest request,
            LogisticsHubAccessPointsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(hubId, request, ct),
                ap => $"/api/v1/admin/catalogs/geography/logistics-hubs/{hubId}/access-points/{ap.AccessPointId}",
                http, loc, shared))
            .WithName("CreateLogisticsHubAccessPoint")
            .WithSummary("Creates a physical access point / gate under a Logistics Hub (defaults to NeedsReview).")
            .Produces<ApiResponse<LogisticsHubAccessPointDto>>(StatusCodes.Status201Created);

        geo.MapPut("/logistics-hubs/{hubId:guid}/access-points/{accessPointId:guid}", async (
            Guid hubId,
            Guid accessPointId,
            LogisticsHubAccessPointUpsertRequest request,
            LogisticsHubAccessPointsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(hubId, accessPointId, request, ct), http, loc, shared))
            .WithName("UpdateLogisticsHubAccessPoint")
            .WithSummary("Updates a Logistics Hub access point / gate with optimistic concurrency.")
            .Produces<ApiResponse<LogisticsHubAccessPointDto>>(StatusCodes.Status200OK);

        geo.MapPatch("/logistics-hubs/{hubId:guid}/access-points/{accessPointId:guid}/primary", async (
            Guid hubId,
            Guid accessPointId,
            LogisticsHubAccessPointsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.SetPrimaryAsync(hubId, accessPointId, ct), http, loc, shared))
            .WithName("SetPrimaryLogisticsHubAccessPoint")
            .WithSummary("Marks an active access point as the single primary gate for the Logistics Hub.")
            .Produces<ApiResponse<LogisticsHubAccessPointDto>>(StatusCodes.Status200OK);

        geo.MapPatch("/logistics-hubs/{hubId:guid}/access-points/{accessPointId:guid}/active", async (
            Guid hubId,
            Guid accessPointId,
            ToggleGeographyActiveRequest request,
            LogisticsHubAccessPointsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.SetActiveAsync(hubId, accessPointId, request, ct), http, loc, shared))
            .WithName("ToggleLogisticsHubAccessPointActive")
            .WithSummary("Activates or deactivates a Logistics Hub access point.")
            .Produces<ApiResponse<LogisticsHubAccessPointDto>>(StatusCodes.Status200OK);

        geo.MapPatch("/logistics-hubs/{hubId:guid}/access-points/{accessPointId:guid}/verify", async (
            Guid hubId,
            Guid accessPointId,
            VerifyGeographyEntityRequest request,
            LogisticsHubAccessPointsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.VerifyAsync(hubId, accessPointId, request, ct), http, loc, shared))
            .WithName("VerifyLogisticsHubAccessPoint")
            .WithSummary("Explicitly approves or changes verification status of a Logistics Hub access point.")
            .Produces<ApiResponse<LogisticsHubAccessPointDto>>(StatusCodes.Status200OK);

        return geo;
    }

    public static RouteGroupBuilder MapSpatialAndSuggestionEndpoints(this RouteGroupBuilder geo)
    {
        geo.MapPost("/spatial/validate-preview", async (
            SpatialValidatePreviewRequest request,
            SpatialToolsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ValidatePreviewAsync(request, ct), http, loc, shared))
            .WithName("PreviewSpatialValidation")
            .WithSummary("Previews PostGIS boundary containment, matched L1/L2 regions, and coastal port warnings before saving.")
            .Produces<ApiResponse<SpatialValidatePreviewResponse>>(StatusCodes.Status200OK);

        geo.MapPost("/boundaries/import", async (
            BoundaryImportRequest request,
            SpatialToolsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ImportBoundaryAsync(request, ct), http, loc, shared))
            .WithName("ImportGeographyBoundary")
            .WithSummary("Disabled legacy direct boundary overwrite endpoint; boundaries must be staged as drafts and explicitly approved.")
            .Produces<ApiResponse<GeoImportBatchSummaryDto>>(StatusCodes.Status409Conflict);

        geo.MapGet("/boundaries/{targetLevel}/{targetId:guid}/geojson", async (
            string targetLevel,
            Guid targetId,
            SpatialToolsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetBoundaryPreviewAsync(targetLevel, targetId, ct), http, loc, shared))
            .WithName("GetGeographyBoundaryPreview")
            .WithSummary("Returns simplified GeoJSON geometry for an Admin Country or Region boundary to overlay on AdminWeb maps.")
            .Produces<ApiResponse<BoundaryPreviewGeoJsonDto>>(StatusCodes.Status200OK);

        geo.MapGet("/coverage-summary", async (
            SpatialToolsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetCoverageSummaryAsync(ct), http, loc, shared))
            .WithName("GetGeographyCoverageSummary")
            .WithSummary("Retrieves Catalog Readiness and Spatial Readiness breakdown per country along with recent boundary import batches.")
            .Produces<ApiResponse<GeographyCoverageSummaryDto>>(StatusCodes.Status200OK);

        geo.MapGet("/custom-suggestions", async (
            string? status,
            Guid? countryId,
            CustomLocationSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(status, countryId, ct), http, loc, shared))
            .WithName("ListGeographyCustomSuggestions")
            .WithSummary("Lists aggregated custom location suggestions awaiting supervisor promotion, merge, or archive.")
            .Produces<ApiResponse<IReadOnlyList<CustomLocationSuggestionDto>>>(StatusCodes.Status200OK);

        geo.MapPost("/custom-suggestions/{id:guid}/promote", async (
            Guid id,
            PromoteCustomSuggestionRequest request,
            CustomLocationSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.PromoteAsync(id, request, ct), http, loc, shared))
            .WithName("PromoteGeographyCustomSuggestion")
            .WithSummary("Promotes a pending custom location suggestion into a Verified City, District, or LogisticsHub.")
            .Produces<ApiResponse<CustomLocationSuggestionDto>>(StatusCodes.Status200OK);

        geo.MapPost("/custom-suggestions/{id:guid}/merge", async (
            Guid id,
            MergeCustomSuggestionRequest request,
            CustomLocationSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.MergeAsync(id, request, ct), http, loc, shared))
            .WithName("MergeGeographyCustomSuggestion")
            .WithSummary("Merges a pending custom location suggestion into an existing verified City, District, or LogisticsHub.")
            .Produces<ApiResponse<CustomLocationSuggestionDto>>(StatusCodes.Status200OK);

        geo.MapPatch("/custom-suggestions/{id:guid}/archive", async (
            Guid id,
            ArchiveCustomSuggestionRequest request,
            CustomLocationSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ArchiveAsync(id, request, ct), http, loc, shared))
            .WithName("ArchiveGeographyCustomSuggestion")
            .WithSummary("Archives a pending custom location suggestion with an explicit rejection/archive reason.")
            .Produces<ApiResponse<CustomLocationSuggestionDto>>(StatusCodes.Status200OK);

        geo.MapPatch("/custom-suggestions/{id:guid}/reopen", async (
            Guid id,
            ReopenCustomSuggestionRequest request,
            CustomLocationSuggestionsService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReopenAsync(id, request, ct), http, loc, shared))
            .WithName("ReopenGeographyCustomSuggestion")
            .WithSummary("Reopens an archived custom location suggestion back to Pending for re-evaluation.")
            .Produces<ApiResponse<CustomLocationSuggestionDto>>(StatusCodes.Status200OK);

        return geo;
    }
}
