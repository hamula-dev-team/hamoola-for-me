using Hamoola.Modules.Finance.Application.Abstractions;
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
}
