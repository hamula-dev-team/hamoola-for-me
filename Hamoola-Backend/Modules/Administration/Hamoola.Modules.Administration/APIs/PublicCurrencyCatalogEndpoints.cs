using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.Finance.Contracts;
using Hamoola.Modules.Administration.Application.Features.Finance.Sync;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>Public read-only delta synchronization endpoint for active platform currencies.</summary>
internal static class PublicCurrencyCatalogEndpoints
{
    public static IEndpointRouteBuilder MapPublicCurrencyCatalogEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/public/catalogs/currencies")
            .WithTags("Public - Catalog Sync");

        group.MapGet("/sync", async (
            long? currenciesVersion,
            PublicCurrenciesSyncService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.SyncAsync(currenciesVersion ?? 0, ct),
                http,
                loc,
                shared))
            .WithName("SyncPublicCurrencies")
            .WithSummary("Delta synchronization returning active currencies, decimals, and minimum freight/top-up limits.")
            .Produces<ApiResponse<PublicCurrenciesSyncResponse>>(StatusCodes.Status200OK);

        return endpoints;
    }
}
