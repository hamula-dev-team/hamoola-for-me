using System.Text.RegularExpressions;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Finance.Domain.Wallets;

namespace Hamoola.Modules.Finance.Domain.Transfers;

/// <summary>
/// Customer bank, e-wallet, or remittance beneficiary profile mapped to
/// <c>finance.user_financial_accounts</c> (forbidden for FleetDriver).
/// </summary>
public sealed partial class UserFinancialAccount
{
    public static readonly HashSet<string> AllowedIdentifierTypes = new(StringComparer.Ordinal)
    {
        "BankAccountNumber",
        "WalletMobileNumber",
        "AlternativeAlias",
        "CustomerHasibId",
        "RemittanceRecipient",
        "IBAN",
    };

    private static readonly HashSet<string> NineDigitMaxTypes = new(StringComparer.Ordinal)
    {
        "WalletMobileNumber",
        "AlternativeAlias",
        "RemittanceRecipient",
    };

    private UserFinancialAccount() { }

    public Guid UserFinancialAccountId { get; private set; }
    public Guid OwnerAccountId { get; private set; }
    public Guid FinancialProviderId { get; private set; }
    public string CurrencyCode { get; private set; } = null!;
    public string IdentifierType { get; private set; } = "BankAccountNumber";
    public string? AccountAliasName { get; private set; }
    public string AccountHolderName { get; private set; } = null!;
    public string AccountNumberOrIdentifier { get; private set; } = null!;
    public bool SupportsTopup { get; private set; } = true;
    public bool SupportsPayout { get; private set; } = true;
    public bool IsDefaultForTopup { get; private set; }
    public bool IsDefaultForPayout { get; private set; }
    public string VerificationStatus { get; private set; } = "PendingVerification";
    public DateTimeOffset? VerifiedAtUtc { get; private set; }
    public Guid? VerifiedByFinanceAdminUserId { get; private set; }
    public string? RejectionReason { get; private set; }
    public bool IsActive { get; private set; } = true;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Result<UserFinancialAccount> Create(
        Guid ownerAccountId,
        Guid financialProviderId,
        string currencyCode,
        string identifierType,
        string? accountAliasName,
        string accountHolderName,
        string accountNumberOrIdentifier,
        bool supportsTopup,
        bool supportsPayout,
        bool isDefaultForTopup,
        DateTimeOffset nowUtc)
    {
        var normalizedCurrency = Wallet.NormalizeCurrencyCode(currencyCode);
        if (normalizedCurrency is null)
        {
            return Result<UserFinancialAccount>.Failure(
                new DomainError("Finance.Wallets.InvalidCurrencyCode", ErrorKind.Validation));
        }

        if (!AllowedIdentifierTypes.Contains(identifierType))
        {
            return Result<UserFinancialAccount>.Failure(
                new DomainError("Finance.Accounts.InvalidIdentifierType", ErrorKind.Validation));
        }

        if (string.IsNullOrWhiteSpace(accountHolderName) || string.IsNullOrWhiteSpace(accountNumberOrIdentifier))
        {
            return Result<UserFinancialAccount>.Failure(
                new DomainError("Finance.Accounts.RequiredFieldsMissing", ErrorKind.Validation));
        }

        var trimmedHolder = accountHolderName.Trim();
        var trimmedId = accountNumberOrIdentifier.Trim();

        if (NineDigitMaxTypes.Contains(identifierType) && !NineDigitsRegex().IsMatch(trimmedId))
        {
            return Result<UserFinancialAccount>.Failure(
                new DomainError("Finance.Accounts.InvalidNumericIdentifier", ErrorKind.Validation));
        }

        if (identifierType == "RemittanceRecipient"
            && trimmedHolder.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length < 4)
        {
            return Result<UserFinancialAccount>.Failure(
                new DomainError("Finance.Accounts.RemittanceFullNameRequired", ErrorKind.Validation));
        }

        if (!supportsTopup && !supportsPayout)
        {
            return Result<UserFinancialAccount>.Failure(
                new DomainError("Finance.Accounts.CapabilityRequired", ErrorKind.Validation));
        }

        return Result<UserFinancialAccount>.Success(new UserFinancialAccount
        {
            UserFinancialAccountId = Guid.CreateVersion7(),
            OwnerAccountId = ownerAccountId,
            FinancialProviderId = financialProviderId,
            CurrencyCode = normalizedCurrency,
            IdentifierType = identifierType,
            AccountAliasName = string.IsNullOrWhiteSpace(accountAliasName) ? null : accountAliasName.Trim(),
            AccountHolderName = trimmedHolder,
            AccountNumberOrIdentifier = trimmedId,
            SupportsTopup = supportsTopup,
            SupportsPayout = supportsPayout,
            IsDefaultForTopup = supportsTopup && isDefaultForTopup,
            IsDefaultForPayout = false,
            VerificationStatus = "PendingVerification",
            IsActive = true,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public void Verify(Guid adminUserId, DateTimeOffset nowUtc)
    {
        VerificationStatus = "Verified";
        VerifiedAtUtc = nowUtc;
        VerifiedByFinanceAdminUserId = adminUserId;
        RejectionReason = null;
        UpdatedAtUtc = nowUtc;
    }

    public Result Reject(Guid adminUserId, string rejectionReason, DateTimeOffset nowUtc)
    {
        if (string.IsNullOrWhiteSpace(rejectionReason))
        {
            return Result.Failure(new DomainError("Finance.Accounts.RejectionReasonRequired", ErrorKind.Validation));
        }

        VerificationStatus = "Rejected";
        VerifiedAtUtc = nowUtc;
        VerifiedByFinanceAdminUserId = adminUserId;
        RejectionReason = rejectionReason.Trim();
        IsDefaultForPayout = false;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    /// <summary>Updates non-sensitive alias and direction flags only; banking coordinates remain immutable.</summary>
    public Result UpdateProfile(
        string? accountAliasName,
        bool supportsTopup,
        bool supportsPayout,
        DateTimeOffset nowUtc)
    {
        if (!supportsTopup && !supportsPayout)
        {
            return Result.Failure(new DomainError("Finance.Accounts.CapabilityRequired", ErrorKind.Validation));
        }

        AccountAliasName = string.IsNullOrWhiteSpace(accountAliasName) ? null : accountAliasName.Trim();
        SupportsTopup = supportsTopup;
        SupportsPayout = supportsPayout;
        if (!supportsTopup) IsDefaultForTopup = false;
        if (!supportsPayout) IsDefaultForPayout = false;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result SetDefaultForTopup(bool isDefault, DateTimeOffset nowUtc)
    {
        if (isDefault && !SupportsTopup)
        {
            return Result.Failure(new DomainError("Finance.Accounts.NotAllowedForDefaultTopUp", ErrorKind.Unprocessable));
        }

        IsDefaultForTopup = isDefault;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result SetDefaultForPayout(bool isDefault, DateTimeOffset nowUtc)
    {
        if (isDefault && (!SupportsPayout || VerificationStatus != "Verified"))
        {
            return Result.Failure(new DomainError("Finance.Accounts.NotVerifiedForDefaultPayout", ErrorKind.Unprocessable));
        }

        IsDefaultForPayout = isDefault;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public void Deactivate(DateTimeOffset nowUtc)
    {
        IsActive = false;
        IsDefaultForTopup = false;
        IsDefaultForPayout = false;
        UpdatedAtUtc = nowUtc;
    }

    [GeneratedRegex("^[0-9]{1,9}$")]
    private static partial Regex NineDigitsRegex();
}
