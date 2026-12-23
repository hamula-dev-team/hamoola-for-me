using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Finance.Application.Features.Transfers;
using Hamoola.Modules.Finance.Resources;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Localization;

namespace Hamoola.Modules.Finance.APIs;

/// <summary>FinanceAdmin / SuperAdmin queues for wallet top-up approvals and payout disbursements.</summary>
internal static class AdminFinanceTopUpsPayoutsEndpoints
{
    public static IEndpointRouteBuilder MapAdminFinanceTopUpsPayoutsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api/v1/admin/finance")
            .WithTags("Admin Finance - Top-Ups & Payouts");

        group.MapGet("/topups", async (
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListTopUpsForAdminAsync(ct), http, loc, shared))
            .WithName("AdminListWalletTopUps")
            .WithSummary("Lists wallet top-up requests awaiting or completing FinanceAdmin review.")
            .Produces<ApiResponse<IReadOnlyList<WalletTopUpRequestDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<WalletTopUpRequestDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<WalletTopUpRequestDto>>>(StatusCodes.Status403Forbidden);

        group.MapPost("/topups/{topupRequestId:guid}/approve", async (
            Guid topupRequestId,
            ApproveTopUpRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ApproveTopUpAsync(topupRequestId, request, ct), http, loc, shared))
            .WithName("AdminApproveWalletTopUp")
            .WithSummary("Approves a top-up request and posts a balanced double-entry WalletTopUp credit commit.")
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status409Conflict);

        group.MapPost("/topups/{topupRequestId:guid}/reject", async (
            Guid topupRequestId,
            RejectTopUpRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.RejectTopUpAsync(topupRequestId, request, ct), http, loc, shared))
            .WithName("AdminRejectWalletTopUp")
            .WithSummary("Rejects a pending wallet top-up request with mandatory review notes.")
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<WalletTopUpRequestDto>>(StatusCodes.Status409Conflict);

        group.MapGet("/payouts", async (
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ListPayoutsForAdminAsync(ct), http, loc, shared))
            .WithName("AdminListPayoutRequests")
            .WithSummary("Lists customer payout requests across review, processing, disbursement, and reversal states.")
            .Produces<ApiResponse<IReadOnlyList<PayoutRequestDto>>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<IReadOnlyList<PayoutRequestDto>>>(StatusCodes.Status401Unauthorized)
            .Produces<ApiResponse<IReadOnlyList<PayoutRequestDto>>>(StatusCodes.Status403Forbidden);

        group.MapPost("/payouts/{payoutRequestId:guid}/hold-for-processing", async (
            Guid payoutRequestId,
            HoldPayoutForProcessingRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.HoldPayoutForProcessingAsync(payoutRequestId, request, ct), http, loc, shared))
            .WithName("AdminHoldPayoutForProcessing")
            .WithSummary("Assigns a platform payout source account and transitions the payout request to Processing.")
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status409Conflict);

        group.MapPost("/payouts/{payoutRequestId:guid}/disburse", async (
            Guid payoutRequestId,
            DisbursePayoutRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.DisbursePayoutAsync(payoutRequestId, request, ct), http, loc, shared))
            .WithName("AdminDisbursePayoutRequest")
            .WithSummary("Records external disbursement reference and posts a balanced PayoutSettled commit.")
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status409Conflict);

        group.MapPost("/payouts/{payoutRequestId:guid}/reject", async (
            Guid payoutRequestId,
            FailOrRejectPayoutRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.RejectPayoutAsync(payoutRequestId, request, ct), http, loc, shared))
            .WithName("AdminRejectPayoutRequest")
            .WithSummary("Rejects a payout request and releases held funds back to Available balance.")
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status409Conflict);

        group.MapPost("/payouts/{payoutRequestId:guid}/fail", async (
            Guid payoutRequestId,
            FailOrRejectPayoutRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.FailPayoutAsync(payoutRequestId, request, ct), http, loc, shared))
            .WithName("AdminFailPayoutRequest")
            .WithSummary("Marks an external payout transfer as failed and releases held funds back to Available balance.")
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<PayoutRequestDto>>(StatusCodes.Status409Conflict);

        return endpoints;
    }
}
