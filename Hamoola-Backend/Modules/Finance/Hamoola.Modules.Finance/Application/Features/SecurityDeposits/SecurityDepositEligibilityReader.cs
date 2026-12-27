using Hamoola.BuildingBlocks.Finance;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.SecurityDeposits;

/// <summary>
/// Lightweight read-only implementation of <see cref="ISecurityDepositEligibilityReader"/>
/// backed by <c>finance.wallets</c> and <c>finance.security_deposit_cases</c>.
/// </summary>
internal sealed class SecurityDepositEligibilityReader(IFinanceDbContext db) : ISecurityDepositEligibilityReader
{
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

        return new SecurityDepositStandingDto(normalized, shortfall, hasOpenLock);
    }
}
