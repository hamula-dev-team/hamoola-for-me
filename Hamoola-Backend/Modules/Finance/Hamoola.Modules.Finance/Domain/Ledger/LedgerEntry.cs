using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.Ledger;

/// <summary>
/// Immutable append-only ledger entry line mapped to <c>finance.ledger_entries</c> (12 columns).
/// </summary>
public sealed class LedgerEntry
{
    private LedgerEntry() { }

    public Guid LedgerEntryId { get; private set; }
    public Guid LedgerCommitId { get; private set; }
    public int LineNumber { get; private set; }
    public Guid LedgerAccountId { get; private set; }
    public Guid? WalletId { get; private set; }
    public string BalanceBucket { get; private set; } = null!;
    public string EntrySide { get; private set; } = null!;
    public decimal Amount { get; private set; }
    public string CurrencyCode { get; private set; } = null!;
    public long LedgerSequence { get; private set; }
    public string? EntryMemo { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static Result<LedgerEntry> Create(
        Guid ledgerCommitId,
        int lineNumber,
        Guid ledgerAccountId,
        Guid? walletId,
        string balanceBucket,
        string entrySide,
        decimal amount,
        string currencyCode,
        long ledgerSequence,
        string? entryMemo,
        DateTimeOffset nowUtc)
    {
        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<LedgerEntry>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (lineNumber < 1 || amount <= 0m || ledgerSequence < 1)
        {
            return Result<LedgerEntry>.Failure(
                new DomainError("Finance.Ledger.InvalidLines", ErrorKind.Validation));
        }

        if (entrySide is not ("Debit" or "Credit"))
        {
            return Result<LedgerEntry>.Failure(
                new DomainError("Finance.Ledger.InvalidBucketOrSide", ErrorKind.Validation));
        }

        var validBucketPair = walletId is null
            ? balanceBucket == "NotApplicable"
            : balanceBucket is "Available" or "Held" or "SecurityDeposit";

        if (!validBucketPair)
        {
            return Result<LedgerEntry>.Failure(
                new DomainError("Finance.Ledger.InvalidBucketOrSide", ErrorKind.Validation));
        }

        return Result<LedgerEntry>.Success(new LedgerEntry
        {
            LedgerEntryId = Guid.CreateVersion7(),
            LedgerCommitId = ledgerCommitId,
            LineNumber = lineNumber,
            LedgerAccountId = ledgerAccountId,
            WalletId = walletId,
            BalanceBucket = balanceBucket,
            EntrySide = entrySide,
            Amount = decimal.Round(amount, 4, MidpointRounding.ToEven),
            CurrencyCode = normalizedCurrency,
            LedgerSequence = ledgerSequence,
            EntryMemo = string.IsNullOrWhiteSpace(entryMemo) ? null : entryMemo.Trim(),
            CreatedAtUtc = nowUtc,
        });
    }
}
