using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Finance.Application.Features.Providers;
using Hamoola.Modules.Finance.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Finance.APIs;

/// <summary>FinanceAdmin / SuperAdmin endpoints for providers, versioned configs, and platform accounts.</summary>
internal static class AdminFinanceProvidersEndpoints
{
    public static IEndpointRouteBuilder MapAdminFinanceProvidersEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/admin/finance")
            .WithTags("Admin Finance - Providers & Accounts");

        group.MapGet("/providers/version", async (
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetVersionAsync(ct), http, loc, shared))
            .WithName("AdminGetFinanceProvidersVersion")
            .WithSummary("Returns the current catalog version counter for financial providers.")
            .Produces<ApiResponse<ProviderVersionDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<ProviderVersionDto>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<ProviderVersionDto>>(StatusCodes.Status403Forbidden);

        group.MapGet("/providers", async (
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListProvidersAsync(ct), http, loc, shared))
            .WithName("AdminListFinancialProviders")
            .WithSummary("Lists all configured banks, e-wallets, and remittance providers.")
            .Produces<ApiResponse<IReadOnlyList<FinancialProviderDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<FinancialProviderDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<FinancialProviderDto>>>(StatusCodes.Status403Forbidden);

        group.MapPost("/providers", async (
            CreateFinancialProviderRequest request,
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateProviderAsync(request, ct),
                p => $"/api/v1/admin/finance/providers/{p.ProviderId}",
                http,
                loc,
                shared))
            .WithName("AdminCreateFinancialProvider")
            .WithSummary("Registers a new financial provider in the Finance catalog.")
            .Produces<ApiResponse<FinancialProviderDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<FinancialProviderDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<FinancialProviderDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<FinancialProviderDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPut("/providers/{providerId:guid}", async (
            Guid providerId,
            UpdateFinancialProviderRequest request,
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateProviderAsync(providerId, request, ct), http, loc, shared))
            .WithName("AdminUpdateFinancialProvider")
            .WithSummary("Updates metadata and capabilities for an existing financial provider.")
            .Produces<ApiResponse<FinancialProviderDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<FinancialProviderDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<FinancialProviderDto>>(StatusCodes.Status404NotFound);

        group.MapPatch("/providers/{providerId:guid}/toggle-active", async (
            Guid providerId,
            ToggleFinanceEntityActiveRequest? request,
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleProviderActiveAsync(providerId, ct), http, loc, shared))
            .WithName("AdminToggleFinancialProviderActive")
            .WithSummary("Toggles active status for a financial provider.")
            .Produces<ApiResponse<FinancialProviderDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<FinancialProviderDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<FinancialProviderDto>>(StatusCodes.Status404NotFound);

        group.MapPatch("/providers/reorder", async (
            ReorderFinanceEntitiesRequest request,
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderProvidersAsync(request, ct), http, loc, shared))
            .WithName("AdminReorderFinancialProviders")
            .WithSummary("Persists display sort order for financial providers.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<bool>>(StatusCodes.Status403Forbidden);

        group.MapGet("/provider-configurations", async (
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListConfigsAsync(ct), http, loc, shared))
            .WithName("AdminListProviderConfigurations")
            .WithSummary("Lists versioned integration and fee configurations for financial providers.")
            .Produces<ApiResponse<IReadOnlyList<FinancialProviderConfigDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<FinancialProviderConfigDto>>>(StatusCodes.Status403Forbidden);

        group.MapPost("/providers/{providerId:guid}/configurations", async (
            Guid providerId,
            PublishProviderConfigRequest request,
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.PublishConfigVersionAsync(providerId, request, ct),
                c => $"/api/v1/admin/finance/provider-configurations/{c.ProviderConfigId}",
                http,
                loc,
                shared))
            .WithName("AdminPublishProviderConfiguration")
            .WithSummary("Publishes a new current configuration version for a financial provider.")
            .Produces<ApiResponse<FinancialProviderConfigDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<FinancialProviderConfigDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<FinancialProviderConfigDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<FinancialProviderConfigDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<FinancialProviderConfigDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapGet("/platform-accounts", async (
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListPlatformAccountsAsync(ct), http, loc, shared))
            .WithName("AdminListPlatformFinancialAccounts")
            .WithSummary("Lists platform receiving and payout-source accounts with linked system ledger codes.")
            .Produces<ApiResponse<IReadOnlyList<PlatformFinancialAccountDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<PlatformFinancialAccountDto>>>(StatusCodes.Status403Forbidden);

        group.MapPost("/platform-accounts", async (
            CreatePlatformFinancialAccountRequest request,
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreatePlatformAccountAsync(request, ct),
                a => $"/api/v1/admin/finance/platform-accounts/{a.PlatformAccountId}",
                http,
                loc,
                shared))
            .WithName("AdminCreatePlatformFinancialAccount")
            .WithSummary("Creates a platform financial account and provisions its dedicated system ledger account.")
            .Produces<ApiResponse<PlatformFinancialAccountDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<PlatformFinancialAccountDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<PlatformFinancialAccountDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<PlatformFinancialAccountDto>>(StatusCodes.Status409Conflict);

        group.MapPut("/platform-accounts/{platformAccountId:guid}", async (
            Guid platformAccountId,
            UpdatePlatformFinancialAccountRequest request,
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdatePlatformAccountAsync(platformAccountId, request, ct), http, loc, shared))
            .WithName("AdminUpdatePlatformFinancialAccount")
            .WithSummary("Updates metadata and operational flags for a platform financial account.")
            .Produces<ApiResponse<PlatformFinancialAccountDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<PlatformFinancialAccountDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<PlatformFinancialAccountDto>>(StatusCodes.Status404NotFound);

        group.MapPatch("/platform-accounts/{platformAccountId:guid}/toggle-active", async (
            Guid platformAccountId,
            ToggleFinanceEntityActiveRequest? request,
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ToggleAccountActiveAsync(platformAccountId, ct), http, loc, shared))
            .WithName("AdminTogglePlatformFinancialAccountActive")
            .WithSummary("Toggles active status for a platform financial account.")
            .Produces<ApiResponse<PlatformFinancialAccountDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<PlatformFinancialAccountDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<PlatformFinancialAccountDto>>(StatusCodes.Status404NotFound);

        group.MapPatch("/platform-accounts/reorder", async (
            ReorderFinanceEntitiesRequest request,
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReorderAccountsAsync(request, ct), http, loc, shared))
            .WithName("AdminReorderPlatformFinancialAccounts")
            .WithSummary("Persists display sort order for platform financial accounts.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<bool>>(StatusCodes.Status403Forbidden);

        return endpoints;
    }
}
