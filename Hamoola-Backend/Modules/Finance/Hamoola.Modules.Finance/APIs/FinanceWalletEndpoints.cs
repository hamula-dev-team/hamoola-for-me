using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.Modules.Finance.Application.Features.Providers;
using Hamoola.Modules.Finance.Application.Features.Reporting;
using Hamoola.Modules.Finance.Application.Features.SecurityDeposits;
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

        group.MapGet("/my-statement", async (
            string? currencyCode,
            DateTimeOffset? fromUtc,
            DateTimeOffset? toUtc,
            Guid? userFinancialAccountId,
            Guid? providerId,
            string? movementKind,
            ICurrentActorContext actor,
            FinancialReportingService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var ownerId = actor.AccountId ?? actor.ActorUserId ?? Guid.Empty;
            var res = await svc.GetUserStatementAsync(
                new UserStatementQuery(
                    OwnerAccountId: ownerId,
                    CurrencyCode: currencyCode ?? "YER",
                    FromUtc: fromUtc,
                    ToUtc: toUtc,
                    UserFinancialAccountId: userFinancialAccountId,
                    FinancialProviderId: providerId,
                    MovementKind: movementKind,
                    IncludeFullAccountNumbers: false),
                allowSelfAccess: true,
                ct);
            return EndpointResultMapper.ToOk(res, http, loc, shared);
        })
        .WithName("GetMyFinancialStatement")
        .Produces<ApiResponse<UserAccountStatementDto>>(StatusCodes.Status200OK);

        group.MapGet("/my-statement/pdf", async (
            string? currencyCode,
            DateTimeOffset? fromUtc,
            DateTimeOffset? toUtc,
            Guid? userFinancialAccountId,
            Guid? providerId,
            string? movementKind,
            string? lang,
            ICurrentActorContext actor,
            FinancialReportingService svc,
            HamoolaPdfStatementRenderer renderer,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var ownerId = actor.AccountId ?? actor.ActorUserId ?? Guid.Empty;
            var res = await svc.GetUserStatementAsync(
                new UserStatementQuery(
                    OwnerAccountId: ownerId,
                    CurrencyCode: currencyCode ?? "YER",
                    FromUtc: fromUtc,
                    ToUtc: toUtc,
                    UserFinancialAccountId: userFinancialAccountId,
                    FinancialProviderId: providerId,
                    MovementKind: movementKind,
                    IncludeFullAccountNumbers: false),
                allowSelfAccess: true,
                ct);
            if (!res.IsSuccess) return res.Error!.ToErrorHttpResult(loc, shared, http);
            var isArabic = !string.Equals(lang, "en", StringComparison.OrdinalIgnoreCase);
            var bytes = renderer.RenderUserStatementPdf(res.Value!, isArabic);
            return Results.File(bytes, "application/pdf", $"{res.Value!.StatementReference}.pdf");
        })
        .WithName("DownloadMyFinancialStatementPdf");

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
            .WithSummary("Deactivates a saved financial account if not the last active account and no pending transfer references it.")
            .Produces<ApiResponse<bool>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<bool>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<bool>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<bool>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<bool>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/my-financial-accounts/proofs", async (
            IFormFile file,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            await using var stream = file.OpenReadStream();
            var result = await svc.UploadMyAccountProofAsync(stream, file.FileName, file.Length, ct);
            return EndpointResultMapper.ToCreated(
                result,
                r => $"/api/v1/finance/my-financial-accounts/proofs/{r.ProofAttachmentKey}",
                http,
                loc,
                shared);
        })
            .DisableAntiforgery()
            .WithName("UploadMyFinancialAccountProof")
            .WithSummary("Uploads an ownership proof file (PNG, JPG, WEBP, or PDF up to 5 MB) for a financial account.")
            .Produces<ApiResponse<UploadAccountProofResultDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<UploadAccountProofResultDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<UploadAccountProofResultDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/my-financial-accounts/{accountId:guid}/resubmit", async (
            Guid accountId,
            ResubmitUserFinancialAccountRequest request,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.ResubmitMyFinancialAccountAsync(accountId, request, ct), http, loc, shared))
            .WithName("ResubmitMyFinancialAccount")
            .WithSummary("Resubmits a rejected or disabled financial account with updated ownership proof for review.")
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<UserFinancialAccountDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapGet("/accounts/{accountId:guid}/proof", async (
            Guid accountId,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await svc.OpenAccountProofAsync(accountId, ct);
            if (!res.IsSuccess)
            {
                return EndpointResultMapper.ToOk(res, http, loc, shared);
            }
            return Results.Stream(res.Value.Stream, res.Value.ContentType, enableRangeProcessing: false);
        })
            .WithName("GetFinancialAccountProof")
            .WithSummary("Streams the ownership proof document for the account owner or FinanceAdmin/SuperAdmin only.")
            .Produces(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status404NotFound);

        group.MapPost("/my-topups/receipts", async (
            IFormFile file,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            await using var stream = file.OpenReadStream();
            var result = await svc.UploadMyTopUpReceiptAsync(stream, file.FileName, file.Length, ct);
            return EndpointResultMapper.ToCreated(
                result,
                r => $"/api/v1/finance/my-topups/receipts/{r.ReceiptAttachmentKey}",
                http,
                loc,
                shared);
        })
            .DisableAntiforgery()
            .WithName("UploadMyTopUpReceipt")
            .WithSummary("Uploads a wallet top-up transfer receipt (PNG, JPG, WEBP, or PDF up to 5 MB).")
            .Produces<ApiResponse<UploadTransferReceiptResultDto>>(StatusCodes.Status201Created)
            .Produces<ApiResponse<UploadTransferReceiptResultDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<UploadTransferReceiptResultDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapGet("/topups/{topupRequestId:guid}/receipt", async (
            Guid topupRequestId,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await svc.OpenTopUpReceiptAsync(topupRequestId, ct);
            if (!res.IsSuccess)
            {
                return EndpointResultMapper.ToOk(res, http, loc, shared);
            }
            return Results.Stream(res.Value.Stream, res.Value.ContentType, enableRangeProcessing: false);
        })
            .WithName("GetTopUpReceipt")
            .WithSummary("Streams the top-up receipt image/PDF for the wallet owner or FinanceAdmin/SuperAdmin only.")
            .Produces(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status404NotFound);

        group.MapGet("/payouts/{payoutRequestId:guid}/receipt", async (
            Guid payoutRequestId,
            TopUpsPayoutsService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
        {
            var res = await svc.OpenPayoutReceiptAsync(payoutRequestId, ct);
            if (!res.IsSuccess)
            {
                return EndpointResultMapper.ToOk(res, http, loc, shared);
            }
            return Results.Stream(res.Value.Stream, res.Value.ContentType, enableRangeProcessing: false);
        })
            .WithName("GetPayoutReceipt")
            .WithSummary("Streams the outbound payout disbursement voucher for the wallet owner or FinanceAdmin/SuperAdmin only.")
            .Produces(StatusCodes.Status200OK)
            .Produces(StatusCodes.Status403Forbidden)
            .Produces(StatusCodes.Status404NotFound);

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

        group.MapGet("/my-security-deposit", async (
            string? currencyCode,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.GetMySummaryAsync(currencyCode ?? "YER", ct), http, loc, shared))
            .WithName("GetMySecurityDeposit")
            .WithSummary("Returns the authenticated account's operational security deposit summary, effective policy, and replenishment status.")
            .Produces<ApiResponse<MySecurityDepositSummaryDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<MySecurityDepositSummaryDto>>(StatusCodes.Status403Forbidden);

        group.MapPost("/my-security-deposit/deposit", async (
            SelfServiceSecurityDepositRequest request,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.DepositSelfAsync(request, ct), http, loc, shared))
            .WithName("DepositMySecurityDeposit")
            .WithSummary("Transfers funds from the user's Available wallet bucket to their SecurityDeposit bucket via double-entry ledger commit.")
            .Produces<ApiResponse<MySecurityDepositSummaryDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<MySecurityDepositSummaryDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<MySecurityDepositSummaryDto>>(StatusCodes.Status422UnprocessableEntity);

        group.MapPost("/my-security-deposit/refund", async (
            SelfServiceSecurityDepositRequest request,
            SecurityDepositService svc,
            HttpContext http,
            IStringLocalizer<FinanceResource> loc,
            IStringLocalizer<SharedResource> shared,
            CancellationToken ct) =>
            EndpointResultMapper.ToOk(await svc.RefundSelfAsync(request, ct), http, loc, shared))
            .WithName("RefundMySecurityDeposit")
            .WithSummary("Releases unlocked security deposit back to Available balance when no disputes, obligations, or cooldown block it.")
            .Produces<ApiResponse<MySecurityDepositSummaryDto>>(StatusCodes.Status200OK)
            .Produces<ApiResponse<MySecurityDepositSummaryDto>>(StatusCodes.Status403Forbidden)
            .Produces<ApiResponse<MySecurityDepositSummaryDto>>(StatusCodes.Status409Conflict)
            .Produces<ApiResponse<MySecurityDepositSummaryDto>>(StatusCodes.Status422UnprocessableEntity);

        return endpoints;
    }
}
