namespace Hamoola.Modules.Administration.Application.Features.Finance.Contracts;

/// <summary>Catalog synchronization version counter for platform Currencies &amp; Pricing Limits.</summary>
public sealed record CurrencyVersionDto(long Version);

/// <summary>Supported currency representation returned to AdminWeb and mobile sync consumers.</summary>
public sealed record CurrencyDto(
    string CurrencyCode,
    string NameAr,
    string NameEn,
    string SymbolAr,
    string SymbolEn,
    short DecimalPlaces,
    decimal MinFreightAmount,
    decimal MinTopupAmount,
    bool IsAllowedForFreight,
    bool IsAllowedForCargoValue,
    int SortOrder,
    bool IsActive,
    string RowVersion);

/// <summary>Request payload for creating or updating a Currency &amp; Pricing Limits entry.</summary>
public sealed record CurrencyUpsertRequest(
    string CurrencyCode,
    string NameAr,
    string NameEn,
    string SymbolAr,
    string SymbolEn,
    short DecimalPlaces,
    decimal MinFreightAmount,
    decimal MinTopupAmount,
    bool IsAllowedForFreight,
    bool IsAllowedForCargoValue,
    int SortOrder,
    bool IsActive,
    string? AuditReason,
    string? RowVersion);

/// <summary>Activation toggle request for a currency carrying mandatory audit reason on deactivation and optional rowVersion.</summary>
public sealed record CurrencyToggleActiveRequest(
    bool IsActive,
    string? AuditReason,
    string? RowVersion);

/// <summary>Ordered ISO currency codes used to persist display sort order atomically.</summary>
public sealed record CurrencyReorderRequest(
    IReadOnlyList<string> OrderedCodes);

/// <summary>Delta synchronization response for active currencies and formatting/limit rules.</summary>
public sealed record PublicCurrenciesSyncResponse(
    long Version,
    bool FullSyncRequired,
    IReadOnlyList<CurrencyDto>? Currencies);
