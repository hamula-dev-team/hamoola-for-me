using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.Treasury;

/// <summary>
/// Immutable bank/wallet statement reconciliation certificate mapped to
/// <c>finance.treasury_reconciliation_snapshots</c>.
/// </summary>
public sealed class TreasuryReconciliationSnapshot
{
    private TreasuryReconciliationSnapshot() { }

    public Guid SnapshotId { get; private set; }
    public Guid PlatformAccountId { get; private set; }
    public string CurrencyCode { get; private set; } = null!;
    public decimal LedgerBalanceAtCheck { get; private set; }
    public decimal ActualReportedBalance { get; private set; }
    public decimal VarianceAmount { get; private set; }
    public string ReconciliationStatus { get; private set; } = "Matched";
    public string? StatementReference { get; private set; }
    public string? Notes { get; private set; }
    public Guid CheckedByActorUserId { get; private set; }
    public DateTimeOffset CheckedAtUtc { get; private set; }

    public static Result<TreasuryReconciliationSnapshot> Create(
        Guid platformAccountId,
        string currencyCode,
        decimal ledgerBalanceAtCheck,
        decimal actualReportedBalance,
        string? statementReference,
        string? notes,
        Guid checkedByActorUserId,
        DateTimeOffset checkedAtUtc)
    {
        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<TreasuryReconciliationSnapshot>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (actualReportedBalance < 0m)
        {
            return Result<TreasuryReconciliationSnapshot>.Failure(
                new DomainError("Finance.Treasury.InvalidReportedBalance", ErrorKind.Validation));
        }

        var roundedLedger = decimal.Round(ledgerBalanceAtCheck, 4, MidpointRounding.ToEven);
        var roundedActual = decimal.Round(actualReportedBalance, 4, MidpointRounding.ToEven);
        var variance = roundedActual - roundedLedger;
        var status = variance == 0m ? "Matched" : "Discrepancy";

        var trimmedRef = string.IsNullOrWhiteSpace(statementReference) ? null : statementReference.Trim();
        if (trimmedRef is { Length: > 128 })
        {
            trimmedRef = trimmedRef[..128];
        }

        return Result<TreasuryReconciliationSnapshot>.Success(new TreasuryReconciliationSnapshot
        {
            SnapshotId = Guid.CreateVersion7(),
            PlatformAccountId = platformAccountId,
            CurrencyCode = normalizedCurrency,
            LedgerBalanceAtCheck = roundedLedger,
            ActualReportedBalance = roundedActual,
            VarianceAmount = variance,
            ReconciliationStatus = status,
            StatementReference = trimmedRef,
            Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
            CheckedByActorUserId = checkedByActorUserId,
            CheckedAtUtc = checkedAtUtc,
        });
    }
}
