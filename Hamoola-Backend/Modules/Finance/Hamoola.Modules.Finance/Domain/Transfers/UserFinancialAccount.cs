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

    /// <summary>Ownership relation for V1 (AuthorizedRepresentative intentionally deferred).</summary>
    public static readonly HashSet<string> AllowedOwnershipRelations = new(StringComparer.Ordinal)
    {
        "Company",
        "RegisteredOwner",
    };

    public static readonly HashSet<string> AllowedVerificationMethods = new(StringComparer.Ordinal)
    {
        "DocumentProof",
        "PhoneAndIdentityMatch",
        "MicroTransfer",
        "AutomatedApi",
    };

    public static readonly HashSet<string> AllowedProofDocumentTypes = new(StringComparer.Ordinal)
    {
        "BankAppScreenshot",
        "BankStatement",
        "BankLetter",
        "DepositSlip",
        "WalletProfileScreenshot",
        "NationalIdMatch",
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

    public string OwnershipRelation { get; private set; } = "RegisteredOwner";
    public string VerificationStatus { get; private set; } = "PendingVerification";
    public string? VerificationMethod { get; private set; }
    public string? ProofAttachmentKey { get; private set; }
    public string? ProofDocumentType { get; private set; }
    public DateTimeOffset? ProofSubmittedAtUtc { get; private set; }
    public DateTimeOffset? VerifiedAtUtc { get; private set; }
    public Guid? VerifiedByFinanceAdminUserId { get; private set; }
    public string? VerificationNotes { get; private set; }
    public string? RejectionReason { get; private set; }

    public DateTimeOffset? DisabledAtUtc { get; private set; }
    public Guid? DisabledByActorUserId { get; private set; }
    public string? DisableReason { get; private set; }
    public DateTimeOffset? PayoutEligibleAfterUtc { get; private set; }

    public bool IsActive { get; private set; } = true;
    public Guid? UpdatedByActorUserId { get; private set; }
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
        DateTimeOffset nowUtc,
        string ownershipRelation = "RegisteredOwner",
        string? proofAttachmentKey = null,
        string? proofDocumentType = null,
        Guid? actorUserId = null)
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

        var normalizedRelation = string.IsNullOrWhiteSpace(ownershipRelation)
            ? "RegisteredOwner"
            : ownershipRelation.Trim();
        if (!AllowedOwnershipRelations.Contains(normalizedRelation))
        {
            return Result<UserFinancialAccount>.Failure(
                new DomainError("Finance.Accounts.InvalidOwnershipRelation", ErrorKind.Validation));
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

        var trimmedProofKey = string.IsNullOrWhiteSpace(proofAttachmentKey) ? null : proofAttachmentKey.Trim();
        var trimmedProofType = string.IsNullOrWhiteSpace(proofDocumentType) ? null : proofDocumentType.Trim();

        if (trimmedProofType is not null && !AllowedProofDocumentTypes.Contains(trimmedProofType))
        {
            return Result<UserFinancialAccount>.Failure(
                new DomainError("Finance.Accounts.InvalidProofDocumentType", ErrorKind.Validation));
        }

        if (trimmedProofKey is not null && trimmedProofType is null)
        {
            return Result<UserFinancialAccount>.Failure(
                new DomainError("Finance.Accounts.ProofDocumentTypeRequired", ErrorKind.Validation));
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
            OwnershipRelation = normalizedRelation,
            VerificationStatus = "PendingVerification",
            ProofAttachmentKey = trimmedProofKey,
            ProofDocumentType = trimmedProofType,
            ProofSubmittedAtUtc = trimmedProofKey is not null ? nowUtc : null,
            IsActive = true,
            UpdatedByActorUserId = actorUserId,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public Result Verify(
        Guid adminUserId,
        DateTimeOffset nowUtc,
        string verificationMethod = "DocumentProof",
        string? verificationNotes = null,
        int coolingOffHours = 0)
    {
        var method = string.IsNullOrWhiteSpace(verificationMethod) ? "DocumentProof" : verificationMethod.Trim();
        if (!AllowedVerificationMethods.Contains(method))
        {
            return Result.Failure(new DomainError("Finance.Accounts.InvalidVerificationMethod", ErrorKind.Validation));
        }

        VerificationStatus = "Verified";
        VerificationMethod = method;
        VerifiedAtUtc = nowUtc;
        VerifiedByFinanceAdminUserId = adminUserId;
        VerificationNotes = string.IsNullOrWhiteSpace(verificationNotes) ? null : verificationNotes.Trim();
        RejectionReason = null;
        DisabledAtUtc = null;
        DisabledByActorUserId = null;
        DisableReason = null;
        PayoutEligibleAfterUtc = coolingOffHours > 0 ? nowUtc.AddHours(coolingOffHours) : nowUtc;
        UpdatedByActorUserId = adminUserId;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result Reject(Guid adminUserId, string rejectionReason, DateTimeOffset nowUtc)
    {
        if (string.IsNullOrWhiteSpace(rejectionReason) || rejectionReason.Trim().Length < 5)
        {
            return Result.Failure(new DomainError("Finance.Accounts.RejectionReasonRequired", ErrorKind.Validation));
        }

        VerificationStatus = "Rejected";
        VerifiedAtUtc = nowUtc;
        VerifiedByFinanceAdminUserId = adminUserId;
        RejectionReason = rejectionReason.Trim();
        IsDefaultForPayout = false;
        PayoutEligibleAfterUtc = null;
        UpdatedByActorUserId = adminUserId;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    /// <summary>Temporarily disables a verified or pending account without erasing historical transfer links.</summary>
    public Result Disable(Guid adminUserId, string disableReason, DateTimeOffset nowUtc)
    {
        if (string.IsNullOrWhiteSpace(disableReason) || disableReason.Trim().Length < 5)
        {
            return Result.Failure(new DomainError("Finance.Accounts.DisableReasonRequired", ErrorKind.Validation));
        }

        VerificationStatus = "Disabled";
        DisabledAtUtc = nowUtc;
        DisabledByActorUserId = adminUserId;
        DisableReason = disableReason.Trim();
        IsDefaultForTopup = false;
        IsDefaultForPayout = false;
        PayoutEligibleAfterUtc = null;
        UpdatedByActorUserId = adminUserId;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    /// <summary>Returns a rejected or disabled account back to PendingVerification, optionally replacing ownership proof.</summary>
    public Result ReopenForReview(
        Guid actorUserId,
        DateTimeOffset nowUtc,
        string? proofAttachmentKey = null,
        string? proofDocumentType = null,
        string? ownershipRelation = null)
    {
        if (VerificationStatus is not ("Rejected" or "Disabled"))
        {
            return Result.Failure(new DomainError("Finance.Accounts.CannotReopenStatus", ErrorKind.Conflict));
        }

        if (!string.IsNullOrWhiteSpace(ownershipRelation))
        {
            var rel = ownershipRelation.Trim();
            if (!AllowedOwnershipRelations.Contains(rel))
            {
                return Result.Failure(new DomainError("Finance.Accounts.InvalidOwnershipRelation", ErrorKind.Validation));
            }
            OwnershipRelation = rel;
        }

        if (!string.IsNullOrWhiteSpace(proofAttachmentKey))
        {
            if (string.IsNullOrWhiteSpace(proofDocumentType)
                || !AllowedProofDocumentTypes.Contains(proofDocumentType.Trim()))
            {
                return Result.Failure(new DomainError("Finance.Accounts.ProofDocumentTypeRequired", ErrorKind.Validation));
            }
            ProofAttachmentKey = proofAttachmentKey.Trim();
            ProofDocumentType = proofDocumentType.Trim();
            ProofSubmittedAtUtc = nowUtc;
        }

        VerificationStatus = "PendingVerification";
        RejectionReason = null;
        DisabledAtUtc = null;
        DisabledByActorUserId = null;
        DisableReason = null;
        PayoutEligibleAfterUtc = null;
        UpdatedByActorUserId = actorUserId;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    /// <summary>Updates non-sensitive alias and direction flags only; banking coordinates remain immutable.</summary>
    public Result UpdateProfile(
        string? accountAliasName,
        bool supportsTopup,
        bool supportsPayout,
        DateTimeOffset nowUtc,
        Guid? actorUserId = null)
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
        UpdatedByActorUserId = actorUserId;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result SetDefaultForTopup(bool isDefault, DateTimeOffset nowUtc)
    {
        if (isDefault && (!SupportsTopup || VerificationStatus == "Disabled"))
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

    public void Deactivate(DateTimeOffset nowUtc, Guid? actorUserId = null)
    {
        IsActive = false;
        IsDefaultForTopup = false;
        IsDefaultForPayout = false;
        UpdatedByActorUserId = actorUserId;
        UpdatedAtUtc = nowUtc;
    }

    [GeneratedRegex("^[0-9]{1,9}$")]
    private static partial Regex NineDigitsRegex();
}
