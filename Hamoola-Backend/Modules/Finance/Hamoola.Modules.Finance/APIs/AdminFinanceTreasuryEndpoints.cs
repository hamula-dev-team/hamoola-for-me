using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Features.Treasury;
using Hamoola.Modules.Finance.Application.Features.Wallets;
using Hamoola.Modules.Finance.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Finance.APIs;

/// <summary>FinanceAdmin and SuperAdmin endpoints for Hamoola Treasury Monitoring, Statements, Transfers, Reconciliation, and Financial Reports.</summary>
internal static class AdminFinanceTreasuryEndpoints
{
    public static IEndpointRouteBuilder MapAdminFinanceTreasuryEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/admin/finance/treasury")
            .WithTags("Admin Finance - Treasury & Financial Reports");

        group.MapGet("/overview", async (
            string? currencyCode,
            TreasuryControlAndReportsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.GetTreasuryOverviewAsync(currencyCode ?? "YER", ct),
                http, loc, shared))
            .WithName("AdminGetTreasuryOverview")
            .Produces<ApiResponse<TreasuryCurrencyOverviewDto>>(StatusCodes.Status200OK);

        group.MapGet("/accounts/{platformAccountId:guid}/statement", async (
            Guid platformAccountId,
            DateTimeOffset? fromUtc,
            DateTimeOffset? toUtc,
            string? movementKind,
            TreasuryControlAndReportsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.GetAccountStatementAsync(platformAccountId, fromUtc, toUtc, movementKind, ct),
                http, loc, shared))
            .WithName("AdminGetTreasuryAccountStatement")
            .Produces<ApiResponse<TreasuryAccountStatementDto>>(StatusCodes.Status200OK);

        group.MapPost("/transfers", async (
            CreateTreasuryTransferRequest request,
            TreasuryControlAndReportsService svc,
            WalletsAndLedgerService ledgerQueries,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var commitRes = await svc.PostInternalTransferAsync(request, ct);
            if (!commitRes.IsSuccess)
            {
                return EndpointResultMapper.ToOk(
                    Result<LedgerCommitDto>.Failure(commitRes.Error!),
                    http, loc, shared);
            }
            var dtoRes = await ledgerQueries.GetLedgerCommitDetailsAsync(commitRes.Value!.LedgerCommitId, ct);
            return EndpointResultMapper.ToOk(dtoRes, http, loc, shared);
        })
        .WithName("AdminPostTreasuryInternalTransfer")
        .Produces<ApiResponse<LedgerCommitDto>>(StatusCodes.Status200OK);

        group.MapPost("/funding", async (
            CreateTreasuryFundingRequest request,
            TreasuryControlAndReportsService svc,
            WalletsAndLedgerService ledgerQueries,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var commitRes = await svc.PostTreasuryFundingAsync(request, ct);
            if (!commitRes.IsSuccess)
            {
                return EndpointResultMapper.ToOk(
                    Result<LedgerCommitDto>.Failure(commitRes.Error!),
                    http, loc, shared);
            }
            var dtoRes = await ledgerQueries.GetLedgerCommitDetailsAsync(commitRes.Value!.LedgerCommitId, ct);
            return EndpointResultMapper.ToOk(dtoRes, http, loc, shared);
        })
        .WithName("AdminPostTreasuryCapitalFunding")
        .Produces<ApiResponse<LedgerCommitDto>>(StatusCodes.Status200OK);

        group.MapPost("/reconciliations", async (
            RecordBankReconciliationRequest request,
            TreasuryControlAndReportsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.RecordReconciliationSnapshotAsync(request, ct),
                http, loc, shared))
            .WithName("AdminRecordTreasuryReconciliation")
            .Produces<ApiResponse<TreasuryReconciliationSnapshotDto>>(StatusCodes.Status200OK);

        group.MapGet("/reconciliations", async (
            string? currencyCode,
            Guid? platformAccountId,
            TreasuryControlAndReportsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.ListReconciliationSnapshotsAsync(currencyCode, platformAccountId, ct),
                http, loc, shared))
            .WithName("AdminListTreasuryReconciliations")
            .Produces<ApiResponse<IReadOnlyList<TreasuryReconciliationSnapshotDto>>>(StatusCodes.Status200OK);

        group.MapGet("/reports/cashflow", async (
            string? currencyCode,
            DateTimeOffset? fromUtc,
            DateTimeOffset? toUtc,
            TreasuryControlAndReportsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.GetCashflowAndRevenueReportAsync(currencyCode ?? "YER", fromUtc, toUtc, ct),
                http, loc, shared))
            .WithName("AdminGetTreasuryCashflowReport")
            .Produces<ApiResponse<FinancialAnalyticsReportDto>>(StatusCodes.Status200OK);

        return endpoints;
    }
}
