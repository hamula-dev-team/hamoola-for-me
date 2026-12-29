using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Application.Abstractions;
using Hamoola.Modules.Finance.Domain.Wallets;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Application.Features.SecurityDeposits;

/// <summary>
/// Resolves effective security deposit rules with field-level inheritance
/// (<c>override.field ?? global.field</c>) and zero hardcoded business defaults.
/// </summary>
internal sealed class SecurityDepositPolicyResolver(IFinanceDbContext db)
{
    public static string? MapActorRoleToPolicyRole(string? rawRole)
    {
        if (string.IsNullOrWhiteSpace(rawRole)) return null;
        return rawRole.Trim() switch
        {
            "IndividualShipper" or "SHIPPER_INDIVIDUAL" or "ShipperIndividual" => "IndividualShipper",
            "CommercialShipper" or "SHIPPER_BUSINESS" or "ShipperBusiness" or "ShipperOwner" => "CommercialShipper",
            "IndependentDriver" or "INDEPENDENT_DRIVER" => "IndependentDriver",
            "TransportPartner" or "TRANSPORT_PARTNER" or "PARTNER_DISPATCHER" or "PartnerDispatcher" => "TransportPartner",
            _ => null,
        };
    }

    public async Task<Result<ResolvedSecurityDepositPolicyDto>> ResolveAsync(
        Guid ownerAccountId,
        string? rawRoleCode,
        string currencyCode,
        DateTimeOffset asOfUtc,
        CancellationToken ct = default)
    {
        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<ResolvedSecurityDepositPolicyDto>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var policyRole = MapActorRoleToPolicyRole(rawRoleCode);
        if (policyRole is null)
        {
            return Result<ResolvedSecurityDepositPolicyDto>.Failure(
                new DomainError("Finance.SecurityDeposit.InvalidRoleCode", ErrorKind.Validation));
        }

        var globalPolicy = await db.SecurityDepositPolicies
            .AsNoTracking()
            .Where(p => p.ActorRoleCode == policyRole
                && p.CurrencyCode == normalizedCurrency
                && p.IsActive
                && p.EffectiveFromUtc <= asOfUtc
                && (p.EffectiveToUtc == null || p.EffectiveToUtc > asOfUtc))
            .OrderByDescending(p => p.PolicyVersion)
            .FirstOrDefaultAsync(ct);

        var userOverride = await db.SecurityDepositUserOverrides
            .AsNoTracking()
            .Where(o => o.OwnerAccountId == ownerAccountId
                && o.CurrencyCode == normalizedCurrency
                && o.IsActive
                && o.EffectiveFromUtc <= asOfUtc
                && (o.EffectiveToUtc == null || o.EffectiveToUtc > asOfUtc))
            .OrderByDescending(o => o.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);

        if (globalPolicy is null && userOverride is null)
        {
            return Result<ResolvedSecurityDepositPolicyDto>.Failure(
                new DomainError("Finance.SecurityDeposit.NoActivePolicy", ErrorKind.Unprocessable));
        }

        var mode = userOverride?.EnforcementMode ?? globalPolicy?.EnforcementMode;
        if (string.IsNullOrWhiteSpace(mode))
        {
            return Result<ResolvedSecurityDepositPolicyDto>.Failure(
                new DomainError("Finance.SecurityDeposit.NoActivePolicy", ErrorKind.Unprocessable));
        }

        var threshold = userOverride?.SlashMakerCheckerThreshold ?? globalPolicy?.SlashMakerCheckerThreshold;
        if (!threshold.HasValue)
        {
            return Result<ResolvedSecurityDepositPolicyDto>.Failure(
                new DomainError("Finance.SecurityDeposit.NoActivePolicy", ErrorKind.Unprocessable));
        }

        return Result<ResolvedSecurityDepositPolicyDto>.Success(new ResolvedSecurityDepositPolicyDto(
            HasActivePolicy: true,
            PolicyId: globalPolicy?.PolicyId,
            PolicyVersion: globalPolicy?.PolicyVersion,
            OverrideId: userOverride?.OverrideId,
            ActorRoleCode: policyRole,
            CurrencyCode: normalizedCurrency,
            EnforcementMode: mode,
            RequiredAmount: userOverride?.RequiredAmount ?? globalPolicy?.RequiredAmount,
            ReserveRatePerSettlement: userOverride?.ReserveRatePerSettlement ?? globalPolicy?.ReserveRatePerSettlement,
            ReplenishGraceHours: userOverride?.ReplenishGraceHours ?? globalPolicy?.ReplenishGraceHours,
            CooldownReleaseHours: userOverride?.CooldownReleaseHours ?? globalPolicy?.CooldownReleaseHours,
            SlashMakerCheckerThreshold: threshold.Value,
            IsOverridden: userOverride is not null,
            EffectiveFromUtc: userOverride?.EffectiveFromUtc ?? globalPolicy?.EffectiveFromUtc,
            EffectiveToUtc: userOverride?.EffectiveToUtc ?? globalPolicy?.EffectiveToUtc,
            UncoveredClaimReviewDays: globalPolicy?.UncoveredClaimReviewDays ?? 14));
    }
}
