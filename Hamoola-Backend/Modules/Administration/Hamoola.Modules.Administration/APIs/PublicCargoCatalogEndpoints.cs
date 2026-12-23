using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Contracts;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Sync;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>Public read-only delta synchronization endpoints for Cargo, Measurement Units, Packaging &amp; Documents.</summary>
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
                    ct),
                http,
                loc,
                shared))
            .WithName("SyncPublicCargoCatalogs")
            .WithSummary("Delta synchronization endpoint returning active Cargo Categories, Units, Packaging & Document Types when client versions lag.")
            .Produces<ApiResponse<PublicCargoCatalogSyncResponse>>(StatusCodes.Status200OK);

        return endpoints;
    }
}
