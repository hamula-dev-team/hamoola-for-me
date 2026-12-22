using Hamoola.BuildingBlocks.Finance;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.Wallets;

/// <summary>
/// Read-only implementation of <see cref="IFinanceWalletReader"/> exposing wallet balance
/// projections to sibling modules without cross-module coupling.
/// </summary>
internal sealed class FinanceWalletReader(IFinanceDbContext db) : IFinanceWalletReader
{
    public async Task<WalletBalanceSummaryDto?> GetWalletSummaryAsync(
        Guid ownerAccountId,
        string currencyCode,
        CancellationToken ct = default)
    {
        var normalized = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalized is null) return null;

        return await db.Wallets
            .AsNoTracking()
            .Where(w => w.OwnerAccountId == ownerAccountId && w.CurrencyCode == normalized)
            .Select(w => new WalletBalanceSummaryDto(
                w.WalletId,
                w.OwnerAccountId,
                w.CurrencyCode,
                w.AvailableBalance,
                w.HeldBalance,
                w.WalletStatus,
                w.LastAppliedLedgerSequence,
                w.ConcurrencyVersion,
                w.BalanceUpdatedAtUtc))
            .FirstOrDefaultAsync(ct);
    }

    public async Task<IReadOnlyList<WalletBalanceSummaryDto>> ListAccountWalletsAsync(
        Guid ownerAccountId,
        CancellationToken ct = default)
    {
        return await db.Wallets
            .AsNoTracking()
            .Where(w => w.OwnerAccountId == ownerAccountId)
            .OrderBy(w => w.CurrencyCode)
            .Select(w => new WalletBalanceSummaryDto(
                w.WalletId,
                w.OwnerAccountId,
                w.CurrencyCode,
                w.AvailableBalance,
                w.HeldBalance,
                w.WalletStatus,
                w.LastAppliedLedgerSequence,
                w.ConcurrencyVersion,
                w.BalanceUpdatedAtUtc))
            .ToListAsync(ct);
    }
}
