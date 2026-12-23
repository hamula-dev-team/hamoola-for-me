using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Administration.Application.Features.Finance.Contracts;
using Hamoola.Modules.Administration.Application.Features.Finance.Currencies;
using Hamoola.Modules.Administration.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Administration.APIs;

/// <summary>Minimal API endpoints for Currencies &amp; Pricing Limits (SuperAdmin &amp; FinanceAdmin only).</summary>
internal static class CurrencyCatalogEndpoints
{
    public static RouteGroupBuilder MapCurrencyCatalogEndpoints(this RouteGroupBuilder adminGroup)
    {
        var group = adminGroup.MapGroup("/finance/currencies")
            .WithTags("Administration - Currencies & Limits");

        group.MapGet("/version", async (
            CurrenciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetVersionAsync(ct), http, loc, shared))
            .WithName("GetCurrenciesVersion")
            .WithSummary("Retrieves the current synchronization version counter for platform currencies.")
            .Produces<ApiResponse<CurrencyVersionDto>>(StatusCodes.Status200OK);

        group.MapGet("/", async (
            CurrenciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListAsync(ct), http, loc, shared))
            .WithName("ListCurrencies")
            .WithSummary("Lists all configured platform currencies and pricing thresholds ordered by sortOrder.")
            .Produces<ApiResponse<IReadOnlyList<CurrencyDto>>>(StatusCodes.Status200OK);

        group.MapPost("/", async (
            CurrencyUpsertRequest request,
            CurrenciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateAsync(request, ct),
                c => $"/api/v1/admin/finance/currencies/{c.CurrencyCode}",
                http,
                loc,
                shared))
            .WithName("CreateCurrency")
            .WithSummary("Creates a new supported currency with immutable ISO code and decimal precision.")
            .Produces<ApiResponse<CurrencyDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<CurrencyDto>>(StatusCodes.Status409Conflict);

        group.MapPut("/{code}", async (
            string code,
            CurrencyUpsertRequest request,
            CurrenciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateAsync(code, request, ct), http, loc, shared))
            .WithName("UpdateCurrency")
            .WithSummary("Updates a currency with immutable code/decimals checks, audit reason on limit changes, and rowVersion concurrency.")
            .Produces<ApiResponse<CurrencyDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<CurrencyDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<CurrencyDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPatch("/{code}/active", async (
            string code,
            CurrencyToggleActiveRequest request,
            CurrenciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleActiveAsync(code, request, ct), http, loc, shared))
            .WithName("ToggleCurrencyActive")
            .WithSummary("Activates or deactivates a currency while guarding the last active freight currency and auditing deactivation.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<bool>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPut("/reorder", async (
            CurrencyReorderRequest request,
            CurrenciesService svc,
            HttpContext http,
            IStringLocalizer<AdministrationResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAsync(request, ct), http, loc, shared))
            .WithName("ReorderCurrencies")
            .WithSummary("Persists sequential display sort order across currencies.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK);

        return group;
    }
}
