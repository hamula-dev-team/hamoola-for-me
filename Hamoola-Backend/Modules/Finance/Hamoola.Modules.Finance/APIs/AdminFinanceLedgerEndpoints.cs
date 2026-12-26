using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Finance.Application.Features.Wallets;
using Hamoola.Modules.Finance.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Finance.APIs;

/// <summary>FinanceAdmin / SuperAdmin endpoints for wallets governance and immutable double-entry ledger inspection.</summary>
internal static class AdminFinanceLedgerEndpoints
{
    public static IEndpointRouteBuilder MapAdminFinanceLedgerEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/admin/finance")
            .WithTags("Admin Finance - Wallets & Ledger");

        group.MapGet("/wallets", async (
            string? roleGroup,
            string? currencyCode,
            string? status,
            string? search,
            int? page,
            int? pageSize,
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await svc.ListWalletsPagedAsync(
                new WalletListQuery(
                    RoleGroup: roleGroup,
                    CurrencyCode: currencyCode,
                    Status: status,
                    Search: search,
                    Page: page ?? 1,
                    PageSize: pageSize ?? 50),
                ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<WalletRecordDto>>.Ok(
                res.Value.Items,
                meta: res.Value.Meta,
                traceId: EndpointResultMapper.ResolveTraceId(http)));
        })
            .WithName("AdminListFinanceWallets")
            .WithSummary("Lists operational wallet balance projections with server-side filters and pagination.")
            .Produces<ApiResponse<IReadOnlyList<WalletRecordDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<WalletRecordDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<WalletRecordDto>>>(StatusCodes.Status403Forbidden);

        group.MapGet("/wallets/summary", async (
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListWalletSummariesAsync(ct), http, loc, shared))
            .WithName("AdminGetFinanceWalletsSummary")
            .WithSummary("Returns server-aggregated wallet balances and counts grouped by currency.")
            .Produces<ApiResponse<IReadOnlyList<WalletCurrencySummaryDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<WalletCurrencySummaryDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<WalletCurrencySummaryDto>>>(StatusCodes.Status403Forbidden);

        group.MapPost("/wallets/{walletId:guid}/reconcile", async (
            Guid walletId,
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReconcileWalletAsync(walletId, ct), http, loc, shared))
            .WithName("AdminReconcileFinanceWallet")
            .WithSummary("Compares a wallet balance projection against authoritative append-only ledger entry sums.")
            .Produces<ApiResponse<WalletReconciliationResultDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<WalletReconciliationResultDto>>(StatusCodes.Status404NotFound);

        group.MapPost("/wallets/{walletId:guid}/freeze", async (
            Guid walletId,
            WalletModerationRequest request,
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.FreezeWalletAsync(walletId, request, ct), http, loc, shared))
            .WithName("AdminFreezeFinanceWallet")
            .WithSummary("Freezes an active wallet with optimistic concurrency version and mandatory reason.")
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status409Conflict);

        group.MapPost("/wallets/{walletId:guid}/unfreeze", async (
            Guid walletId,
            WalletModerationRequest request,
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.UnfreezeWalletAsync(walletId, request, ct), http, loc, shared))
            .WithName("AdminUnfreezeFinanceWallet")
            .WithSummary("Unfreezes a frozen wallet with optimistic concurrency version and mandatory reason.")
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status409Conflict);

        group.MapPost("/wallets/{walletId:guid}/close", async (
            Guid walletId,
            WalletModerationRequest request,
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.CloseWalletAsync(walletId, request, ct), http, loc, shared))
            .WithName("AdminCloseFinanceWallet")
            .WithSummary("Closes a zero-balance wallet permanently with optimistic concurrency validation.")
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/wallets/{walletId:guid}/adjustment", async (
            Guid walletId,
            WalletAdjustmentRequest request,
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.PostWalletAdjustmentAsync(walletId, request, ct), http, loc, shared))
            .WithName("AdminPostFinanceWalletAdjustment")
            .WithSummary("Posts a balanced double-entry manual Adjustment commit against a wallet's available balance.")
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<WalletRecordDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapGet("/ledger-commits", async (
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListLedgerCommitsAsync(ct), http, loc, shared))
            .WithName("AdminListLedgerCommits")
            .WithSummary("Lists immutable double-entry ledger commit headers in descending posted sequence.")
            .Produces<ApiResponse<IReadOnlyList<LedgerCommitDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<LedgerCommitDto>>>(StatusCodes.Status403Forbidden);

        group.MapGet("/ledger-commits/{ledgerCommitId:guid}", async (
            Guid ledgerCommitId,
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetLedgerCommitDetailsAsync(ledgerCommitId, ct), http, loc, shared))
            .WithName("AdminGetLedgerCommitDetails")
            .WithSummary("Returns a posted ledger commit together with all append-only debit/credit entries.")
            .Produces<ApiResponse<LedgerCommitDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<LedgerCommitDto>>(StatusCodes.Status404NotFound);

        group.MapPost("/ledger-commits/{ledgerCommitId:guid}/reverse", async (
            Guid ledgerCommitId,
            ReverseLedgerCommitRequest request,
            WalletsAndLedgerService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ReverseLedgerCommitAsync(ledgerCommitId, request, ct), http, loc, shared))
            .WithName("AdminReverseLedgerCommit")
            .WithSummary("Reverses an eligible posted ledger commit by posting a compensating balanced reversal commit.")
            .Produces<ApiResponse<LedgerCommitDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<LedgerCommitDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<LedgerCommitDto>>(StatusCodes.Status409Conflict);

        return endpoints;
    }
}
