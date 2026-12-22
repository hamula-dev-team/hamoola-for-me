using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.Transfers;

/// <summary>
/// Customer wallet top-up request mapped to <c>finance.wallet_topup_requests</c>.
/// </summary>
public sealed class WalletTopUpRequest
{
    public static readonly HashSet<string> AllowedMethods = new(StringComparer.Ordinal)
    {
        "BankTransfer",
        "WalletTransfer",
        "MerchantPosPayment",
        "RemittanceTransfer",
        "AutomatedGateway",
    };

    private WalletTopUpRequest() { }

    public Guid TopupRequestId { get; private set; }
    public Guid WalletId { get; private set; }
    public Guid OwnerAccountId { get; private set; }
    public Guid RequestedByActorUserId { get; private set; }
    public Guid? UserFinancialAccountId { get; private set; }
    public Guid PlatformFinancialAccountId { get; private set; }
    public Guid FinancialProviderId { get; private set; }
    public Guid? ProviderConfigId { get; private set; }

    public string TopupMethod { get; private set; } = "BankTransfer";
    public string CurrencyCode { get; private set; } = null!;
    public decimal Amount { get; private set; }
    public string? ExternalReferenceNumber { get; private set; }
    public string? ReceiptAttachmentKey { get; private set; }
    public string? SenderReferenceHint { get; private set; }
    public string? UserNotes { get; private set; }
    public string TopupStatus { get; private set; } = "PendingFinanceReview";

    public Guid? ReviewedByFinanceAdminUserId { get; private set; }
    public DateTimeOffset? ReviewedAtUtc { get; private set; }
    public string? ReviewNotes { get; private set; }
    public Guid? CreditLedgerCommitId { get; private set; }

    public string IdempotencyKey { get; private set; } = null!;
    public int RequestVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public DateTimeOffset? CreditedAtUtc { get; private set; }

    public static Result<WalletTopUpRequest> Create(
        Guid walletId,
        Guid ownerAccountId,
        Guid requestedByActorUserId,
        Guid? userFinancialAccountId,
        Guid platformFinancialAccountId,
        Guid financialProviderId,
        Guid? providerConfigId,
        string topupMethod,
        string currencyCode,
        decimal amount,
        string? externalReferenceNumber,
        string? receiptAttachmentKey,
        string? senderReferenceHint,
        string? userNotes,
        string idempotencyKey,
        DateTimeOffset nowUtc)
    {
        if (!AllowedMethods.Contains(topupMethod))
        {
            return Result<WalletTopUpRequest>.Failure(
                new DomainError("Finance.Transfers.InvalidMethod", ErrorKind.Validation));
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<WalletTopUpRequest>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (amount <= 0m)
        {
            return Result<WalletTopUpRequest>.Failure(
                new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return Result<WalletTopUpRequest>.Failure(
                new DomainError("Finance.Ledger.IdempotencyRequired", ErrorKind.Validation));
        }

        var extRef = string.IsNullOrWhiteSpace(externalReferenceNumber) ? null : externalReferenceNumber.Trim();
        var receiptKey = string.IsNullOrWhiteSpace(receiptAttachmentKey) ? null : receiptAttachmentKey.Trim();
        if (topupMethod != "AutomatedGateway" && (extRef is null || receiptKey is null))
        {
            return Result<WalletTopUpRequest>.Failure(
                new DomainError("Finance.TopUps.ReceiptAndReferenceRequired", ErrorKind.Validation));
        }

        return Result<WalletTopUpRequest>.Success(new WalletTopUpRequest
        {
            TopupRequestId = Guid.CreateVersion7(),
            WalletId = walletId,
            OwnerAccountId = ownerAccountId,
            RequestedByActorUserId = requestedByActorUserId,
            UserFinancialAccountId = userFinancialAccountId,
            PlatformFinancialAccountId = platformFinancialAccountId,
            FinancialProviderId = financialProviderId,
            ProviderConfigId = providerConfigId,
            TopupMethod = topupMethod,
            CurrencyCode = normalizedCurrency,
            Amount = decimal.Round(amount, 4, MidpointRounding.ToEven),
            ExternalReferenceNumber = extRef,
            ReceiptAttachmentKey = receiptKey,
            SenderReferenceHint = string.IsNullOrWhiteSpace(senderReferenceHint) ? null : senderReferenceHint.Trim(),
            UserNotes = string.IsNullOrWhiteSpace(userNotes) ? null : userNotes.Trim(),
            TopupStatus = topupMethod == "AutomatedGateway" ? "PendingPayment" : "PendingFinanceReview",
            IdempotencyKey = idempotencyKey.Trim(),
            RequestVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public Result Approve(
        int expectedVersion,
        Guid financeAdminUserId,
        Guid creditLedgerCommitId,
        string? reviewNotes,
        DateTimeOffset nowUtc)
    {
        if (RequestVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (TopupStatus != "PendingFinanceReview")
        {
            return Result.Failure(new DomainError("Finance.TopUps.NotReviewable", ErrorKind.Conflict));
        }

        TopupStatus = "ApprovedCredited";
        ReviewedByFinanceAdminUserId = financeAdminUserId;
        ReviewedAtUtc = nowUtc;
        ReviewNotes = string.IsNullOrWhiteSpace(reviewNotes) ? null : reviewNotes.Trim();
        CreditLedgerCommitId = creditLedgerCommitId;
        CreditedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
        RequestVersion++;
        return Result.Success();
    }

    public Result Reject(
        int expectedVersion,
        Guid financeAdminUserId,
        string reviewNotes,
        DateTimeOffset nowUtc)
    {
        if (RequestVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (TopupStatus != "PendingFinanceReview")
        {
            return Result.Failure(new DomainError("Finance.TopUps.NotReviewable", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(reviewNotes))
        {
            return Result.Failure(new DomainError("Finance.Wallets.ReasonRequired", ErrorKind.Validation));
        }

        TopupStatus = "Rejected";
        ReviewedByFinanceAdminUserId = financeAdminUserId;
        ReviewedAtUtc = nowUtc;
        ReviewNotes = reviewNotes.Trim();
        UpdatedAtUtc = nowUtc;
        RequestVersion++;
        return Result.Success();
    }
}
