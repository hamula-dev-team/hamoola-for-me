namespace Hamoola.Modules.Finance.Application.Features.Transfers;

public sealed record UserFinancialAccountDto(
    Guid UserFinancialAccountId,
    Guid OwnerAccountId,
    Guid FinancialProviderId,
    string ProviderCode,
    string ProviderNameAr,
    string ProviderNameEn,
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
    bool IsActive,
    DateTimeOffset UpdatedAtUtc);

public sealed record CreateUserFinancialAccountRequest(
    Guid FinancialProviderId,
    string CurrencyCode,
    string IdentifierType,
    string? AccountAliasName,
    string AccountHolderName,
    string AccountNumberOrIdentifier,
    bool SupportsTopup,
    bool SupportsPayout,
    bool IsDefaultForTopup);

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
    string? ReviewNotes);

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
    DateTimeOffset UpdatedAtUtc);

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
    DateTimeOffset UpdatedAtUtc);
