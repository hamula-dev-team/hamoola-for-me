using System.Text.RegularExpressions;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.Providers;

/// <summary>
/// Platform receiving/payout bank or e-wallet account mapped to
/// <c>finance.platform_financial_accounts</c>.
/// </summary>
public sealed partial class PlatformFinancialAccount
{
    public static readonly HashSet<string> AllowedIdentifierTypes = new(StringComparer.Ordinal)
    {
        "BankAccountNumber",
        "WalletMobileNumber",
        "AlternativeAlias",
        "MerchantPosCode",
        "RemittanceRecipient",
        "IBAN",
    };

    private static readonly HashSet<string> NineDigitMaxTypes = new(StringComparer.Ordinal)
    {
        "WalletMobileNumber",
        "AlternativeAlias",
        "RemittanceRecipient",
    };

    private PlatformFinancialAccount() { }

    public Guid PlatformAccountId { get; private set; }
    public Guid FinancialProviderId { get; private set; }
    public Guid LinkedLedgerAccountId { get; private set; }
    public string CurrencyCode { get; private set; } = null!;
    public string IdentifierType { get; private set; } = "BankAccountNumber";
    public string AccountDisplayNameAr { get; private set; } = null!;
    public string AccountDisplayNameEn { get; private set; } = null!;
    public string AccountHolderName { get; private set; } = null!;
    public string AccountNumberOrIdentifier { get; private set; } = null!;
    public string? BranchOrRoutingNotes { get; private set; }
    public bool IsAllowedForTopup { get; private set; } = true;
    public bool IsAllowedForPayoutSource { get; private set; }
    public decimal? DailyCollectionLimit { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; } = true;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public Guid? ManagedByFinanceAdminUserId { get; private set; }

    public static Result<PlatformFinancialAccount> Create(
        Guid financialProviderId,
        Guid linkedLedgerAccountId,
        string currencyCode,
        string identifierType,
        string accountDisplayNameAr,
        string accountDisplayNameEn,
        string accountHolderName,
        string accountNumberOrIdentifier,
        string? branchOrRoutingNotes,
        bool isAllowedForTopup,
        bool isAllowedForPayoutSource,
        decimal? dailyCollectionLimit,
        int sortOrder,
        bool isActive,
        Guid actorUserId,
        DateTimeOffset nowUtc)
    {
        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<PlatformFinancialAccount>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        var validation = ValidateCommon(
            identifierType,
            accountDisplayNameAr,
            accountDisplayNameEn,
            accountHolderName,
            accountNumberOrIdentifier,
            dailyCollectionLimit);
        if (!validation.IsSuccess)
        {
            return Result<PlatformFinancialAccount>.Failure(validation.Error!);
        }

        return Result<PlatformFinancialAccount>.Success(new PlatformFinancialAccount
        {
            PlatformAccountId = Guid.CreateVersion7(),
            FinancialProviderId = financialProviderId,
            LinkedLedgerAccountId = linkedLedgerAccountId,
            CurrencyCode = normalizedCurrency,
            IdentifierType = identifierType,
            AccountDisplayNameAr = accountDisplayNameAr.Trim(),
            AccountDisplayNameEn = accountDisplayNameEn.Trim(),
            AccountHolderName = accountHolderName.Trim(),
            AccountNumberOrIdentifier = accountNumberOrIdentifier.Trim(),
            BranchOrRoutingNotes = string.IsNullOrWhiteSpace(branchOrRoutingNotes) ? null : branchOrRoutingNotes.Trim(),
            IsAllowedForTopup = isAllowedForTopup,
            IsAllowedForPayoutSource = isAllowedForPayoutSource,
            DailyCollectionLimit = dailyCollectionLimit,
            SortOrder = sortOrder,
            IsActive = isActive,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
            ManagedByFinanceAdminUserId = actorUserId,
        });
    }

    public Result Update(
        string identifierType,
        string accountDisplayNameAr,
        string accountDisplayNameEn,
        string accountHolderName,
        string accountNumberOrIdentifier,
        string? branchOrRoutingNotes,
        bool isAllowedForTopup,
        bool isAllowedForPayoutSource,
        decimal? dailyCollectionLimit,
        int sortOrder,
        bool isActive,
        Guid actorUserId,
        DateTimeOffset nowUtc)
    {
        var validation = ValidateCommon(
            identifierType,
            accountDisplayNameAr,
            accountDisplayNameEn,
            accountHolderName,
            accountNumberOrIdentifier,
            dailyCollectionLimit);
        if (!validation.IsSuccess) return validation;

        IdentifierType = identifierType;
        AccountDisplayNameAr = accountDisplayNameAr.Trim();
        AccountDisplayNameEn = accountDisplayNameEn.Trim();
        AccountHolderName = accountHolderName.Trim();
        AccountNumberOrIdentifier = accountNumberOrIdentifier.Trim();
        BranchOrRoutingNotes = string.IsNullOrWhiteSpace(branchOrRoutingNotes) ? null : branchOrRoutingNotes.Trim();
        IsAllowedForTopup = isAllowedForTopup;
        IsAllowedForPayoutSource = isAllowedForPayoutSource;
        DailyCollectionLimit = dailyCollectionLimit;
        SortOrder = sortOrder;
        IsActive = isActive;
        ManagedByFinanceAdminUserId = actorUserId;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public void ToggleActive(Guid actorUserId, DateTimeOffset nowUtc)
    {
        IsActive = !IsActive;
        ManagedByFinanceAdminUserId = actorUserId;
        UpdatedAtUtc = nowUtc;
    }

    public void SetSortOrder(int sortOrder, Guid actorUserId, DateTimeOffset nowUtc)
    {
        SortOrder = sortOrder;
        ManagedByFinanceAdminUserId = actorUserId;
        UpdatedAtUtc = nowUtc;
    }

    private static Result ValidateCommon(
        string identifierType,
        string displayNameAr,
        string displayNameEn,
        string holderName,
        string identifier,
        decimal? dailyLimit)
    {
        if (!AllowedIdentifierTypes.Contains(identifierType))
        {
            return Result.Failure(new DomainError("Finance.Accounts.InvalidIdentifierType", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(displayNameAr)
            || string.IsNullOrWhiteSpace(displayNameEn)
            || string.IsNullOrWhiteSpace(holderName)
            || string.IsNullOrWhiteSpace(identifier))
        {
            return Result.Failure(new DomainError("Finance.Accounts.RequiredFieldsMissing", ErrorKind.Validation));
        }

        if (NineDigitMaxTypes.Contains(identifierType) && !NineDigitsRegex().IsMatch(identifier.Trim()))
        {
            return Result.Failure(new DomainError("Finance.Accounts.InvalidNumericIdentifier", ErrorKind.Validation));
        }

        if (dailyLimit.HasValue && dailyLimit.Value <= 0m)
        {
            return Result.Failure(new DomainError("Finance.Wallets.InvalidAmount", ErrorKind.Validation));
        }

        return Result.Success();
    }

    [GeneratedRegex("^[0-9]{1,9}$")]
    private static partial Regex NineDigitsRegex();
}
