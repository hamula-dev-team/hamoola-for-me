namespace Hamoola.Modules.Finance.Application.Features.Reporting;

/// <summary>Filter parameters for user and sub-account statements.</summary>
public sealed record UserStatementQuery(
    Guid OwnerAccountId,
    string CurrencyCode,
    DateTimeOffset? FromUtc = null,
    DateTimeOffset? ToUtc = null,
    Guid? UserFinancialAccountId = null,
    Guid? FinancialProviderId = null,
    string? MovementKind = null,
    bool IncludeFullAccountNumbers = false);

/// <summary>Lightweight saved financial account metadata used inside statements and pickers.</summary>
public sealed record UserStatementAccountOptionDto(
    Guid UserFinancialAccountId,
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
    string VerificationStatus,
    bool IsActive);

/// <summary>Single posted movement line in a user or sub-account statement.</summary>
public sealed record UserStatementLineDto(
    Guid LedgerEntryId,
    Guid LedgerCommitId,
    string CommitReference,
    string FriendlyOperationCode,
    string MovementKind,
    string Direction,
    string TitleAr,
    string TitleEn,
    string? UserAccountDisplayName,
    string? UserAccountIdentifier,
    string? ProviderCode,
    string? ProviderNameAr,
    string? ProviderNameEn,
    string? TreasuryAccountShortNameAr,
    string? TreasuryAccountShortNameEn,
    string? ExternalReference,
    decimal Amount,
    decimal RunningBalance,
    string CurrencyCode,
    string StatusLabelAr,
    string StatusLabelEn,
    string? Memo,
    DateTimeOffset PostedAtUtc);

/// <summary>Non-posted pending or rejected transfer request shown separately from the posted ledger balance.</summary>
public sealed record PendingTransferRequestSummaryDto(
    Guid RequestId,
    string FriendlyCode,
    string RequestKind,
    string Status,
    decimal Amount,
    decimal FeeAmount,
    string CurrencyCode,
    string ProviderNameAr,
    string ProviderNameEn,
    string? UserAccountIdentifier,
    string? ExternalReference,
    string? Notes,
    DateTimeOffset CreatedAtUtc);

/// <summary>Authoritative Account Statement for a Shipper, Transport Partner, or Independent Driver.</summary>
public sealed record UserAccountStatementDto(
    string StatementReference,
    string IntegrityHash,
    DateTimeOffset GeneratedAtUtc,
    Guid OwnerAccountId,
    string OwnerDisplayName,
    string? OwnerRoleLabel,
    string CurrencyCode,
    DateTimeOffset? FromUtc,
    DateTimeOffset? ToUtc,
    string FilterScope,
    UserStatementAccountOptionDto? SelectedAccount,
    string? SelectedProviderCode,
    string? SelectedProviderNameAr,
    string? SelectedProviderNameEn,
    decimal OpeningBalanceBeforePeriod,
    decimal PeriodInflowTotal,
    decimal PeriodOutflowTotal,
    decimal ClosingAvailableBalance,
    decimal ClosingHeldBalance,
    decimal ChannelTopUpTotal,
    decimal ChannelPayoutTotal,
    decimal ChannelNetFlow,
    int TotalLinesCount,
    IReadOnlyList<UserStatementLineDto> Lines,
    IReadOnlyList<PendingTransferRequestSummaryDto> PendingOrRejectedRequests,
    IReadOnlyList<UserStatementAccountOptionDto> AvailableAccounts);

/// <summary>Single line in a double-entry trial balance report.</summary>
public sealed record TrialBalanceLineDto(
    string AccountGroup,
    string AccountCode,
    string LabelAr,
    string LabelEn,
    string? ProviderCode,
    string? ProviderCategory,
    string? ProviderLogoUrl,
    decimal DebitBalance,
    decimal CreditBalance);

/// <summary>Strictly single-currency trial balance proving Sum(Debits) == Sum(Credits).</summary>
public sealed record CurrencyTrialBalanceDto(
    string CurrencyCode,
    decimal TotalDebits,
    decimal TotalCredits,
    decimal Variance,
    bool IsBalanced,
    decimal TotalTreasuryLiquidity,
    decimal TotalCustomerAvailable,
    decimal TotalCustomerHeld,
    decimal TotalCustomerLiabilities,
    decimal TotalEarnedRevenue,
    decimal TotalEquityCapital,
    decimal TotalExpenses,
    decimal NetSurplusOrDeficit,
    decimal CoveragePercent,
    string SolvencyStatus,
    IReadOnlyList<TrialBalanceLineDto> Lines);

/// <summary>Side-by-side multi-currency trial balance snapshot (never sums mixed currencies).</summary>
public sealed record MultiCurrencyTrialBalanceDto(
    string ReportReference,
    string IntegrityHash,
    DateTimeOffset AsOfUtc,
    IReadOnlyList<CurrencyTrialBalanceDto> Currencies);

/// <summary>Single row in the unified Top-Ups &amp; Payouts settlements report.</summary>
public sealed record SettlementReportRowDto(
    Guid RequestId,
    string FriendlyCode,
    string Kind,
    string Status,
    Guid OwnerAccountId,
    string OwnerDisplayName,
    string? OwnerRoleLabel,
    string ProviderCode,
    string ProviderCategory,
    string ProviderNameAr,
    string ProviderNameEn,
    string? ProviderLogoUrl,
    string? UserAccountIdentifier,
    string? TreasuryAccountShortNameAr,
    string? TreasuryAccountShortNameEn,
    string CurrencyCode,
    decimal GrossAmount,
    decimal FeeAmount,
    decimal NetAmount,
    string? ExternalReference,
    string? ReviewedByName,
    double? ProcessingMinutes,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? ReviewedAtUtc);

/// <summary>Unified settlements report across top-ups and payouts for one currency and period.</summary>
public sealed record SettlementsReportDto(
    string ReportReference,
    string IntegrityHash,
    DateTimeOffset GeneratedAtUtc,
    string CurrencyCode,
    DateTimeOffset FromUtc,
    DateTimeOffset ToUtc,
    string? KindFilter,
    string? RoleGroupFilter,
    int TopUpCount,
    decimal TopUpApprovedTotal,
    int PayoutCount,
    decimal PayoutDisbursedTotal,
    decimal TotalPayoutFees,
    int PendingCount,
    int RejectedOrFailedCount,
    IReadOnlyList<SettlementReportRowDto> Rows);

/// <summary>Aging bucket aggregating active held escrow operations.</summary>
public sealed record EscrowAgingBucketDto(
    string BucketKey,
    string LabelAr,
    string LabelEn,
    int Count,
    decimal TotalHoldAmount);

/// <summary>Single active held escrow entry inside the aging report.</summary>
public sealed record EscrowAgingItemDto(
    Guid EscrowOperationId,
    string FriendlyLoadCode,
    Guid OwnerAccountId,
    string OwnerDisplayName,
    string? OwnerRoleLabel,
    string OperationStage,
    string CurrencyCode,
    decimal FreightAmount,
    decimal OwnerFeeAmount,
    decimal TotalHoldAmount,
    int DaysOld,
    string BucketKey,
    string? LastFailureCode,
    DateTimeOffset HeldAtUtc);

/// <summary>Escrow and holds aging report strictly scoped to one currency.</summary>
public sealed record EscrowAgingReportDto(
    string ReportReference,
    string IntegrityHash,
    DateTimeOffset AsOfUtc,
    string CurrencyCode,
    int TotalActiveCount,
    decimal TotalHeldAmount,
    int AttentionRequiredCount,
    IReadOnlyList<EscrowAgingBucketDto> Buckets,
    IReadOnlyList<EscrowAgingItemDto> Items);
