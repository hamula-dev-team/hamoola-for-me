namespace Hamoola.BuildingBlocks.Finance;

/// <summary>
/// Read-only cross-module contract exposing operational wallet balance projections
/// owned by <c>Hamoola.Modules.Finance</c> without direct module coupling.
/// </summary>
public interface IFinanceWalletReader
{
    /// <summary>Returns the wallet balance projection for an owner account and currency, or <c>null</c> if none exists.</summary>
    Task<WalletBalanceSummaryDto?> GetWalletSummaryAsync(
        Guid ownerAccountId,
        string currencyCode,
        CancellationToken ct = default);

    /// <summary>Returns all wallets belonging to the specified owner account.</summary>
    Task<IReadOnlyList<WalletBalanceSummaryDto>> ListAccountWalletsAsync(
        Guid ownerAccountId,
        CancellationToken ct = default);
}

/// <summary>Read-only operational wallet balance summary shared across modules.</summary>
public sealed record WalletBalanceSummaryDto(
    Guid WalletId,
    Guid OwnerAccountId,
    string CurrencyCode,
    decimal AvailableBalance,
    decimal HeldBalance,
    string WalletStatus,
    long LastAppliedLedgerSequence,
    int ConcurrencyVersion,
    DateTimeOffset BalanceUpdatedAtUtc);
