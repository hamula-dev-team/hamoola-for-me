namespace Hamoola.BuildingBlocks.Finance;

/// <summary>
/// Read-only cross-module contract exposing a provider account's operational security deposit eligibility
/// so <c>Marketplace</c> can enforce rules without coupling to Finance internals or receiving private balances.
/// </summary>
public interface ISecurityDepositEligibilityReader
{
    /// <summary>
    /// Evaluates whether the provider account (<paramref name="ownerAccountId"/>, never an employee actor user ID)
    /// is eligible under its effective security deposit policy for <paramref name="actorRoleCode"/> and
    /// <paramref name="currencyCode"/> at <paramref name="asOfUtc"/>.
    /// Read-only: must never mutate wallets, grace windows, cases, or ledger entries.
    /// </summary>
    Task<SecurityDepositEligibilityDecisionDto> EvaluateEligibilityAsync(
        Guid ownerAccountId,
        string? actorRoleCode,
        string currencyCode,
        DateTimeOffset asOfUtc,
        CancellationToken ct = default);

    /// <summary>
    /// Legacy standing contract retained temporarily for backward compatibility during the R1 transition;
    /// new cross-module eligibility checks must use <see cref="EvaluateEligibilityAsync"/>.
    /// </summary>
    Task<SecurityDepositStandingDto> GetStandingAsync(
        Guid ownerAccountId,
        string currencyCode,
        CancellationToken ct = default);
}

public static class SecurityDepositEligibilityStatuses
{
    public const string Eligible = "Eligible";
    public const string InGracePeriod = "InGracePeriod";
    public const string DepositRequired = "DepositRequired";
    public const string ReplenishmentOverdue = "ReplenishmentOverdue";
    public const string PolicyUnavailable = "PolicyUnavailable";
}

public static class SecurityDepositEligibilityBlockReasons
{
    public const string None = "None";
    public const string DepositRequired = "DepositRequired";
    public const string ReplenishmentOverdue = "ReplenishmentOverdue";
    public const string PolicyUnavailable = "PolicyUnavailable";
}

/// <summary>
/// Minimal, non-leaking eligibility decision returned from Finance to consuming modules.
/// Intentionally omits wallet balances, deposit amounts, uncovered claims, cases, and ledger entries.
/// </summary>
public sealed record SecurityDepositEligibilityDecisionDto(
    bool IsEligible,
    string EligibilityStatus,
    string BlockReasonCode,
    DateTimeOffset? ReplenishDueAtUtc = null);

public sealed record SecurityDepositStandingDto(
    string CurrencyCode,
    decimal ShortfallAmount,
    bool HasOpenDisputeLock,
    DateTimeOffset? ReplenishDueAtUtc = null)
{
    public bool HasShortfall => ShortfallAmount > 0m;

    /// <summary>
    /// True when the account has a positive shortfall AND is still strictly within its UTC grace window.
    /// </summary>
    public bool IsInGracePeriodAt(DateTimeOffset nowUtc) =>
        ShortfallAmount > 0m && ReplenishDueAtUtc.HasValue && ReplenishDueAtUtc.Value > nowUtc;

    /// <summary>
    /// Fail-Closed eligibility check: blocks new commitments when shortfall &gt; 0 and
    /// replenishment due timestamp is missing (NULL) or reached/expired (ReplenishDueAtUtc &lt;= nowUtc).
    /// An open dispute lock without shortfall (ShortfallAmount == 0) never blocks eligibility.
    /// </summary>
    public bool IsBlockedByShortfallAt(DateTimeOffset nowUtc) =>
        ShortfallAmount > 0m && (!ReplenishDueAtUtc.HasValue || ReplenishDueAtUtc.Value <= nowUtc);
}
