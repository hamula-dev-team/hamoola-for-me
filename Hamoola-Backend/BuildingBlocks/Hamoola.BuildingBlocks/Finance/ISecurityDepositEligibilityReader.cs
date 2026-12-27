namespace Hamoola.BuildingBlocks.Finance;

/// <summary>
/// Read-only cross-module contract exposing a provider account's operational security deposit standing
/// so <c>Marketplace</c> can enforce shortfall eligibility rules without coupling to Finance internals.
/// </summary>
public interface ISecurityDepositEligibilityReader
{
    Task<SecurityDepositStandingDto> GetStandingAsync(
        Guid ownerAccountId,
        string currencyCode,
        CancellationToken ct = default);
}

public sealed record SecurityDepositStandingDto(
    string CurrencyCode,
    decimal ShortfallAmount,
    bool HasOpenDisputeLock)
{
    public bool HasShortfall => ShortfallAmount > 0m;
}
