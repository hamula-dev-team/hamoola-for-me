using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Domain.Ledger;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence;

/// <summary>
/// Wraps ledger mutations in short PostgreSQL transactions with deterministic ascending
/// <c>SELECT ... FOR UPDATE</c> row locking on touched wallets to eliminate deadlocks.
/// </summary>
internal sealed class PostgresFinanceTransactionRunner(FinanceDbContext db) : IFinanceTransactionRunner
{
    public async Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> action, CancellationToken ct = default)
    {
        if (db.Database.CurrentTransaction is not null)
        {
            return await action(ct);
        }

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var result = await action(ct);
        if (result is Result { IsFailure: true })
        {
            await tx.RollbackAsync(ct);
            db.ChangeTracker.Clear();
            return result;
        }

        await tx.CommitAsync(ct);
        return result;
    }

    public async Task LockWalletsAsync(IReadOnlyCollection<Guid> walletIds, CancellationToken ct = default)
    {
        if (walletIds.Count == 0) return;

        var ordered = walletIds.Distinct().OrderBy(id => id).ToArray();
        await db.Database.ExecuteSqlRawAsync(
            "SELECT wallet_id FROM finance.wallets WHERE wallet_id = ANY ({0}) ORDER BY wallet_id FOR UPDATE",
            [ordered],
            ct);
    }

    public Task InsertWalletIfAbsentAsync(Wallet wallet, CancellationToken ct = default)
        => db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO finance.wallets (
                wallet_id, owner_account_id, currency_code,
                available_balance, held_balance,
                security_deposit_balance, security_deposit_locked_amount, security_deposit_shortfall_amount,
                wallet_status, last_applied_ledger_sequence,
                created_at_utc, updated_at_utc, concurrency_version, balance_updated_at_utc
            )
            VALUES (
                {wallet.WalletId}, {wallet.OwnerAccountId}, {wallet.CurrencyCode},
                0, 0,
                0, 0, 0,
                {wallet.WalletStatus}, 0,
                {wallet.CreatedAtUtc}, {wallet.UpdatedAtUtc}, 1, {wallet.BalanceUpdatedAtUtc}
            )
            ON CONFLICT (owner_account_id, currency_code) DO NOTHING
            """, ct);

    public Task InsertWalletLedgerAccountIfAbsentAsync(LedgerAccount account, CancellationToken ct = default)
        => db.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO finance.ledger_accounts (
                ledger_account_id, account_code, account_name, account_type,
                wallet_id, currency_code, normal_balance, account_status,
                created_at_utc, updated_at_utc, created_by_actor_user_id, concurrency_version
            )
            VALUES (
                {account.LedgerAccountId}, {account.AccountCode}, {account.AccountName}, {account.AccountType},
                {account.WalletId}, {account.CurrencyCode}, {account.NormalBalance}, {account.AccountStatus},
                {account.CreatedAtUtc}, {account.UpdatedAtUtc}, {account.CreatedByActorUserId}, 1
            )
            ON CONFLICT (wallet_id) WHERE wallet_id IS NOT NULL DO NOTHING
            """, ct);
}
