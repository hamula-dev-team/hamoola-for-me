using Hamoola.BuildingBlocks.Finance;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.SecurityDeposits;

/// <summary>
/// Lightweight read-only implementation of <see cref="ISecurityDepositEligibilityReader"/>
/// backed by <c>SecurityDepositPolicyResolver</c> and <c>finance.wallets</c>.
/// </summary>
internal sealed class SecurityDepositEligibilityReader(
    IFinanceDbContext db,
    SecurityDepositPolicyResolver? policyResolver = null) : ISecurityDepositEligibilityReader
{
    private readonly SecurityDepositPolicyResolver _policyResolver = policyResolver ?? new SecurityDepositPolicyResolver(db);

    public async Task<SecurityDepositEligibilityDecisionDto> EvaluateEligibilityAsync(
        Guid ownerAccountId,
        string? actorRoleCode,
        string currencyCode,
        DateTimeOffset asOfUtc,
        CancellationToken ct = default)
    {
        if (ownerAccountId == Guid.Empty)
        {
            return PolicyUnavailable();
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return PolicyUnavailable();
        }

        var policyRes = await _policyResolver.ResolveAsync(
            ownerAccountId,
            actorRoleCode,
            normalizedCurrency,
            asOfUtc,
            ct);
        if (!policyRes.IsSuccess || policyRes.Value is null)
        {
            return PolicyUnavailable();
        }

        var policy = policyRes.Value;
        switch (policy.EnforcementMode)
        {
            case "Exempt":
            case "OptionalBadge":
                return new SecurityDepositEligibilityDecisionDto(
                    IsEligible: true,
                    EligibilityStatus: SecurityDepositEligibilityStatuses.Eligible,
                    BlockReasonCode: SecurityDepositEligibilityBlockReasons.None);

            case "FixedRequired":
                if (!policy.RequiredAmount.HasValue || policy.RequiredAmount.Value <= 0m)
                {
                    return PolicyUnavailable();
                }

                // Read only total deposit balance and wallet-level replenishment window.
                // Intentionally ignores locked amounts, legacy security_deposit_shortfall_amount,
                // and historical security_deposit_cases.
                var walletState = await db.Wallets
                    .AsNoTracking()
                    .Where(w => w.OwnerAccountId == ownerAccountId && w.CurrencyCode == normalizedCurrency)
                    .Select(w => new
                    {
                        w.SecurityDepositBalance,
                        w.ReplenishmentStartedAtUtc,
                        w.ReplenishmentDueAtUtc,
                    })
                    .FirstOrDefaultAsync(ct);

                var currentBalance = walletState?.SecurityDepositBalance ?? 0m;
                var replenishmentGap = Math.Max(0m, policy.RequiredAmount.Value - currentBalance);
                if (replenishmentGap == 0m)
                {
                    return new SecurityDepositEligibilityDecisionDto(
                        IsEligible: true,
                        EligibilityStatus: SecurityDepositEligibilityStatuses.Eligible,
                        BlockReasonCode: SecurityDepositEligibilityBlockReasons.None);
                }

                var startedAt = walletState?.ReplenishmentStartedAtUtc;
                var dueAt = walletState?.ReplenishmentDueAtUtc;

                if (!startedAt.HasValue && !dueAt.HasValue)
                {
                    return new SecurityDepositEligibilityDecisionDto(
                        IsEligible: false,
                        EligibilityStatus: SecurityDepositEligibilityStatuses.DepositRequired,
                        BlockReasonCode: SecurityDepositEligibilityBlockReasons.DepositRequired);
                }

                if (!startedAt.HasValue || !dueAt.HasValue || dueAt.Value < startedAt.Value)
                {
                    return PolicyUnavailable();
                }

                if (dueAt.Value > asOfUtc)
                {
                    return new SecurityDepositEligibilityDecisionDto(
                        IsEligible: true,
                        EligibilityStatus: SecurityDepositEligibilityStatuses.InGracePeriod,
                        BlockReasonCode: SecurityDepositEligibilityBlockReasons.None,
                        ReplenishDueAtUtc: dueAt.Value);
                }

                return new SecurityDepositEligibilityDecisionDto(
                    IsEligible: false,
                    EligibilityStatus: SecurityDepositEligibilityStatuses.ReplenishmentOverdue,
                    BlockReasonCode: SecurityDepositEligibilityBlockReasons.ReplenishmentOverdue,
                    ReplenishDueAtUtc: dueAt.Value);

            case "ProgressiveReserve":
            default:
                // ProgressiveReserve is deferred past R1 and never treated as implicit Exempt.
                return PolicyUnavailable();
        }
    }

    private static SecurityDepositEligibilityDecisionDto PolicyUnavailable() => new(
        IsEligible: false,
        EligibilityStatus: SecurityDepositEligibilityStatuses.PolicyUnavailable,
        BlockReasonCode: SecurityDepositEligibilityBlockReasons.PolicyUnavailable);
    public async Task<SecurityDepositStandingDto> GetStandingAsync(
        Guid ownerAccountId,
        string currencyCode,
        CancellationToken ct = default)
    {
        var normalized = Wallet.NormalizeCurrencyCode(currencyCode) ?? "YER";

        var shortfall = await db.Wallets
            .AsNoTracking()
            .Where(w => w.OwnerAccountId == ownerAccountId && w.CurrencyCode == normalized)
            .Select(w => w.SecurityDepositShortfallAmount)
            .FirstOrDefaultAsync(ct);

        var hasOpenLock = await db.SecurityDepositCases
            .AsNoTracking()
            .AnyAsync(c => c.ViolatorOwnerAccountId == ownerAccountId
                && c.CurrencyCode == normalized
                && (c.CaseStatus == "LockedForReview" || c.CaseStatus == "PendingSuperAdminApproval"), ct);

        DateTimeOffset? replenishDueAtUtc = null;
        if (shortfall > 0m)
        {
            var shortfallCaseDueDates = await db.SecurityDepositCases
                .AsNoTracking()
                .Where(c => c.ViolatorOwnerAccountId == ownerAccountId
                    && c.CurrencyCode == normalized
                    && c.CaseStatus == "Settled"
                    && c.ShortfallAmount > 0m)
                .Select(c => c.ReplenishDueAtUtc)
                .ToListAsync(ct);

            // Fail-Closed (K2): if shortfall exists with zero linked cases or any case lacks a grace deadline,
            // leave ReplenishDueAtUtc as NULL (immediately blocking new commitments).
            if (shortfallCaseDueDates.Count > 0 && shortfallCaseDueDates.All(d => d.HasValue))
            {
                replenishDueAtUtc = shortfallCaseDueDates.Select(d => d!.Value).Min();
            }
        }

        return new SecurityDepositStandingDto(normalized, shortfall, hasOpenLock, replenishDueAtUtc);
    }
}
