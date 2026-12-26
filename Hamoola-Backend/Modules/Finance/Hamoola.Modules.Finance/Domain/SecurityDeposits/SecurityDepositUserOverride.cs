using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.SecurityDeposits;

/// <summary>
/// Per-user security deposit policy override with field-level inheritance (<c>override.field ?? global.field</c>),
/// mapped to <c>finance.security_deposit_user_overrides</c>.
/// </summary>
public sealed class SecurityDepositUserOverride
{
    private SecurityDepositUserOverride() { }

    public Guid OverrideId { get; private set; }
    public Guid OwnerAccountId { get; private set; }
    public string CurrencyCode { get; private set; } = null!;
    public string? EnforcementMode { get; private set; }
    public decimal? RequiredAmount { get; private set; }
    public decimal? ReserveRatePerSettlement { get; private set; }
    public int? ReplenishGraceHours { get; private set; }
    public int? CooldownReleaseHours { get; private set; }
    public decimal? SlashMakerCheckerThreshold { get; private set; }
    public string Reason { get; private set; } = null!;
    public DateTimeOffset EffectiveFromUtc { get; private set; }
    public DateTimeOffset? EffectiveToUtc { get; private set; }
    public bool IsActive { get; private set; }
    public Guid ApprovedByActorUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public int ConcurrencyVersion { get; private set; } = 1;

    public static Result<SecurityDepositUserOverride> Create(
        Guid ownerAccountId,
        string currencyCode,
        string? enforcementMode,
        decimal? requiredAmount,
        decimal? reserveRatePerSettlement,
        int? replenishGraceHours,
        int? cooldownReleaseHours,
        decimal? slashMakerCheckerThreshold,
        string reason,
        DateTimeOffset effectiveFromUtc,
        DateTimeOffset? effectiveToUtc,
        Guid approvedByActorUserId,
        DateTimeOffset nowUtc)
    {
        if (ownerAccountId == Guid.Empty)
        {
            return Result<SecurityDepositUserOverride>.Failure(
                new DomainError("Finance.SecurityDeposit.OwnerRequired", ErrorKind.Validation));
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<SecurityDepositUserOverride>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        string? normalizedMode = null;
        if (!string.IsNullOrWhiteSpace(enforcementMode))
        {
            normalizedMode = enforcementMode.Trim();
            if (!SecurityDepositPolicy.AllowedEnforcementModes.Contains(normalizedMode))
            {
                return Result<SecurityDepositUserOverride>.Failure(
                    new DomainError("Finance.SecurityDeposit.InvalidEnforcementMode", ErrorKind.Validation));
            }
        }

        if ((requiredAmount.HasValue && requiredAmount.Value < 0m)
            || (reserveRatePerSettlement.HasValue && (reserveRatePerSettlement.Value <= 0m || reserveRatePerSettlement.Value > 1m))
            || (replenishGraceHours.HasValue && replenishGraceHours.Value < 0)
            || (cooldownReleaseHours.HasValue && cooldownReleaseHours.Value < 0)
            || (slashMakerCheckerThreshold.HasValue && slashMakerCheckerThreshold.Value < 0m))
        {
            return Result<SecurityDepositUserOverride>.Failure(
                new DomainError("Finance.SecurityDeposit.InvalidPolicyConfig", ErrorKind.Validation));
        }

        if (effectiveToUtc.HasValue && effectiveToUtc.Value <= effectiveFromUtc)
        {
            return Result<SecurityDepositUserOverride>.Failure(
                new DomainError("Finance.SecurityDeposit.InvalidEffectiveWindow", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(reason) || reason.Trim().Length < 5)
        {
            return Result<SecurityDepositUserOverride>.Failure(
                new DomainError("Finance.SecurityDeposit.AuditReasonRequired", ErrorKind.Validation));
        }

        return Result<SecurityDepositUserOverride>.Success(new SecurityDepositUserOverride
        {
            OverrideId = Guid.CreateVersion7(),
            OwnerAccountId = ownerAccountId,
            CurrencyCode = normalizedCurrency,
            EnforcementMode = normalizedMode,
            RequiredAmount = requiredAmount.HasValue ? decimal.Round(requiredAmount.Value, 4, MidpointRounding.ToEven) : null,
            ReserveRatePerSettlement = reserveRatePerSettlement.HasValue ? decimal.Round(reserveRatePerSettlement.Value, 4, MidpointRounding.ToEven) : null,
            ReplenishGraceHours = replenishGraceHours,
            CooldownReleaseHours = cooldownReleaseHours,
            SlashMakerCheckerThreshold = slashMakerCheckerThreshold.HasValue ? decimal.Round(slashMakerCheckerThreshold.Value, 4, MidpointRounding.ToEven) : null,
            Reason = reason.Trim(),
            EffectiveFromUtc = effectiveFromUtc,
            EffectiveToUtc = effectiveToUtc,
            IsActive = true,
            ApprovedByActorUserId = approvedByActorUserId,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
            ConcurrencyVersion = 1,
        });
    }

    public Result Deactivate(int expectedVersion, string reason, DateTimeOffset nowUtc)
    {
        if (ConcurrencyVersion != expectedVersion)
        {
            return Result.Failure(new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(reason) || reason.Trim().Length < 5)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.AuditReasonRequired", ErrorKind.Validation));
        }

        IsActive = false;
        EffectiveToUtc = EffectiveToUtc ?? nowUtc;
        Reason = reason.Trim();
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }
}
