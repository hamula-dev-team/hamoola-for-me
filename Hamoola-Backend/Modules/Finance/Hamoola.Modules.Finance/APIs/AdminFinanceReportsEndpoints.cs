using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Finance.Application.Features.Reporting;
using Hamoola.Modules.Finance.Application.Features.Treasury;
using Hamoola.Modules.Finance.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Finance.APIs;

/// <summary>Enterprise financial reporting and PDF statement endpoints for FinanceAdmin and SuperAdmin.</summary>
internal static class AdminFinanceReportsEndpoints
{
    public static IEndpointRouteBuilder MapAdminFinanceReportsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/admin/finance/reports")
            .WithTags("Admin Finance - Statements & PDF Reports");

        group.MapGet("/users/{ownerAccountId:guid}/statement", async (
            Guid ownerAccountId,
            string? currencyCode,
            DateTimeOffset? fromUtc,
            DateTimeOffset? toUtc,
            Guid? userFinancialAccountId,
            Guid? providerId,
            string? movementKind,
            bool? fullAccountNumbers,
            FinancialReportingService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.GetUserStatementAsync(
                    new UserStatementQuery(
                        OwnerAccountId: ownerAccountId,
                        CurrencyCode: currencyCode ?? "YER",
                        FromUtc: fromUtc,
                        ToUtc: toUtc,
                        UserFinancialAccountId: userFinancialAccountId,
                        FinancialProviderId: providerId,
                        MovementKind: movementKind,
                        IncludeFullAccountNumbers: fullAccountNumbers ?? false),
                    allowSelfAccess: false,
                    ct),
                http, loc, shared))
            .WithName("AdminGetUserFinancialStatement")
            .Produces<ApiResponse<UserAccountStatementDto>>(StatusCodes.Status200OK);

        group.MapGet("/users/{ownerAccountId:guid}/statement/pdf", async (
            Guid ownerAccountId,
            string? currencyCode,
            DateTimeOffset? fromUtc,
            DateTimeOffset? toUtc,
            Guid? userFinancialAccountId,
            Guid? providerId,
            string? movementKind,
            bool? fullAccountNumbers,
            string? lang,
            FinancialReportingService svc,
            HamoolaPdfStatementRenderer renderer,
            ICurrentActorContext actor,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await svc.GetUserStatementAsync(
                new UserStatementQuery(
                    OwnerAccountId: ownerAccountId,
                    CurrencyCode: currencyCode ?? "YER",
                    FromUtc: fromUtc,
                    ToUtc: toUtc,
                    UserFinancialAccountId: userFinancialAccountId,
                    FinancialProviderId: providerId,
                    MovementKind: movementKind,
                    IncludeFullAccountNumbers: fullAccountNumbers ?? true),
                allowSelfAccess: false,
                ct);
            if (!res.IsSuccess) return res.Error!.ToErrorHttpResult(loc, shared, http);
            var isArabic = !string.Equals(lang, "en", StringComparison.OrdinalIgnoreCase);
            var bytes = renderer.RenderUserStatementPdf(res.Value!, isArabic, actor.ActorRole);
            return Results.File(bytes, "application/pdf", $"{res.Value!.StatementReference}.pdf");
        })
        .WithName("AdminDownloadUserStatementPdf");

        group.MapGet("/treasury/{platformAccountId:guid}/statement/pdf", async (
            Guid platformAccountId,
            DateTimeOffset? fromUtc,
            DateTimeOffset? toUtc,
            string? movementKind,
            string? lang,
            TreasuryControlAndReportsService treasurySvc,
            HamoolaPdfStatementRenderer renderer,
            ICurrentActorContext actor,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await treasurySvc.GetAccountStatementAsync(platformAccountId, fromUtc, toUtc, movementKind, ct);
            if (!res.IsSuccess) return res.Error!.ToErrorHttpResult(loc, shared, http);
            var isArabic = !string.Equals(lang, "en", StringComparison.OrdinalIgnoreCase);
            var bytes = renderer.RenderTreasuryStatementPdf(res.Value!, isArabic, actor.ActorRole);
            return Results.File(bytes, "application/pdf", $"hamoola-treasury-{res.Value!.Account.CurrencyCode}.pdf");
        })
        .WithName("AdminDownloadTreasuryStatementPdf");

        group.MapGet("/trial-balance", async (
            FinancialReportingService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetMultiCurrencyTrialBalanceAsync(ct), http, loc, shared))
            .WithName("AdminGetMultiCurrencyTrialBalance")
            .Produces<ApiResponse<MultiCurrencyTrialBalanceDto>>(StatusCodes.Status200OK);

        group.MapGet("/trial-balance/pdf", async (
            string? lang,
            FinancialReportingService svc,
            HamoolaPdfStatementRenderer renderer,
            ICurrentActorContext actor,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await svc.GetMultiCurrencyTrialBalanceAsync(ct);
            if (!res.IsSuccess) return res.Error!.ToErrorHttpResult(loc, shared, http);
            var isArabic = !string.Equals(lang, "en", StringComparison.OrdinalIgnoreCase);
            var bytes = renderer.RenderTrialBalancePdf(res.Value!, isArabic, actor.ActorRole);
            return Results.File(bytes, "application/pdf", $"{res.Value!.ReportReference}.pdf");
        })
        .WithName("AdminDownloadTrialBalancePdf");

        group.MapGet("/settlements", async (
            string? currencyCode,
            DateTimeOffset? fromUtc,
            DateTimeOffset? toUtc,
            string? kind,
            string? roleGroup,
            Guid? providerId,
            FinancialReportingService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.GetSettlementsReportAsync(currencyCode ?? "YER", fromUtc, toUtc, kind, roleGroup, providerId, ct),
                http, loc, shared))
            .WithName("AdminGetSettlementsReport")
            .Produces<ApiResponse<SettlementsReportDto>>(StatusCodes.Status200OK);

        group.MapGet("/settlements/pdf", async (
            string? currencyCode,
            DateTimeOffset? fromUtc,
            DateTimeOffset? toUtc,
            string? kind,
            string? roleGroup,
            Guid? providerId,
            string? lang,
            FinancialReportingService svc,
            HamoolaPdfStatementRenderer renderer,
            ICurrentActorContext actor,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await svc.GetSettlementsReportAsync(currencyCode ?? "YER", fromUtc, toUtc, kind, roleGroup, providerId, ct);
            if (!res.IsSuccess) return res.Error!.ToErrorHttpResult(loc, shared, http);
            var isArabic = !string.Equals(lang, "en", StringComparison.OrdinalIgnoreCase);
            var bytes = renderer.RenderSettlementsReportPdf(res.Value!, isArabic, actor.ActorRole);
            return Results.File(bytes, "application/pdf", $"{res.Value!.ReportReference}.pdf");
        })
        .WithName("AdminDownloadSettlementsReportPdf");

        group.MapGet("/escrow-aging", async (
            string? currencyCode,
            FinancialReportingService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await svc.GetEscrowAgingReportAsync(currencyCode ?? "YER", ct),
                http, loc, shared))
            .WithName("AdminGetEscrowAgingReport")
            .Produces<ApiResponse<EscrowAgingReportDto>>(StatusCodes.Status200OK);

        group.MapGet("/escrow-aging/pdf", async (
            string? currencyCode,
            string? lang,
            FinancialReportingService svc,
            HamoolaPdfStatementRenderer renderer,
            ICurrentActorContext actor,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await svc.GetEscrowAgingReportAsync(currencyCode ?? "YER", ct);
            if (!res.IsSuccess) return res.Error!.ToErrorHttpResult(loc, shared, http);
            var isArabic = !string.Equals(lang, "en", StringComparison.OrdinalIgnoreCase);
            var bytes = renderer.RenderEscrowAgingPdf(res.Value!, isArabic, actor.ActorRole);
            return Results.File(bytes, "application/pdf", $"{res.Value!.ReportReference}.pdf");
        })
        .WithName("AdminDownloadEscrowAgingPdf");

        group.MapGet("/cashflow/pdf", async (
            string? currencyCode,
            DateTimeOffset? fromUtc,
            DateTimeOffset? toUtc,
            string? lang,
            TreasuryControlAndReportsService treasurySvc,
            HamoolaPdfStatementRenderer renderer,
            ICurrentActorContext actor,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await treasurySvc.GetCashflowAndRevenueReportAsync(currencyCode ?? "YER", fromUtc, toUtc, ct);
            if (!res.IsSuccess) return res.Error!.ToErrorHttpResult(loc, shared, http);
            var isArabic = !string.Equals(lang, "en", StringComparison.OrdinalIgnoreCase);
            var bytes = renderer.RenderCashflowReportPdf(res.Value!, isArabic, actor.ActorRole);
            return Results.File(bytes, "application/pdf", $"hamoola-cashflow-{res.Value!.CurrencyCode}.pdf");
        })
        .WithName("AdminDownloadCashflowReportPdf");

        return endpoints;
    }
}
