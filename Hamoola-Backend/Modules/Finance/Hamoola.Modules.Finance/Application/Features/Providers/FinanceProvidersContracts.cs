namespace Hamoola.Modules.Finance.Application.Features.Providers;

public sealed record ProviderVersionDto(long Version);

public sealed record FinancialProviderDto(
    Guid ProviderId,
    string ProviderCode,
    string ProviderCategory,
    string CountryIso2,
    string NameAr,
    string NameEn,
    string? LogoUrl,
    IReadOnlyList<string> SupportedCurrencies,
    bool SupportsManualReceiptTopup,
    bool SupportsApiTopup,
    bool SupportsManualPayout,
    bool SupportsApiPayout,
    bool IsApiEnabled,
    int SortOrder,
    bool IsActive,
    DateTimeOffset UpdatedAtUtc);

public sealed record FinancialProviderConfigDto(
    Guid ProviderConfigId,
    Guid FinancialProviderId,
    int ConfigVersion,
    bool IsCurrent,
    DateTimeOffset EffectiveFromUtc,
    string IntegrationMode,
    string FeeType,
    decimal FeeValue,
    decimal? MinOperationAmount,
    decimal? MaxOperationAmount,
    string? VaultSecretRef,
    bool WebhookEnabled,
    bool IsActive,
    string? AuditReason,
    DateTimeOffset CreatedAtUtc,
    string? CurrencyCode = null);

public sealed record ActiveProviderConfigSummaryDto(
    Guid ProviderConfigId,
    Guid FinancialProviderId,
    int ConfigVersion,
    string IntegrationMode,
    string FeeType,
    decimal FeeValue,
    decimal? MinOperationAmount,
    decimal? MaxOperationAmount,
    string? CurrencyCode = null);

public sealed record PlatformFinancialAccountDto(
    Guid PlatformAccountId,
    Guid FinancialProviderId,
    Guid LinkedLedgerAccountId,
    string? LinkedLedgerAccountCode,
    string CurrencyCode,
    string IdentifierType,
    string AccountDisplayNameAr,
    string AccountDisplayNameEn,
    string AccountHolderName,
    string AccountNumberOrIdentifier,
    string? BranchOrRoutingNotes,
    bool IsAllowedForTopup,
    bool IsAllowedForPayoutSource,
    decimal? DailyCollectionLimit,
    decimal LedgerBalance,
    decimal TodayCollectionTotal,
    int SortOrder,
    bool IsActive,
    DateTimeOffset UpdatedAtUtc);

public sealed record CreateFinancialProviderRequest(
    string ProviderCode,
    string ProviderCategory,
    string CountryIso2,
    string NameAr,
    string NameEn,
    string? LogoUrl,
    IReadOnlyList<string> SupportedCurrencies,
    bool SupportsManualReceiptTopup,
    bool SupportsApiTopup,
    bool SupportsManualPayout,
    bool SupportsApiPayout,
    bool IsApiEnabled,
    int SortOrder,
    bool IsActive);

public sealed record UpdateFinancialProviderRequest(
    string ProviderCategory,
    string CountryIso2,
    string NameAr,
    string NameEn,
    string? LogoUrl,
    IReadOnlyList<string> SupportedCurrencies,
    bool SupportsManualReceiptTopup,
    bool SupportsApiTopup,
    bool SupportsManualPayout,
    bool SupportsApiPayout,
    bool IsApiEnabled,
    int SortOrder,
    bool IsActive);

public sealed record PublishProviderConfigRequest(
    string IntegrationMode,
    string FeeType,
    decimal FeeValue,
    decimal? MinOperationAmount,
    decimal? MaxOperationAmount,
    string? VaultSecretRef,
    bool WebhookEnabled,
    bool IsActive,
    string? AuditReason,
    string? CurrencyCode = null);

public sealed record CreatePlatformFinancialAccountRequest(
    Guid FinancialProviderId,
    string CurrencyCode,
    string IdentifierType,
    string AccountDisplayNameAr,
    string AccountDisplayNameEn,
    string AccountHolderName,
    string AccountNumberOrIdentifier,
    string? BranchOrRoutingNotes,
    decimal? DailyCollectionLimit,
    bool IsAllowedForTopup,
    bool IsAllowedForPayoutSource,
    int SortOrder,
    bool IsActive);

public sealed record UpdatePlatformFinancialAccountRequest(
    string IdentifierType,
    string AccountDisplayNameAr,
    string AccountDisplayNameEn,
    string AccountHolderName,
    string AccountNumberOrIdentifier,
    string? BranchOrRoutingNotes,
    decimal? DailyCollectionLimit,
    bool IsAllowedForTopup,
    bool IsAllowedForPayoutSource,
    string? AuditReason,
    int SortOrder,
    bool IsActive);

public sealed record ToggleFinanceEntityActiveRequest(string? AuditReason);

public sealed record ReorderFinanceEntitiesRequest(IReadOnlyList<Guid> OrderedIds);

public sealed record FundingOptionsDto(
    IReadOnlyList<FinancialProviderDto> Providers,
    IReadOnlyList<PlatformFinancialAccountDto> PlatformAccounts,
    IReadOnlyList<ActiveProviderConfigSummaryDto> ActiveConfigs);
