using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.Ledger;

/// <summary>
/// Double-entry chart-of-accounts record mapped to <c>finance.ledger_accounts</c> (12 columns).
/// </summary>
public sealed class LedgerAccount
{
    private LedgerAccount() { }

    public Guid LedgerAccountId { get; private set; }
    public string AccountCode { get; private set; } = null!;
    public string AccountName { get; private set; } = null!;
    public string AccountType { get; private set; } = null!;
    public Guid? WalletId { get; private set; }
    public string CurrencyCode { get; private set; } = null!;
    public string NormalBalance { get; private set; } = null!;
    public string AccountStatus { get; private set; } = "Active";
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public Guid? CreatedByActorUserId { get; private set; }
    public int ConcurrencyVersion { get; private set; } = 1;

    public static Result<LedgerAccount> CreateForWallet(
        Guid walletId,
        string currencyCode,
        Guid? createdByActorUserId,
        DateTimeOffset nowUtc)
    {
        var normalized = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalized is null)
        {
            return Result<LedgerAccount>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        return Result<LedgerAccount>.Success(new LedgerAccount
        {
            LedgerAccountId = Guid.CreateVersion7(),
            AccountCode = $"WALLET:{walletId:N}",
            AccountName = $"Wallet {normalized}",
            AccountType = "Wallet",
            WalletId = walletId,
            CurrencyCode = normalized,
            NormalBalance = "Credit",
            AccountStatus = "Active",
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
            CreatedByActorUserId = createdByActorUserId,
            ConcurrencyVersion = 1,
        });
    }

    public static Result<LedgerAccount> CreateSystemAccount(
        string accountCode,
        string accountName,
        string currencyCode,
        string normalBalance,
        Guid? createdByActorUserId,
        DateTimeOffset nowUtc)
    {
        var normalized = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalized is null)
        {
            return Result<LedgerAccount>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(accountCode) || string.IsNullOrWhiteSpace(accountName))
        {
            return Result<LedgerAccount>.Failure(
                new DomainError("Finance.Ledger.AccountNotFound", ErrorKind.Validation));
        }

        if (normalBalance is not ("Credit" or "Debit"))
        {
            return Result<LedgerAccount>.Failure(
                new DomainError("Finance.Ledger.InvalidBucketOrSide", ErrorKind.Validation));
        }

        return Result<LedgerAccount>.Success(new LedgerAccount
        {
            LedgerAccountId = Guid.CreateVersion7(),
            AccountCode = accountCode.Trim().ToUpperInvariant(),
            AccountName = accountName.Trim(),
            AccountType = "System",
            WalletId = null,
            CurrencyCode = normalized,
            NormalBalance = normalBalance,
            AccountStatus = "Active",
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
            CreatedByActorUserId = createdByActorUserId,
            ConcurrencyVersion = 1,
        });
    }
}
