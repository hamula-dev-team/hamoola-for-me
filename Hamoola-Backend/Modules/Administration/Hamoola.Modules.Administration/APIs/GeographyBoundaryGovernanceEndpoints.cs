using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>Minimal API endpoints for Geographic Sources registry, Draft Boundary fetching, Visual Diffs, Approval, Rejection, and Rollback.</summary>
internal static class GeographyBoundaryGovernanceEndpoints
{
    public static RouteGroupBuilder MapBoundaryGovernanceEndpoints(this RouteGroupBuilder geo)
    {
        geo.MapGet("/sources", async (
            GeoSourcesAdminService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetSourcesOverviewAsync(ct), http, loc, shared))
            .WithName("GetGeographySourcesOverview")
            .WithSummary("Lists registered geographic data sources and country/level licensing coverage rules.")
            .Produces<ApiResponse<GeoSourcesOverviewDto>>(StatusCodes.Status200OK);

        geo.MapPut("/sources/{sourceId:guid}/rules/{ruleId:guid}", async (
            Guid sourceId, Guid ruleId, UpdateCoverageRuleRequest request,
            GeoSourcesAdminService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateCoverageRuleAsync(sourceId, ruleId, request, ct), http, loc, shared))
            .WithName("UpdateGeographySourceCoverageRule")
            .WithSummary("Updates a source coverage rule while enforcing non-commercial and ODbL Share-Alike restrictions.")
            .Produces<ApiResponse<GeoSourceCoverageRuleDto>>(StatusCodes.Status200OK);

        geo.MapPost("/boundaries/fetch-draft", async (
            FetchBoundaryDraftRequest request,
            BoundaryIngestionService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.FetchDraftAsync(request, ct),
                d => $"/api/v1/admin/catalogs/geography/boundaries/drafts/{d.BatchId}",
                http, loc, shared))
            .WithName("FetchGeographyBoundaryDraft")
            .WithSummary("Fetches boundaries from a permitted external source into isolated draft revisions (never edits live tables).")
            .Produces<ApiResponse<FetchBoundaryDraftResponse>>(StatusCodes.Status201Created);

        geo.MapPost("/boundaries/fetch-country-draft", async (
            FetchCountryBoundaryDraftRequest request,
            CountryBoundaryIngestionService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.FetchCountryDraftAsync(request, ct),
                d => $"/api/v1/admin/catalogs/geography/boundaries/drafts/{d.BatchId}",
                http, loc, shared))
            .WithName("FetchCountryBoundaryDraft")
            .WithSummary("Fetches a permitted registered country boundary into review drafts without requiring a country coverage rule.")
            .Produces<ApiResponse<FetchBoundaryDraftResponse>>(StatusCodes.Status201Created);

        geo.MapGet("/boundaries/drafts", async (
            Guid? countryId, string? status,
            GeoSourcesAdminService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListDraftBatchesAsync(countryId, status, ct), http, loc, shared))
            .WithName("ListGeographyBoundaryDrafts")
            .WithSummary("Lists boundary draft and comparison batches ordered newest first.")
            .Produces<ApiResponse<IReadOnlyList<BoundaryDraftBatchSummaryDto>>>(StatusCodes.Status200OK);

        geo.MapGet("/boundaries/drafts/{batchId:guid}", async (
            Guid batchId,
            GeoSourcesAdminService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetDraftDetailAsync(batchId, ct), http, loc, shared))
            .WithName("GetGeographyBoundaryDraftDetail")
            .WithSummary("Retrieves batch metadata, licensing flags, and staged entity diffs (IoU, SymDiff, impacted children).")
            .Produces<ApiResponse<BoundaryDraftDetailDto>>(StatusCodes.Status200OK);

        geo.MapGet("/boundaries/revisions/{revisionId:guid}/compare-geojson", async (
            Guid revisionId,
            GeoSourcesAdminService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetRevisionCompareAsync(revisionId, ct), http, loc, shared))
            .WithName("GetGeographyRevisionCompareGeoJson")
            .WithSummary("Returns simplified Current vs Draft + Added/Removed GeoJSON overlays for map comparison.")
            .Produces<ApiResponse<RevisionCompareGeoJsonDto>>(StatusCodes.Status200OK);

        geo.MapPost("/boundaries/drafts/{batchId:guid}/approve", async (
            Guid batchId, ApproveBoundaryDraftRequest request,
            BoundaryGovernanceService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ApproveDraftAsync(batchId, request, ct), http, loc, shared))
            .WithName("ApproveGeographyBoundaryDraft")
            .WithSummary("Explicitly approves staged draft revisions and executes an atomic Zero-Duplicate Live-Cache Swap.")
            .Produces<ApiResponse<int>>(StatusCodes.Status200OK);

        geo.MapPost("/boundaries/drafts/{batchId:guid}/reject", async (
            Guid batchId, RejectBoundaryDraftRequest request,
            BoundaryGovernanceService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.RejectDraftAsync(batchId, request, ct), http, loc, shared))
            .WithName("RejectGeographyBoundaryDraft")
            .WithSummary("Rejects a staged boundary draft batch with a mandatory audit reason without modifying live tables.")
            .Produces<ApiResponse<int>>(StatusCodes.Status200OK);

        geo.MapGet("/boundaries/{targetLevel}/{targetId:guid}/revisions", async (
            string targetLevel, Guid targetId,
            GeoSourcesAdminService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListEntityRevisionsAsync(targetLevel, targetId, ct), http, loc, shared))
            .WithName("ListGeographyEntityBoundaryRevisions")
            .WithSummary("Lists historical Approved, Superseded, and Rejected boundary revisions for a Country or Region.")
            .Produces<ApiResponse<IReadOnlyList<BoundaryRevisionHistoryDto>>>(StatusCodes.Status200OK);

        geo.MapPost("/boundaries/{targetLevel}/{targetId:guid}/revisions/{revisionId:guid}/restore", async (
            string targetLevel, Guid targetId, Guid revisionId, RestoreBoundaryRevisionRequest request,
            BoundaryGovernanceService svc, HttpContext http,
            IStringLocalizer<AdministrationResource> loc, IStringLocalizer<SharedResource> shared, CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.RestoreRevisionAsync(targetLevel, targetId, revisionId, request, ct), http, loc, shared))
            .WithName("RestoreGeographyBoundaryRevision")
            .WithSummary("Restores a preserved Superseded boundary revision as active via an append-only Approved revision.")
            .Produces<ApiResponse<Guid>>(StatusCodes.Status200OK);

        return geo;
    }
}
