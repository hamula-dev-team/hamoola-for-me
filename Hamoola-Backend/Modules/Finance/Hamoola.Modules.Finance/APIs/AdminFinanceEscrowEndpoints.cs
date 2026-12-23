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
            int page,
            int pageSize,
            EscrowOperationsAdminService service,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await service.ListEscrowsAsync(stage, loadId, page == 0 ? 1 : page, pageSize == 0 ? 20 : pageSize, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<EscrowOperationSummaryDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        group.MapGet("/sagas", async (
            string? status,
            int page,
            int pageSize,
            EscrowOperationsAdminService service,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await service.ListSagasAsync(status, page == 0 ? 1 : page, pageSize == 0 ? 20 : pageSize, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<CompensationSagaSummaryDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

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
            int page,
            int pageSize,
            EscrowOperationsAdminService service,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await service.ListOutboxAsync(status, page == 0 ? 1 : page, pageSize == 0 ? 20 : pageSize, ct);
            if (!res.IsSuccess) return res.Error.ToErrorHttpResult(loc, shared, http);
            return Results.Ok(ApiResponse<IReadOnlyList<FinanceOutboxSummaryDto>>.Ok(
                res.Value.Items, meta: res.Value.Meta, traceId: EndpointResultMapper.ResolveTraceId(http)));
        });

        group.MapPost("/outbox/{outboxMessageId:guid}/requeue", async (
            Guid outboxMessageId,
            EscrowOperationsAdminService service,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(
                await service.RequeueDeadLetterAsync(outboxMessageId, ct),
                http, loc, shared));
    }
}
