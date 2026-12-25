using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Finance.Application.Features.Escrow;
using Hamoola.Modules.Finance.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Finance.APIs;

internal static class AdminFinanceEscrowEndpoints
{
    public static void MapAdminFinanceEscrowEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/admin/finance")
            .WithTags("Admin Finance — Escrow, Sagas & Outbox");

        group.MapGet("/escrows", async (
            string? stage,
            Guid? loadId,
            int? page,
            int? pageSize,
            EscrowOperationsAdminService service,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var resolvedPage = page is > 0 ? page.Value : 1;
            var resolvedPageSize = pageSize is > 0 ? pageSize.Value : 20;
            var res = await service.ListEscrowsAsync(stage, loadId, resolvedPage, resolvedPageSize, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<EscrowOperationSummaryDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        group.MapGet("/sagas", async (
            string? status,
            int? page,
            int? pageSize,
            EscrowOperationsAdminService service,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var resolvedPage = page is > 0 ? page.Value : 1;
            var resolvedPageSize = pageSize is > 0 ? pageSize.Value : 20;
            var res = await service.ListSagasAsync(status, resolvedPage, resolvedPageSize, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<CompensationSagaSummaryDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        group.MapGet("/sagas/{sagaId:guid}", async (
            Guid sagaId,
            EscrowOperationsAdminService service,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.GetSagaDetailsAsync(sagaId, ct),
                http, loc, shared));

        group.MapPost("/sagas/{sagaId:guid}/retry", async (
            Guid sagaId,
            AdminRetrySagaRequest? request,
            EscrowOperationsAdminService service,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.RetrySagaAsync(sagaId, request ?? new AdminRetrySagaRequest(null), ct),
                http, loc, shared));

        group.MapGet("/outbox", async (
            string? status,
            int? page,
            int? pageSize,
            EscrowOperationsAdminService service,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var resolvedPage = page is > 0 ? page.Value : 1;
            var resolvedPageSize = pageSize is > 0 ? pageSize.Value : 20;
            var res = await service.ListOutboxAsync(status, resolvedPage, resolvedPageSize, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<FinanceOutboxSummaryDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        group.MapPost("/outbox/{outboxMessageId:guid}/requeue", async (
            Guid outboxMessageId,
            AdminRequeueOutboxRequest? request,
            EscrowOperationsAdminService service,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.RequeueDeadLetterAsync(outboxMessageId, request, ct),
                http, loc, shared));
    }
}
