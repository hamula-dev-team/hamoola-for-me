using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.Transfers;

/// <summary>
/// Customer wallet payout/withdrawal request mapped to <c>finance.payout_requests</c>.
/// </summary>
public sealed class PayoutRequest
{
    private PayoutRequest() { }

    public Guid PayoutRequestId { get; private set; }
    public Guid WalletId { get; private set; }
    public Guid OwnerAccountId { get; private set; }
    public Guid RequestedByActorUserId { get; private set; }
    public Guid UserFinancialAccountId { get; private set; }
    public Guid? PlatformFinancialAccountId { get; private set; }
    public Guid FinancialProviderId { get; private set; }
    public Guid? ProviderConfigId { get; private set; }

    public string PayoutMethod { get; private set; } = "BankTransfer";
    public string CurrencyCode { get; private set; } = null!;
    public decimal RequestedAmount { get; private set; }
    public decimal ProviderFeeAmount { get; private set; }
    public decimal NetDisbursementAmount { get; private set; }
    public string PayoutStatus { get; private set; } = "PendingFinanceReview";

    public Guid HoldLedgerCommitId { get; private set; }
    public Guid? SettlementLedgerCommitId { get; private set; }
    public Guid? ReversalLedgerCommitId { get; private set; }
    public string? ExternalPayoutReference { get; private set; }
    public string? PayoutReceiptAttachmentKey { get; private set; }

    public Guid? ReviewedByFinanceAdminUserId { get; private set; }
    public DateTimeOffset? ReviewedAtUtc { get; private set; }
    public string? ReviewNotes { get; private set; }
    public DateTimeOffset? DisbursedAtUtc { get; private set; }

    public string IdempotencyKey { get; private set; } = null!;
    public int RequestVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Result<PayoutRequest> Create(
        Guid payoutRequestId,
        Guid walletId,
        Guid ownerAccountId,
        Guid requestedByActorUserId,
        Guid userFinancialAccountId,
        Guid financialProviderId,
        Guid? providerConfigId,
        string payoutMethod,
        string currencyCode,
        decimal requestedAmount,
        decimal providerFeeAmount,
        Guid holdLedgerCommitId,
        string idempotencyKey,
        DateTimeOffset nowUtc)
    {
        if (!WalletTopUpRequest.AllowedMethods.Contains(payoutMethod))
        {
            return Result<PayoutRequest>.Failure(
                new DomainError("Finance.Transfers.InvalidMethod", ErrorKind.Validation));
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<PayoutRequest>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var net = requestedAmount - providerFeeAmount;
        if (requestedAmount <= 0m || providerFeeAmount < 0m || net <= 0m)
        {
            return Result<PayoutRequest>.Failure(
                new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return Result<PayoutRequest>.Failure(
                new DomainError("Finance.Ledger.IdempotencyRequired", ErrorKind.Validation));
        }

        return Result<PayoutRequest>.Success(new PayoutRequest
        {
            PayoutRequestId = payoutRequestId,
            WalletId = walletId,
            OwnerAccountId = ownerAccountId,
            RequestedByActorUserId = requestedByActorUserId,
            UserFinancialAccountId = userFinancialAccountId,
            FinancialProviderId = financialProviderId,
            ProviderConfigId = providerConfigId,
            PayoutMethod = payoutMethod,
            CurrencyCode = normalizedCurrency,
            RequestedAmount = decimal.Round(requestedAmount, 4, MidpointRounding.ToEven),
            ProviderFeeAmount = decimal.Round(providerFeeAmount, 4, MidpointRounding.ToEven),
            NetDisbursementAmount = decimal.Round(net, 4, MidpointRounding.ToEven),
            PayoutStatus = "PendingFinanceReview",
            HoldLedgerCommitId = holdLedgerCommitId,
            IdempotencyKey = idempotencyKey.Trim(),
            RequestVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public Result HoldForProcessing(
        int expectedVersion,
        Guid financeAdminUserId,
        Guid platformFinancialAccountId,
        string? reviewNotes,
        DateTimeOffset nowUtc)
    {
        if (RequestVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (PayoutStatus != "PendingFinanceReview")
        {
            return Result.Failure(new DomainError("Finance.Payouts.InvalidTransition", ErrorKind.Conflict));
        }

        PayoutStatus = "ApprovedProcessing";
        PlatformFinancialAccountId = platformFinancialAccountId;
        ReviewedByFinanceAdminUserId = financeAdminUserId;
        ReviewedAtUtc = nowUtc;
        ReviewNotes = string.IsNullOrWhiteSpace(reviewNotes) ? null : reviewNotes.Trim();
        UpdatedAtUtc = nowUtc;
        RequestVersion++;
        return Result.Success();
    }

    public Result MarkDisbursed(
        int expectedVersion,
        Guid financeAdminUserId,
        Guid platformFinancialAccountId,
        Guid settlementLedgerCommitId,
        string externalPayoutReference,
        string? payoutReceiptAttachmentKey,
        string? reviewNotes,
        DateTimeOffset nowUtc)
    {
        if (RequestVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (PayoutStatus is not ("PendingFinanceReview" or "ApprovedProcessing"))
        {
            return Result.Failure(new DomainError("Finance.Payouts.InvalidTransition", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(externalPayoutReference))
        {
            return Result.Failure(new DomainError("Finance.Payouts.ExternalReferenceRequired", ErrorKind.Validation));
        }

        PayoutStatus = "Disbursed";
        PlatformFinancialAccountId = platformFinancialAccountId;
        SettlementLedgerCommitId = settlementLedgerCommitId;
        ExternalPayoutReference = externalPayoutReference.Trim();
        PayoutReceiptAttachmentKey = string.IsNullOrWhiteSpace(payoutReceiptAttachmentKey) ? null : payoutReceiptAttachmentKey.Trim();
        ReviewedByFinanceAdminUserId = financeAdminUserId;
        ReviewedAtUtc = nowUtc;
        ReviewNotes = string.IsNullOrWhiteSpace(reviewNotes) ? null : reviewNotes.Trim();
        DisbursedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
        RequestVersion++;
        return Result.Success();
    }

    public Result Reject(
        int expectedVersion,
        Guid financeAdminUserId,
        Guid reversalLedgerCommitId,
        string reviewNotes,
        DateTimeOffset nowUtc)
        => TransitionRelease(expectedVersion, "Rejected", financeAdminUserId, reversalLedgerCommitId, reviewNotes, nowUtc);

    public Result MarkFailed(
        int expectedVersion,
        Guid financeAdminUserId,
        Guid reversalLedgerCommitId,
        string reviewNotes,
        DateTimeOffset nowUtc)
        => TransitionRelease(expectedVersion, "Failed", financeAdminUserId, reversalLedgerCommitId, reviewNotes, nowUtc);

    private Result TransitionRelease(
        int expectedVersion,
        string targetStatus,
        Guid financeAdminUserId,
        Guid reversalLedgerCommitId,
        string reviewNotes,
        DateTimeOffset nowUtc)
    {
        if (RequestVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (PayoutStatus is not ("PendingFinanceReview" or "ApprovedProcessing"))
        {
            return Result.Failure(new DomainError("Finance.Payouts.InvalidTransition", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(reviewNotes))
        {
            return Result.Failure(new DomainError("Finance.Wallets.ReasonRequired", ErrorKind.Validation));
        }

        PayoutStatus = targetStatus;
        ReversalLedgerCommitId = reversalLedgerCommitId;
        ReviewedByFinanceAdminUserId = financeAdminUserId;
        ReviewedAtUtc = nowUtc;
        ReviewNotes = reviewNotes.Trim();
        UpdatedAtUtc = nowUtc;
        RequestVersion++;
        return Result.Success();
    }
}
