using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Finance.Application.Features.Providers;
using Hamoola.Modules.Finance.Application.Features.Transfers;
using Hamoola.Modules.Finance.Application.Features.Wallets;
using Hamoola.Modules.Finance.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Finance.APIs;

/// <summary>Customer self-service endpoints for wallets, funding options, accounts, top-ups, and payouts (blocked for FleetDriver).</summary>
internal static class FinanceWalletEndpoints
{
    public static IEndpointRouteBuilder MapFinanceWalletEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/finance")
            .WithTags("Finance - My Wallet");

        group.MapGet("/my-wallets", async (
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListMyWalletsAsync(ct), http, loc, shared))
            .WithName("ListMyFinanceWallets")
            .WithSummary("Lists the authenticated account's operational wallets (strictly forbidden for FleetDriver).")
            .Produces<ApiResponse<IReadOnlyList<WalletRecordDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<WalletRecordDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<WalletRecordDto>>>(StatusCodes.Status403Forbidden);

        group.MapGet("/my-wallets/{currencyCode}/ledger", async (
            string currencyCode,
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListMyWalletLedgerAsync(currencyCode, ct), http, loc, shared))
            .WithName("ListMyWalletLedgerEntries")
            .WithSummary("Lists append-only ledger entries for the authenticated account's wallet in the specified currency.")
            .Produces<ApiResponse<IReadOnlyList<LedgerEntryDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<LedgerEntryDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<LedgerEntryDto>>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<IReadOnlyList<LedgerEntryDto>>>(StatusCodes.Status422UnprocessableEntity);

        group.MapGet("/funding-options", async (
            FinanceProvidersService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListFundingOptionsAsync(ct), http, loc, shared))
            .WithName("ListFinanceFundingOptions")
            .WithSummary("Lists active financial providers and platform receiving accounts allowed for top-ups.")
            .Produces<ApiResponse<FundingOptionsDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<FundingOptionsDto>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<FundingOptionsDto>>(StatusCodes.Status403Forbidden);

        group.MapGet("/my-financial-accounts", async (
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListMyFinancialAccountsAsync(ct), http, loc, shared))
            .WithName("ListMyFinancialAccounts")
            .WithSummary("Lists the authenticated account's saved bank, e-wallet, and remittance profiles.")
            .Produces<ApiResponse<IReadOnlyList<UserFinancialAccountDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<UserFinancialAccountDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<UserFinancialAccountDto>>>(StatusCodes.Status403Forbidden);

        group.MapPost("/my-financial-accounts", async (
            CreateUserFinancialAccountRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.CreateMyFinancialAccountAsync(request, ct),
                a => $"/api/v1/finance/my-financial-accounts/{a.UserFinancialAccountId}",
                http,
                loc,
                shared))
            .WithName("CreateMyFinancialAccount")
            .WithSummary("Saves a new bank, e-wallet, or remittance beneficiary profile (starts PendingVerification).")
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPut("/my-financial-accounts/{accountId:guid}", async (
            Guid accountId,
            UpdateUserFinancialAccountRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UpdateMyFinancialAccountAsync(accountId, request, ct), http, loc, shared))
            .WithName("UpdateMyFinancialAccount")
            .WithSummary("Updates alias and top-up/payout capabilities without altering immutable banking coordinates.")
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPatch("/my-financial-accounts/{accountId:guid}/set-default", async (
            Guid accountId,
            SetDefaultUserFinancialAccountRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.SetMyDefaultFinancialAccountAsync(accountId, request, ct), http, loc, shared))
            .WithName("SetMyDefaultFinancialAccount")
            .WithSummary("Atomically sets the default top-up and/or payout financial account for its currency.")
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPatch("/my-financial-accounts/{accountId:guid}/deactivate", async (
            Guid accountId,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.DeactivateMyFinancialAccountAsync(accountId, ct), http, loc, shared))
            .WithName("DeactivateMyFinancialAccount")
            .WithSummary("Deactivates a saved financial account if no pending top-up or payout references it.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<bool>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<bool>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<bool>>(StatusCodes.Status409Conflict);

        group.MapGet("/my-topups", async (
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListMyTopUpsAsync(ct), http, loc, shared))
            .WithName("ListMyTopUps")
            .WithSummary("Lists wallet top-up requests submitted by the authenticated account.")
            .Produces<ApiResponse<IReadOnlyList<WalletTopUpRequestDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<WalletTopUpRequestDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<WalletTopUpRequestDto>>>(StatusCodes.Status403Forbidden);

        group.MapPost("/my-topups", async (
            SubmitTopUpRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.SubmitMyTopUpAsync(request, ct),
                t => $"/api/v1/finance/my-topups/{t.TopupRequestId}",
                http,
                loc,
                shared))
            .WithName("SubmitMyTopUp")
            .WithSummary("Submits a wallet top-up request with idempotency and duplicate external reference protection.")
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapGet("/my-payouts", async (
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListMyPayoutsAsync(ct), http, loc, shared))
            .WithName("ListMyPayouts")
            .WithSummary("Lists payout requests submitted by the authenticated account.")
            .Produces<ApiResponse<IReadOnlyList<PayoutRequestDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<PayoutRequestDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<PayoutRequestDto>>>(StatusCodes.Status403Forbidden);

        group.MapPost("/my-payouts", async (
            SubmitPayoutRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToCreated(
                await svc.SubmitMyPayoutAsync(request, ct),
                p => $"/api/v1/finance/my-payouts/{p.PayoutRequestId}",
                http,
                loc,
                shared))
            .WithName("SubmitMyPayout")
            .WithSummary("Submits a payout request to a verified beneficiary account and places an immediate PayoutHold.")
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status422UnprocessableEntity);

        return endpoints;
    }
}
