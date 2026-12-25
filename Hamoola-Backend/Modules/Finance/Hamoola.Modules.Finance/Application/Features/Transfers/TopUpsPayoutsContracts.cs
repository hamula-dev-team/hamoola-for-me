namespace Hamoola.Modules.Finance.Application.Features.Transfers;

public sealed record UploadAccountProofResultDto(
    string ProofAttachmentKey,
    string ContentType,
    long SizeBytes);

public sealed record UploadTransferReceiptResultDto(
    string ReceiptAttachmentKey,
    string ContentType,
    long SizeBytes);

public sealed record UserFinancialAccountDto(
    Guid UserFinancialAccountId,
    Guid OwnerAccountId,
    Guid FinancialProviderId,
    string ProviderCode,
    string ProviderCategory,
    string ProviderNameAr,
    string ProviderNameEn,
    string? ProviderLogoUrl,
    string CurrencyCode,
    string IdentifierType,
    string? AccountAliasName,
    string AccountHolderName,
    string AccountNumberOrIdentifier,
    bool SupportsTopup,
    bool SupportsPayout,
    bool IsDefaultForTopup,
    bool IsDefaultForPayout,
    string VerificationStatus,
    string? RejectionReason,
    DateTimeOffset? VerifiedAtUtc,
    bool IsActive,
    DateTimeOffset UpdatedAtUtc,
    string OwnershipRelation = "RegisteredOwner",
    string? VerificationMethod = null,
    string? ProofAttachmentKey = null,
    string? ProofDocumentType = null,
    string? ProofPreviewUrl = null,
    DateTimeOffset? ProofSubmittedAtUtc = null,
    string? DisableReason = null,
    DateTimeOffset? DisabledAtUtc = null,
    DateTimeOffset? PayoutEligibleAfterUtc = null);

public sealed record AdminUserFinancialAccountDto(
    Guid UserFinancialAccountId,
    Guid OwnerAccountId,
    string OwnerDisplayName,
    string? OwnerRoleLabel,
    Guid FinancialProviderId,
    string ProviderCode,
    string ProviderCategory,
    string ProviderNameAr,
    string ProviderNameEn,
    string? ProviderLogoUrl,
    string CurrencyCode,
    string IdentifierType,
    string? AccountAliasName,
    string AccountHolderName,
    string AccountNumberOrIdentifier,
    bool SupportsTopup,
    bool SupportsPayout,
    bool IsDefaultForTopup,
    bool IsDefaultForPayout,
    string VerificationStatus,
    string? RejectionReason,
    DateTimeOffset? VerifiedAtUtc,
    Guid? VerifiedByFinanceAdminUserId,
    bool IsSelfOwned,
    bool IsActive,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    string OwnershipRelation = "RegisteredOwner",
    string? VerificationMethod = null,
    string? ProofAttachmentKey = null,
    string? ProofDocumentType = null,
    string? ProofPreviewUrl = null,
    DateTimeOffset? ProofSubmittedAtUtc = null,
    string? VerificationNotes = null,
    string? DisableReason = null,
    DateTimeOffset? DisabledAtUtc = null,
    Guid? DisabledByActorUserId = null,
    DateTimeOffset? PayoutEligibleAfterUtc = null,
    string NameMatchStatus = "Unknown",
    bool HasCrossUserDuplicateIdentifier = false,
    bool? OwnerIsCrValid = null);

public sealed record UserFinancialProfileSummaryDto(
    Guid OwnerAccountId,
    string OwnerDisplayName,
    string? OwnerRoleLabel,
    bool? IsCrValid,
    string ReadinessStatus,
    int TotalActiveAccounts,
    int VerifiedCount,
    int PendingCount,
    int RejectedCount,
    int DisabledCount,
    bool HasDuplicateAlert,
    bool HasNameMismatchAlert,
    string? PrimaryProviderCode,
    string? PrimaryProviderCategory,
    string? PrimaryProviderNameAr,
    string? PrimaryProviderNameEn,
    string? PrimaryProviderLogoUrl,
    string? PrimaryCurrencyCode,
    DateTimeOffset? LatestUpdatedAtUtc);

public sealed record UserFinancialProfileDetailDto(
    UserFinancialProfileSummaryDto Summary,
    IReadOnlyList<AdminUserFinancialAccountDto> Accounts);

public sealed record CreateUserFinancialAccountRequest(
    Guid FinancialProviderId,
    string CurrencyCode,
    string IdentifierType,
    string? AccountAliasName,
    string AccountHolderName,
    string AccountNumberOrIdentifier,
    bool SupportsTopup,
    bool SupportsPayout,
    bool IsDefaultForTopup,
    string? OwnershipRelation = null,
    string? ProofAttachmentKey = null,
    string? ProofDocumentType = null);

public sealed record UpdateUserFinancialAccountRequest(
    string? AccountAliasName,
    bool SupportsTopup,
    bool SupportsPayout);

public sealed record ResubmitUserFinancialAccountRequest(
    string? OwnershipRelation,
    string? ProofAttachmentKey,
    string? ProofDocumentType);

public sealed record SetDefaultUserFinancialAccountRequest(
    bool? IsDefaultForTopup,
    bool? IsDefaultForPayout);

public sealed record VerifyUserFinancialAccountRequest(
    string? VerificationMethod = null,
    string? VerificationNotes = null,
    bool NameMatched = false,
    bool IdentifierMatched = false,
    bool ProofAuthenticAndUnique = false);

public sealed record RejectUserFinancialAccountRequest(
    string RejectionReason);

public sealed record DisableUserFinancialAccountRequest(
    string DisableReason);

public sealed record ReopenUserFinancialAccountRequest(
    string? Notes = null);

public sealed record SubmitTopUpRequest(
    Guid PlatformFinancialAccountId,
    Guid? UserFinancialAccountId,
    string TopupMethod,
    decimal Amount,
    string? ExternalReferenceNumber,
    string? ReceiptAttachmentKey,
    string? SenderReferenceHint,
    string? UserNotes,
    string IdempotencyKey);

public sealed record ApproveTopUpRequest(
    int RequestVersion,
    string? ReviewNotes,
    bool ReceiptVerifiedInStatement = false,
    bool AmountAndCurrencyMatched = false,
    bool ReferenceMatchedAndUnused = false);

public sealed record RejectTopUpRequest(
    int RequestVersion,
    string ReviewNotes);

public sealed record SubmitPayoutRequest(
    Guid UserFinancialAccountId,
    string PayoutMethod,
    decimal RequestedAmount,
    string IdempotencyKey);

public sealed record HoldPayoutForProcessingRequest(
    int RequestVersion,
    Guid PlatformFinancialAccountId,
    string? ReviewNotes);

public sealed record DisbursePayoutRequest(
    int RequestVersion,
    Guid PlatformFinancialAccountId,
    string ExternalPayoutReference,
    string? PayoutReceiptAttachmentKey,
    string? ReviewNotes);

public sealed record FailOrRejectPayoutRequest(
    int RequestVersion,
    string ReviewNotes);

public sealed record WalletTopUpRequestDto(
    Guid TopupRequestId,
    string? RequestCode,
    Guid WalletId,
    Guid OwnerAccountId,
    Guid RequestedByActorUserId,
    string OwnerDisplayName,
    string? OwnerRoleLabel,
    Guid? UserFinancialAccountId,
    string? UserAccountIdentifier,
    string? UserIdentifierType,
    Guid PlatformFinancialAccountId,
    string PlatformAccountDisplayAr,
    string PlatformAccountDisplayEn,
    string PlatformAccountIdentifier,
    string? PlatformIdentifierType,
    Guid FinancialProviderId,
    string ProviderCode,
    string ProviderCategory,
    string ProviderNameAr,
    string ProviderNameEn,
    string? ProviderLogoUrl,
    string TopupMethod,
    string CurrencyCode,
    decimal Amount,
    string? ExternalReferenceNumber,
    string? ReceiptAttachmentKey,
    string? ReceiptPreviewUrl,
    string? SenderReferenceHint,
    string? UserNotes,
    string TopupStatus,
    Guid? ReviewedByFinanceAdminUserId,
    DateTimeOffset? ReviewedAtUtc,
    string? ReviewNotes,
    Guid? CreditLedgerCommitId,
    DateTimeOffset? CreditedAtUtc,
    bool IsSelfOwnedRequest,
    int RequestVersion,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    decimal WalletAvailableBalance = 0m,
    decimal WalletHeldBalance = 0m);

public sealed record PayoutRequestDto(
    Guid PayoutRequestId,
    string? RequestCode,
    Guid WalletId,
    Guid OwnerAccountId,
    Guid RequestedByActorUserId,
    string OwnerDisplayName,
    string? OwnerRoleLabel,
    Guid UserFinancialAccountId,
    string UserBeneficiaryFullName,
    string UserAccountIdentifier,
    string UserIdentifierType,
    Guid? PlatformFinancialAccountId,
    string? PlatformAccountDisplayAr,
    string? PlatformAccountDisplayEn,
    string? PlatformAccountIdentifier,
    Guid FinancialProviderId,
    string ProviderCode,
    string ProviderCategory,
    string ProviderNameAr,
    string ProviderNameEn,
    string? ProviderLogoUrl,
    string PayoutMethod,
    string CurrencyCode,
    decimal RequestedAmount,
    decimal ProviderFeeAmount,
    decimal NetDisbursementAmount,
    string PayoutStatus,
    Guid HoldLedgerCommitId,
    Guid? SettlementLedgerCommitId,
    Guid? ReversalLedgerCommitId,
    string? ExternalPayoutReference,
    string? PayoutReceiptAttachmentKey,
    string? PayoutReceiptPreviewUrl,
    Guid? ReviewedByFinanceAdminUserId,
    DateTimeOffset? ReviewedAtUtc,
    string? ReviewNotes,
    DateTimeOffset? DisbursedAtUtc,
    bool IsSelfOwnedRequest,
    int RequestVersion,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    decimal WalletAvailableBalance = 0m,
    decimal WalletHeldBalance = 0m);
