using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.SecurityDeposits;

/// <summary>
/// Global security deposit (operational collateral) policy per actor role and currency,
/// mapped to <c>finance.security_deposit_policies</c>. Zero hardcoded business defaults.
/// </summary>
public sealed class SecurityDepositPolicy
{
    public static readonly HashSet<string> AllowedRoleCodes = new(StringComparer.Ordinal)
    {
        "IndividualShipper",
        "CommercialShipper",
        "IndependentDriver",
        "TransportPartner",
    };

    public static readonly HashSet<string> AllowedEnforcementModes = new(StringComparer.Ordinal)
    {
        "Exempt",
        "OptionalBadge",
        "FixedRequired",
        "ProgressiveReserve",
    };

    private SecurityDepositPolicy() { }

    public Guid PolicyId { get; private set; }
    public string ActorRoleCode { get; private set; } = null!;
    public string CurrencyCode { get; private set; } = null!;
    public string EnforcementMode { get; private set; } = null!;
    public decimal? RequiredAmount { get; private set; }
    public decimal? ReserveRatePerSettlement { get; private set; }
    public int? ReplenishGraceHours { get; private set; }
    public int? CooldownReleaseHours { get; private set; }
    public int UncoveredClaimReviewDays { get; private set; } = 14;
    public decimal SlashMakerCheckerThreshold { get; private set; }
    public int PolicyVersion { get; private set; }
    public DateTimeOffset EffectiveFromUtc { get; private set; }
    public DateTimeOffset? EffectiveToUtc { get; private set; }
    public bool IsActive { get; private set; }
    public string AuditReason { get; private set; } = null!;
    public Guid CreatedByActorUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public Guid? UpdatedByActorUserId { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public int ConcurrencyVersion { get; private set; } = 1;

    public static Result<SecurityDepositPolicy> Create(
        string actorRoleCode,
        string currencyCode,
        string enforcementMode,
        decimal? requiredAmount,
        decimal? reserveRatePerSettlement,
        int? replenishGraceHours,
        int? cooldownReleaseHours,
        decimal slashMakerCheckerThreshold,
        int policyVersion,
        DateTimeOffset effectiveFromUtc,
        DateTimeOffset? effectiveToUtc,
        string auditReason,
        Guid actorUserId,
        DateTimeOffset nowUtc,
        int uncoveredClaimReviewDays = 14)
    {
        var role = actorRoleCode?.Trim() ?? string.Empty;
        if (!AllowedRoleCodes.Contains(role))
        {
            return Result<SecurityDepositPolicy>.Failure(
                new DomainError("Finance.SecurityDeposit.InvalidRoleCode", ErrorKind.Validation));
        }

        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<SecurityDepositPolicy>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var validation = ValidateFields(
            enforcementMode,
            requiredAmount,
            reserveRatePerSettlement,
            replenishGraceHours,
            cooldownReleaseHours,
            slashMakerCheckerThreshold,
            effectiveFromUtc,
            effectiveToUtc,
            auditReason);
        if (!validation.IsSuccess)
        {
            return Result<SecurityDepositPolicy>.Failure(validation.Error!);
        }

        if (policyVersion < 1 || uncoveredClaimReviewDays < 1 || uncoveredClaimReviewDays > 365)
        {
            return Result<SecurityDepositPolicy>.Failure(
                new DomainError("Finance.SecurityDeposit.InvalidPolicyConfig", ErrorKind.Validation));
        }

        return Result<SecurityDepositPolicy>.Success(new SecurityDepositPolicy
        {
            PolicyId = Guid.CreateVersion7(),
            ActorRoleCode = role,
            CurrencyCode = normalizedCurrency,
            EnforcementMode = enforcementMode.Trim(),
            RequiredAmount = requiredAmount.HasValue ? decimal.Round(requiredAmount.Value, 4, MidpointRounding.ToEven) : null,
            ReserveRatePerSettlement = reserveRatePerSettlement.HasValue ? decimal.Round(reserveRatePerSettlement.Value, 4, MidpointRounding.ToEven) : null,
            ReplenishGraceHours = replenishGraceHours,
            CooldownReleaseHours = cooldownReleaseHours,
            UncoveredClaimReviewDays = uncoveredClaimReviewDays,
            SlashMakerCheckerThreshold = decimal.Round(slashMakerCheckerThreshold, 4, MidpointRounding.ToEven),
            PolicyVersion = policyVersion,
            EffectiveFromUtc = effectiveFromUtc,
            EffectiveToUtc = effectiveToUtc,
            IsActive = true,
            AuditReason = auditReason.Trim(),
            CreatedByActorUserId = actorUserId,
            CreatedAtUtc = nowUtc,
            UpdatedByActorUserId = actorUserId,
            UpdatedAtUtc = nowUtc,
            ConcurrencyVersion = 1,
        });
    }

    public Result Deactivate(int expectedVersion, string reason, Guid actorUserId, DateTimeOffset nowUtc)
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
        AuditReason = reason.Trim();
        UpdatedByActorUserId = actorUserId;
        UpdatedAtUtc = nowUtc;
        ConcurrencyVersion++;
        return Result.Success();
    }

    internal static Result ValidateFields(
        string? enforcementMode,
        decimal? requiredAmount,
        decimal? reserveRatePerSettlement,
        int? replenishGraceHours,
        int? cooldownReleaseHours,
        decimal slashMakerCheckerThreshold,
        DateTimeOffset effectiveFromUtc,
        DateTimeOffset? effectiveToUtc,
        string? auditReason)
    {
        var mode = enforcementMode?.Trim() ?? string.Empty;
        if (!AllowedEnforcementModes.Contains(mode))
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidEnforcementMode", ErrorKind.Validation));
        }

        if (requiredAmount.HasValue && requiredAmount.Value < 0m)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidPolicyConfig", ErrorKind.Validation));
        }

        if (mode is "FixedRequired" or "ProgressiveReserve" && (!requiredAmount.HasValue || requiredAmount.Value <= 0m))
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.RequiredAmountMissing", ErrorKind.Validation));
        }

        if (reserveRatePerSettlement.HasValue && (reserveRatePerSettlement.Value <= 0m || reserveRatePerSettlement.Value > 1m))
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidReserveRate", ErrorKind.Validation));
        }

        if (mode == "ProgressiveReserve" && !reserveRatePerSettlement.HasValue)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.ReserveRateMissing", ErrorKind.Validation));
        }

        if ((replenishGraceHours.HasValue && replenishGraceHours.Value < 0)
            || (cooldownReleaseHours.HasValue && cooldownReleaseHours.Value < 0)
            || slashMakerCheckerThreshold < 0m)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidPolicyConfig", ErrorKind.Validation));
        }

        if (effectiveToUtc.HasValue && effectiveToUtc.Value <= effectiveFromUtc)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.InvalidEffectiveWindow", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(auditReason) || auditReason.Trim().Length < 5)
        {
            return Result.Failure(new DomainError("Finance.SecurityDeposit.AuditReasonRequired", ErrorKind.Validation));
        }

        return Result.Success();
    }
}
