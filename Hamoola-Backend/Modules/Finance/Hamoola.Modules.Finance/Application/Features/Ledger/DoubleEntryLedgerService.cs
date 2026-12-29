using System.Security.Cryptography;
using System.Text;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.Ledger;

internal sealed record PostLedgerCommitCommand(
    string IdempotencyScope,
    string IdempotencyKey,
    string SourceOperationType,
    Guid SourceOperationId,
    string CommitType,
    string CurrencyCode,
    Guid CreatedByActorUserId,
    string? Notes,
    IReadOnlyList<PostLedgerLineCommand> Lines,
    Guid? ReversesLedgerCommitId = null,
    bool AllowDebitWhenFrozen = false);

internal sealed record PostLedgerLineCommand(
    Guid LedgerAccountId,
    string BalanceBucket,
    string EntrySide,
    decimal Amount,
    string? EntryMemo = null);

/// <summary>
/// Atomic double-entry ledger engine enforcing balanced commits, deterministic wallet row locking,
/// SHA-256 idempotency verification, and append-only commit reversal semantics.
/// </summary>
internal sealed class DoubleEntryLedgerService(
    IFinanceDbContext db,
    ILedgerSequenceGenerator sequenceGenerator,
    IFinanceTransactionRunner transactionRunner,
    TimeProvider timeProvider)
{
    public const string TopUpClearingCode = "SYS:TOPUP_CLEARING";
    public const string PayoutClearingCode = "SYS:PAYOUT_CLEARING";
    public const string AdjustmentOffsetCode = "SYS:ADJUSTMENT_OFFSET";
    public const string PlatformFeeRevenueCode = "SYS:PLATFORM_FEE_REVENUE";
    public const string PlatformTreasuryEquityCode = "SYS:PLATFORM_TREASURY_EQUITY";
    public const string TreasuryTransferFeeExpenseCode = "SYS:TREASURY_TRANSFER_FEE_EXPENSE";
    public static string PlatformPenaltyRevenueCode(string currencyCode)
        => $"SYS:REV:PENALTIES:{currencyCode.Trim().ToUpperInvariant()}";

    public async Task<Result<(Wallet Wallet, LedgerAccount LedgerAccount)>> EnsureWalletWithLedgerAccountAsync(
        Guid ownerAccountId,
        string currencyCode,
        Guid? actorUserId,
        CancellationToken ct = default)
    {
        var normalized = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalized is null)
        {
            return Result<(Wallet, LedgerAccount)>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var existingWallet = await db.Wallets
            .FirstOrDefaultAsync(w => w.OwnerAccountId == ownerAccountId && w.CurrencyCode == normalized, ct);

        var nowUtc = timeProvider.GetUtcNow();
        if (existingWallet is null)
        {
            var walletRes = Wallet.CreateActive(ownerAccountId, normalized, nowUtc);
            if (!walletRes.IsSuccess)
            {
                return Result<(Wallet, LedgerAccount)>.Failure(walletRes.Error!);
            }

            // Use PostgreSQL conflict-safe insert scoped strictly to (owner_account_id, currency_code)
            // so concurrent callers serialize safely without aborting the transaction or swallowing other 23505 errors.
            await transactionRunner.InsertWalletIfAbsentAsync(walletRes.Value!, ct);
            existingWallet = await db.Wallets
                .FirstOrDefaultAsync(w => w.OwnerAccountId == ownerAccountId && w.CurrencyCode == normalized, ct);

            if (existingWallet is null)
            {
                return Result<(Wallet, LedgerAccount)>.Failure(
                    new DomainError("Finance.Wallets.NotFound", ErrorKind.Conflict));
            }
        }

        var existingAccount = await db.LedgerAccounts
            .FirstOrDefaultAsync(a => a.WalletId == existingWallet.WalletId, ct);

        if (existingAccount is null)
        {
            var createdAccount = LedgerAccount.CreateForWallet(existingWallet.WalletId, normalized, actorUserId, nowUtc);
            if (!createdAccount.IsSuccess)
            {
                return Result<(Wallet, LedgerAccount)>.Failure(createdAccount.Error!);
            }

            // Use partial unique index conflict target (wallet_id) WHERE wallet_id IS NOT NULL
            // so concurrent initialization creates exactly one linked wallet ledger account.
            await transactionRunner.InsertWalletLedgerAccountIfAbsentAsync(createdAccount.Value!, ct);
            existingAccount = await db.LedgerAccounts
                .FirstOrDefaultAsync(a => a.WalletId == existingWallet.WalletId, ct);

            if (existingAccount is null)
            {
                return Result<(Wallet, LedgerAccount)>.Failure(
                    new DomainError("Finance.Ledger.AccountNotFound", ErrorKind.Conflict));
            }
        }

        return Result<(Wallet, LedgerAccount)>.Success((existingWallet, existingAccount));
    }

    public async Task<Result<LedgerAccount>> EnsureSystemLedgerAccountAsync(
        string accountCode,
        string accountName,
        string currencyCode,
        string normalBalance,
        Guid? actorUserId,
        CancellationToken ct = default)
    {
        var normalized = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalized is null)
        {
            return Result<LedgerAccount>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var code = accountCode.Trim().ToUpperInvariant();
        var existing = await db.LedgerAccounts
            .FirstOrDefaultAsync(a => a.AccountCode == code && a.CurrencyCode == normalized, ct);
        if (existing is not null)
        {
            return Result<LedgerAccount>.Success(existing);
        }

        var created = LedgerAccount.CreateSystemAccount(code, accountName, normalized, normalBalance, actorUserId, timeProvider.GetUtcNow());
        if (!created.IsSuccess)
        {
            return Result<LedgerAccount>.Failure(created.Error!);
        }

        db.LedgerAccounts.Add(created.Value!);
        await db.SaveChangesAsync(ct);
        return Result<LedgerAccount>.Success(created.Value!);
    }

    public Task<Result<LedgerCommit>> PostBalancedCommitAsync(
        PostLedgerCommitCommand command,
        CancellationToken ct = default)
        => transactionRunner.ExecuteAsync(token => PostBalancedCommitCoreAsync(command, token), ct);

    private async Task<Result<LedgerCommit>> PostBalancedCommitCoreAsync(
        PostLedgerCommitCommand command,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(command.IdempotencyScope) || string.IsNullOrWhiteSpace(command.IdempotencyKey))
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.IdempotencyRequired", ErrorKind.Validation));
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(command.CurrencyCode);
        if (normalizedCurrency is null)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (command.Lines.Count < 2)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.InvalidLines", ErrorKind.Validation));
        }

        var scope = command.IdempotencyScope.Trim();
        var key = command.IdempotencyKey.Trim();
        var requestHash = ComputeRequestHash(command, normalizedCurrency);

        var existingCommit = await db.LedgerCommits
            .Include(c => c.Entries)
            .FirstOrDefaultAsync(c => c.IdempotencyScope == scope && c.IdempotencyKey == key, ct);

        if (existingCommit is not null)
        {
            if (existingCommit.RequestHash.AsSpan().SequenceEqual(requestHash))
            {
                return Result<LedgerCommit>.Success(existingCommit);
            }

            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.IdempotencyKeyPayloadMismatch", ErrorKind.Conflict));
        }

        var accountIds = command.Lines.Select(l => l.LedgerAccountId).Distinct().ToList();
        var accounts = await db.LedgerAccounts
            .Where(a => accountIds.Contains(a.LedgerAccountId))
            .ToDictionaryAsync(a => a.LedgerAccountId, ct);

        if (accounts.Count != accountIds.Count)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.AccountNotFound", ErrorKind.NotFound));
        }

        foreach (var account in accounts.Values)
        {
            if (!string.Equals(account.CurrencyCode, normalizedCurrency, StringComparison.OrdinalIgnoreCase))
            {
                return Result<LedgerCommit>.Failure(
                    new DomainError("Finance.Ledger.CurrencyMismatch", ErrorKind.Validation));
            }

            if (account.AccountStatus == "Closed")
            {
                return Result<LedgerCommit>.Failure(
                    new DomainError("Finance.Ledger.AccountInactive", ErrorKind.Conflict));
            }
        }

        var walletIds = accounts.Values
            .Where(a => a.WalletId.HasValue)
            .Select(a => a.WalletId!.Value)
            .Distinct()
            .OrderBy(id => id)
            .ToList();

        if (walletIds.Count > 0)
        {
            await transactionRunner.LockWalletsAsync(walletIds, ct);
        }

        var wallets = walletIds.Count == 0
            ? new Dictionary<Guid, Wallet>()
            : await db.Wallets
                .Where(w => walletIds.Contains(w.WalletId))
                .ToDictionaryAsync(w => w.WalletId, ct);

        if (wallets.Count != walletIds.Count)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Wallets.NotFound", ErrorKind.NotFound));
        }

        var sequence = await sequenceGenerator.NextSequenceAsync(ct);
        var nowUtc = timeProvider.GetUtcNow();

        var entryDrafts = new List<LedgerEntryDraft>(command.Lines.Count);
        foreach (var line in command.Lines)
        {
            var account = accounts[line.LedgerAccountId];
            var normalizedBucket = account.WalletId.HasValue ? line.BalanceBucket : "NotApplicable";
            entryDrafts.Add(new LedgerEntryDraft(
                account.LedgerAccountId,
                account.WalletId,
                normalizedBucket,
                line.EntrySide,
                line.Amount,
                normalizedCurrency,
                line.EntryMemo));
        }

        var commitReference = $"LC-{nowUtc:yyMMdd}-{sequence:D8}";
        var commitRes = LedgerCommit.CreatePosted(
            commitReference,
            scope,
            key,
            requestHash,
            command.SourceOperationType,
            command.SourceOperationId,
            command.CommitType,
            normalizedCurrency,
            sequence,
            command.ReversesLedgerCommitId,
            command.CreatedByActorUserId,
            command.Notes,
            entryDrafts,
            nowUtc);

        if (!commitRes.IsSuccess)
        {
            return Result<LedgerCommit>.Failure(commitRes.Error!);
        }

        var commit = commitRes.Value!;
        foreach (var entry in commit.Entries)
        {
            if (!entry.WalletId.HasValue) continue;
            var wallet = wallets[entry.WalletId.Value];
            var deltaRes = wallet.ApplyLedgerDelta(
                entry.BalanceBucket,
                entry.EntrySide,
                entry.Amount,
                sequence,
                nowUtc,
                command.AllowDebitWhenFrozen);

            if (!deltaRes.IsSuccess)
            {
                return Result<LedgerCommit>.Failure(deltaRes.Error!);
            }
        }

        db.LedgerCommits.Add(commit);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }
        catch (DbUpdateException)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.DuplicateCommit", ErrorKind.Conflict));
        }

        return Result<LedgerCommit>.Success(commit);
    }

    public Task<Result<LedgerCommit>> ReverseCommitAsync(
        Guid ledgerCommitId,
        string reason,
        Guid actorUserId,
        CancellationToken ct = default)
        => transactionRunner.ExecuteAsync(token => ReverseCommitCoreAsync(ledgerCommitId, reason, actorUserId, token), ct);

    private async Task<Result<LedgerCommit>> ReverseCommitCoreAsync(
        Guid ledgerCommitId,
        string reason,
        Guid actorUserId,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(reason))
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.ReasonRequired", ErrorKind.Validation));
        }

        var original = await db.LedgerCommits
            .Include(c => c.Entries)
            .FirstOrDefaultAsync(c => c.LedgerCommitId == ledgerCommitId, ct);

        if (original is null)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.NotFound", ErrorKind.NotFound));
        }

        if (original.CreatedByActorUserId == actorUserId)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Access.SelfOwnedCommitReversalForbidden", ErrorKind.Forbidden));
        }

        if (original.ReversesLedgerCommitId.HasValue)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.CannotReverseReversal", ErrorKind.Conflict));
        }

        var alreadyReversed = await db.LedgerCommits
            .AsNoTracking()
            .AnyAsync(c => c.ReversesLedgerCommitId == ledgerCommitId, ct);

        if (alreadyReversed)
        {
            return Result<LedgerCommit>.Failure(
                new DomainError("Finance.Ledger.AlreadyReversed", ErrorKind.Conflict));
        }

        var flippedLines = original.Entries
            .OrderBy(e => e.LineNumber)
            .Select(e => new PostLedgerLineCommand(
                e.LedgerAccountId,
                e.BalanceBucket,
                e.EntrySide == "Debit" ? "Credit" : "Debit",
                e.Amount,
                $"Reversal of {original.CommitReference}: {reason.Trim()}"))
            .ToList();

        return await PostBalancedCommitCoreAsync(
            new PostLedgerCommitCommand(
                IdempotencyScope: "LedgerReversal",
                IdempotencyKey: $"rev:{original.LedgerCommitId:N}",
                SourceOperationType: "LedgerReversal",
                SourceOperationId: original.LedgerCommitId,
                CommitType: original.CommitType,
                CurrencyCode: original.CurrencyCode,
                CreatedByActorUserId: actorUserId,
                Notes: reason.Trim(),
                Lines: flippedLines,
                ReversesLedgerCommitId: original.LedgerCommitId,
                AllowDebitWhenFrozen: true),
            ct);
    }

    internal static byte[] ComputeRequestHash(PostLedgerCommitCommand command, string normalizedCurrency)
    {
        var sb = new StringBuilder();
        sb.Append(command.SourceOperationType.Trim()).Append('|')
            .Append(command.SourceOperationId.ToString("N")).Append('|')
            .Append(command.CommitType).Append('|')
            .Append(normalizedCurrency).Append('|')
            .Append(command.ReversesLedgerCommitId?.ToString("N") ?? string.Empty).Append('|');

        foreach (var line in command.Lines
            .OrderBy(l => l.LedgerAccountId)
            .ThenBy(l => l.BalanceBucket, StringComparer.Ordinal)
            .ThenBy(l => l.EntrySide, StringComparer.Ordinal)
            .ThenBy(l => l.Amount))
        {
            sb.Append(line.LedgerAccountId.ToString("N")).Append(':')
                .Append(line.BalanceBucket).Append(':')
                .Append(line.EntrySide).Append(':')
                .Append(decimal.Round(line.Amount, 4, MidpointRounding.ToEven).ToString("0.0000", System.Globalization.CultureInfo.InvariantCulture))
                .Append(';');
        }

        return SHA256.HashData(Encoding.UTF8.GetBytes(sb.ToString()));
    }
}
