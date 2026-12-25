using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Finance.Domain.Providers;

/// <summary>
/// Versioned integration and fee configuration mapped to
/// <c>finance.financial_provider_configurations</c> (zero raw secrets).
/// </summary>
public sealed class FinancialProviderConfiguration
{
    public static readonly HashSet<string> AllowedModes = new(StringComparer.Ordinal)
    {
        "ManualReceiptOnly",
        "ApiGateway",
        "Hybrid",
    };

    public static readonly HashSet<string> AllowedFeeTypes = new(StringComparer.Ordinal)
    {
        "None",
        "Fixed",
        "Percentage",
    };

    private FinancialProviderConfiguration() { }

    public Guid ProviderConfigId { get; private set; }
    public Guid FinancialProviderId { get; private set; }
    /// <summary>Optional ISO 4217 currency scope (null = default fallback for all provider currencies).</summary>
    public string? CurrencyCode { get; private set; }
    public int ConfigVersion { get; private set; } = 1;
    public bool IsCurrent { get; private set; } = true;
    public DateTimeOffset EffectiveFromUtc { get; private set; }
    public string IntegrationMode { get; private set; } = "ManualReceiptOnly";
    public string FeeType { get; private set; } = "None";
    public decimal FeeValue { get; private set; }
    public decimal? MinOperationAmount { get; private set; }
    public decimal? MaxOperationAmount { get; private set; }
    public string? VaultSecretRef { get; private set; }
    public bool WebhookEnabled { get; private set; }
    public bool IsActive { get; private set; } = true;
    public Guid CreatedByFinanceAdminUserId { get; private set; }
    public string? AuditReason { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Result<FinancialProviderConfiguration> CreateVersion(
        Guid financialProviderId,
        int configVersion,
        string integrationMode,
        string feeType,
        decimal feeValue,
        decimal? minOperationAmount,
        decimal? maxOperationAmount,
        string? vaultSecretRef,
        bool webhookEnabled,
        bool isActive,
        Guid createdByActorUserId,
        DateTimeOffset nowUtc,
        string? auditReason = null,
        string? currencyCode = null)
    {
        var normalizedCurrency = string.IsNullOrWhiteSpace(currencyCode)
            ? null
            : currencyCode.Trim().ToUpperInvariant();
        if (normalizedCurrency is not null && normalizedCurrency.Length != 3)
        {
            return Result<FinancialProviderConfiguration>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }
        if (configVersion < 1)
        {
            return Result<FinancialProviderConfiguration>.Failure(
                new DomainError("Finance.Providers.InvalidConfigBounds", ErrorKind.Validation));
        }

        if (!AllowedModes.Contains(integrationMode))
        {
            return Result<FinancialProviderConfiguration>.Failure(
                new DomainError("Finance.Providers.InvalidIntegrationMode", ErrorKind.Validation));
        }

        if (!AllowedFeeTypes.Contains(feeType) || feeValue < 0m)
        {
            return Result<FinancialProviderConfiguration>.Failure(
                new DomainError("Finance.Providers.InvalidFeeConfiguration", ErrorKind.Validation));
        }

        if ((minOperationAmount.HasValue && minOperationAmount.Value <= 0m)
            || (maxOperationAmount.HasValue && maxOperationAmount.Value <= 0m)
            || (minOperationAmount.HasValue && maxOperationAmount.HasValue && maxOperationAmount.Value < minOperationAmount.Value))
        {
            return Result<FinancialProviderConfiguration>.Failure(
                new DomainError("Finance.Providers.InvalidConfigBounds", ErrorKind.Validation));
        }

        var normalizedSecretRef = string.IsNullOrWhiteSpace(vaultSecretRef) ? null : vaultSecretRef.Trim();
        if (integrationMode != "ManualReceiptOnly" && normalizedSecretRef is null)
        {
            return Result<FinancialProviderConfiguration>.Failure(
                new DomainError("Finance.Providers.VaultSecretRefRequired", ErrorKind.Validation));
        }

        return Result<FinancialProviderConfiguration>.Success(new FinancialProviderConfiguration
        {
            ProviderConfigId = Guid.CreateVersion7(),
            FinancialProviderId = financialProviderId,
            CurrencyCode = normalizedCurrency,
            ConfigVersion = configVersion,
            IsCurrent = true,
            EffectiveFromUtc = nowUtc,
            IntegrationMode = integrationMode,
            FeeType = feeType,
            FeeValue = feeType == "None" ? 0m : feeValue,
            MinOperationAmount = minOperationAmount,
            MaxOperationAmount = maxOperationAmount,
            VaultSecretRef = integrationMode == "ManualReceiptOnly" ? null : normalizedSecretRef,
            WebhookEnabled = integrationMode != "ManualReceiptOnly" && webhookEnabled,
            IsActive = isActive,
            CreatedByFinanceAdminUserId = createdByActorUserId,
            AuditReason = string.IsNullOrWhiteSpace(auditReason) ? null : auditReason.Trim(),
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public decimal CalculateFee(decimal amount)
    {
        if (amount <= 0m || FeeType == "None" || FeeValue <= 0m)
        {
            return 0m;
        }

        return FeeType switch
        {
            "Fixed" => decimal.Round(FeeValue, 4, MidpointRounding.ToEven),
            "Percentage" => decimal.Round(amount * FeeValue / 100m, 4, MidpointRounding.ToEven),
            _ => 0m,
        };
    }

    public Result ValidateAmountBounds(decimal amount)
    {
        if (MinOperationAmount.HasValue && amount < MinOperationAmount.Value)
        {
            return Result.Failure(new DomainError("Finance.Transfers.AmountBelowMinimum", ErrorKind.Unprocessable));
        }

        if (MaxOperationAmount.HasValue && amount > MaxOperationAmount.Value)
        {
            return Result.Failure(new DomainError("Finance.Transfers.AmountAboveMaximum", ErrorKind.Unprocessable));
        }

        return Result.Success();
    }

    public void MarkSuperseded(DateTimeOffset nowUtc)
    {
        IsCurrent = false;
        UpdatedAtUtc = nowUtc;
    }
}
