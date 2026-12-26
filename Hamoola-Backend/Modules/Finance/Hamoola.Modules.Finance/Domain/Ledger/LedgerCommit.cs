using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.Ledger;

/// <summary>
/// Immutable double-entry ledger commit header mapped to <c>finance.ledger_commits</c> (19 columns).
/// Once posted, rows are protected by PostgreSQL trigger <c>trg_ledger_commits_posted_immutable</c>.
/// </summary>
public sealed class LedgerCommit
{
    public static readonly HashSet<string> AllowedCommitTypes = new(StringComparer.Ordinal)
    {
        "WalletTopUp",
        "PublishPreHold",
        "PublishPreHoldRelease",
        "EscrowHold",
        "EscrowRelease",
        "EscrowCompensation",
        "EscrowDisposition",
        "PayoutHold",
        "PayoutSettled",
        "PayoutReleasedBack",
        "Adjustment",
        "TreasuryTransfer",
        "TreasuryFunding",
        "SecurityDepositLock",
        "SecurityDepositRelease",
        "SecurityDepositSlash",
    };

    private readonly List<LedgerEntry> _entries = [];

    private LedgerCommit() { }

    public Guid LedgerCommitId { get; private set; }
    public string CommitReference { get; private set; } = null!;
    public string IdempotencyScope { get; private set; } = null!;
    public string IdempotencyKey { get; private set; } = null!;
    public byte[] RequestHash { get; private set; } = null!;
    public short RequestHashVersion { get; private set; } = 1;
    public string SourceOperationType { get; private set; } = null!;
    public Guid SourceOperationId { get; private set; }
    public string CommitType { get; private set; } = null!;
    public string CurrencyCode { get; private set; } = null!;
    public decimal TotalDebitAmount { get; private set; }
    public decimal TotalCreditAmount { get; private set; }
    public string CommitStatus { get; private set; } = "Posted";
    public long PostedSequence { get; private set; }
    public Guid? ReversesLedgerCommitId { get; private set; }
    public Guid CreatedByActorUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset PostedAtUtc { get; private set; }
    public string? Notes { get; private set; }

    public IReadOnlyList<LedgerEntry> Entries => _entries;

    public static Result<LedgerCommit> CreatePosted(
        string commitReference,
        string idempotencyScope,
        string idempotencyKey,
        byte[] requestHash,
        string sourceOperationType,
        Guid sourceOperationId,
        string commitType,
        string currencyCode,
        long postedSequence,
        Guid? reversesLedgerCommitId,
        Guid createdByActorUserId,
        string? notes,
        IReadOnlyList<LedgerEntryDraft> lines,
        DateTimeOffset nowUtc)
    {
        if (string.IsNullOrWhiteSpace(idempotencyScope) || string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.IdempotencyRequired", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(commitReference) || requestHash.Length != 32)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.InvalidLines", ErrorKind.Validation));
        }

        if (!AllowedCommitTypes.Contains(commitType))
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.InvalidCommitType", ErrorKind.Validation));
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (lines.Count < 2 || postedSequence < 1)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.InvalidLines", ErrorKind.Validation));
        }

        var commitId = Guid.CreateVersion7();
        if (reversesLedgerCommitId.HasValue && reversesLedgerCommitId.Value == commitId)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.CannotReverseReversal", ErrorKind.Validation));
        }

        decimal totalDebit = 0m;
        decimal totalCredit = 0m;
        var builtEntries = new List<LedgerEntry>(lines.Count);

        for (var i = 0; i < lines.Count; i++)
        {
            var draft = lines[i];
            if (!string.Equals(draft.CurrencyCode, normalizedCurrency, StringComparison.OrdinalIgnoreCase))
            {
                return Result<LedgerCommit>.Failure(
                    new DomainError("Finance.Ledger.CurrencyMismatch", ErrorKind.Validation));
            }

            var entryRes = LedgerEntry.Create(
                commitId,
                i + 1,
                draft.LedgerAccountId,
                draft.WalletId,
                draft.BalanceBucket,
                draft.EntrySide,
                draft.Amount,
                normalizedCurrency,
                postedSequence,
                draft.EntryMemo,
                nowUtc);

            if (!entryRes.IsSuccess)
            {
                return Result<LedgerCommit>.Failure(entryRes.Error!);
            }

            var entry = entryRes.Value!;
            if (entry.EntrySide == "Debit") totalDebit += entry.Amount;
            else totalCredit += entry.Amount;
            builtEntries.Add(entry);
        }

        if (totalDebit <= 0m || totalCredit <= 0m || totalDebit != totalCredit)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.UnbalancedCommit", ErrorKind.Unprocessable));
        }

        var commit = new LedgerCommit
        {
            LedgerCommitId = commitId,
            CommitReference = commitReference.Trim(),
            IdempotencyScope = idempotencyScope.Trim(),
            IdempotencyKey = idempotencyKey.Trim(),
            RequestHash = requestHash.ToArray(),
            RequestHashVersion = 1,
            SourceOperationType = sourceOperationType.Trim(),
            SourceOperationId = sourceOperationId,
            CommitType = commitType,
            CurrencyCode = normalizedCurrency,
            TotalDebitAmount = totalDebit,
            TotalCreditAmount = totalCredit,
            CommitStatus = "Posted",
            PostedSequence = postedSequence,
            ReversesLedgerCommitId = reversesLedgerCommitId,
            CreatedByActorUserId = createdByActorUserId,
            CreatedAtUtc = nowUtc,
            PostedAtUtc = nowUtc,
            Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
        };

        commit._entries.AddRange(builtEntries);
        return Result<LedgerCommit>.Success(commit);
    }
}

/// <summary>Validated line draft supplied to <see cref="LedgerCommit.CreatePosted"/>.</summary>
public sealed record LedgerEntryDraft(
    Guid LedgerAccountId,
    Guid? WalletId,
    string BalanceBucket,
    string EntrySide,
    decimal Amount,
    string CurrencyCode,
    string? EntryMemo = null);
