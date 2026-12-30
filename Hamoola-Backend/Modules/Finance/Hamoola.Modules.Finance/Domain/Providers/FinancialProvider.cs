using System.Text.RegularExpressions;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Finance.Domain.Providers;

/// <summary>
/// Supported bank, mobile e-wallet, payment gateway, or remittance network mapped to
/// <c>finance.financial_providers</c>.
/// </summary>
public sealed partial class FinancialProvider
{
    public static readonly HashSet<string> AllowedCategories = new(StringComparer.Ordinal)
    {
        "Bank",
        "MobileEWallet",
        "PaymentGateway",
        "RemittanceNetwork",
    };

    private FinancialProvider() { }

    public Guid ProviderId { get; private set; }
    public string ProviderCode { get; private set; } = null!;
    public string ProviderCategory { get; private set; } = null!;
    public string CountryIso2 { get; private set; } = null!;
    public string NameAr { get; private set; } = null!;
    public string NameEn { get; private set; } = null!;
    public string? LogoUrl { get; private set; }
    public string[] SupportedCurrencies { get; private set; } = [];
    public bool SupportsManualReceiptTopup { get; private set; } = true;
    public bool SupportsApiTopup { get; private set; }
    public bool SupportsManualPayout { get; private set; } = true;
    public bool SupportsApiPayout { get; private set; }
    public bool IsApiEnabled { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; } = true;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public Guid? UpdatedByFinanceAdminUserId { get; private set; }

    public static Result<FinancialProvider> Create(
        string providerCode,
        string providerCategory,
        string countryIso2,
        string nameAr,
        string nameEn,
        IReadOnlyCollection<string> supportedCurrencies,
        bool supportsManualReceiptTopup,
        bool supportsApiTopup,
        bool supportsManualPayout,
        bool supportsApiPayout,
        bool isApiEnabled,
        int sortOrder,
        bool isActive,
        Guid? updatedByActorUserId,
        DateTimeOffset nowUtc,
        string? logoUrl = null)
    {
        var normalizedCode = providerCode?.Trim().ToUpperInvariant() ?? string.Empty;
        if (!ProviderCodeRegex().IsMatch(normalizedCode))
        {
            return Result<FinancialProvider>.Failure(
                new DomainError("Finance.Providers.InvalidCode", ErrorKind.Validation));
        }

        var normalizedCountry = countryIso2?.Trim().ToUpperInvariant() ?? string.Empty;
        if (normalizedCountry.Length != 2 || !normalizedCountry.All(ch => ch is >= 'A' and <= 'Z'))
        {
            return Result<FinancialProvider>.Failure(
                new DomainError("Finance.Providers.InvalidCountry", ErrorKind.Validation));
        }

        if (!AllowedCategories.Contains(providerCategory))
        {
            return Result<FinancialProvider>.Failure(
                new DomainError("Finance.Providers.InvalidCategory", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(nameAr) || string.IsNullOrWhiteSpace(nameEn))
        {
            return Result<FinancialProvider>.Failure(
                new DomainError("Finance.Providers.NameRequired", ErrorKind.Validation));
        }

        var currencies = NormalizeCurrencies(supportedCurrencies);
        if (currencies is null)
        {
            return Result<FinancialProvider>.Failure(
                new DomainError("Finance.Providers.InvalidCurrencies", ErrorKind.Validation));
        }

        var normalizedLogo = NormalizeLogoUrl(logoUrl);
        if (!normalizedLogo.IsSuccess)
        {
            return Result<FinancialProvider>.Failure(normalizedLogo.Error!);
        }

        return Result<FinancialProvider>.Success(new FinancialProvider
        {
            ProviderId = Guid.CreateVersion7(),
            ProviderCode = normalizedCode,
            ProviderCategory = providerCategory,
            CountryIso2 = normalizedCountry,
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            LogoUrl = normalizedLogo.Value,
            SupportedCurrencies = currencies,
            SupportsManualReceiptTopup = supportsManualReceiptTopup,
            SupportsApiTopup = supportsApiTopup,
            SupportsManualPayout = supportsManualPayout,
            SupportsApiPayout = supportsApiPayout,
            IsApiEnabled = isApiEnabled,
            SortOrder = sortOrder,
            IsActive = isActive,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
            UpdatedByFinanceAdminUserId = updatedByActorUserId,
        });
    }

    public Result Update(
        string providerCategory,
        string countryIso2,
        string nameAr,
        string nameEn,
        IReadOnlyCollection<string> supportedCurrencies,
        bool supportsManualReceiptTopup,
        bool supportsApiTopup,
        bool supportsManualPayout,
        bool supportsApiPayout,
        bool isApiEnabled,
        int sortOrder,
        bool isActive,
        Guid actorUserId,
        DateTimeOffset nowUtc,
        string? logoUrl = null)
    {
        var normalizedCountry = countryIso2?.Trim().ToUpperInvariant() ?? string.Empty;
        if (normalizedCountry.Length != 2 || !normalizedCountry.All(ch => ch is >= 'A' and <= 'Z'))
        {
            return Result.Failure(new DomainError("Finance.Providers.InvalidCountry", ErrorKind.Validation));
        }

        if (!AllowedCategories.Contains(providerCategory))
        {
            return Result.Failure(new DomainError("Finance.Providers.InvalidCategory", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(nameAr) || string.IsNullOrWhiteSpace(nameEn))
        {
            return Result.Failure(new DomainError("Finance.Providers.NameRequired", ErrorKind.Validation));
        }

        var currencies = NormalizeCurrencies(supportedCurrencies);
        if (currencies is null)
        {
            return Result.Failure(new DomainError("Finance.Providers.InvalidCurrencies", ErrorKind.Validation));
        }

        var normalizedLogo = NormalizeLogoUrl(logoUrl);
        if (!normalizedLogo.IsSuccess)
        {
            return Result.Failure(normalizedLogo.Error!);
        }

        ProviderCategory = providerCategory;
        CountryIso2 = normalizedCountry;
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        LogoUrl = normalizedLogo.Value;
        SupportedCurrencies = currencies;
        SupportsManualReceiptTopup = supportsManualReceiptTopup;
        SupportsApiTopup = supportsApiTopup;
        SupportsManualPayout = supportsManualPayout;
        SupportsApiPayout = supportsApiPayout;
        IsApiEnabled = isApiEnabled;
        SortOrder = sortOrder;
        IsActive = isActive;
        UpdatedByFinanceAdminUserId = actorUserId;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public void ToggleActive(Guid actorUserId, DateTimeOffset nowUtc)
    {
        IsActive = !IsActive;
        UpdatedByFinanceAdminUserId = actorUserId;
        UpdatedAtUtc = nowUtc;
    }

    public void SetSortOrder(int sortOrder, Guid actorUserId, DateTimeOffset nowUtc)
    {
        SortOrder = sortOrder;
        UpdatedByFinanceAdminUserId = actorUserId;
        UpdatedAtUtc = nowUtc;
    }

    private static string[]? NormalizeCurrencies(IReadOnlyCollection<string> raw)
    {
        var normalized = raw
            .Where(c => !string.IsNullOrWhiteSpace(c))
            .Select(c => c.Trim().ToUpperInvariant())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        if (normalized.Length == 0) return null;
        return normalized.All(c => c.Length == 3 && c.All(ch => ch is >= 'A' and <= 'Z'))
            ? normalized
            : null;
    }

    private static Result<string?> NormalizeLogoUrl(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return Result<string?>.Success(null);

        var trimmed = raw.Trim();
        if (trimmed.Length > 512)
        {
            return Result<string?>.Failure(
                new DomainError("Finance.Providers.InvalidLogoUrl", ErrorKind.Validation));
        }

        if (CodavaLogoRegex().IsMatch(trimmed))
        {
            return Result<string?>.Success(trimmed);
        }

        if (Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps))
        {
            return Result<string?>.Success(trimmed);
        }

        return Result<string?>.Failure(
            new DomainError("Finance.Providers.InvalidLogoUrl", ErrorKind.Validation));
    }

    [GeneratedRegex("^[A-Z0-9_]+$")]
    private static partial Regex ProviderCodeRegex();

    [GeneratedRegex("^codava:[a-z0-9-]+$")]
    private static partial Regex CodavaLogoRegex();
}
