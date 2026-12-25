namespace Hamoola.Modules.Finance.Application.Features.Treasury;

public sealed record TreasuryReconciliationSnapshotDto(
    Guid SnapshotId,
    Guid PlatformAccountId,
    string AccountDisplayNameAr,
    string AccountDisplayNameEn,
    string AccountNumberOrIdentifier,
    string ProviderCode,
    string ProviderCategory,
    string ProviderNameAr,
    string ProviderNameEn,
    string? ProviderLogoUrl,
    string CurrencyCode,
    decimal LedgerBalanceAtCheck,
    decimal ActualReportedBalance,
    decimal VarianceAmount,
    string ReconciliationStatus,
    string? StatementReference,
    string? Notes,
    Guid CheckedByActorUserId,
    string? CheckedByActorName,
    DateTimeOffset CheckedAtUtc);

public sealed record TreasuryAccountMonitorDto(
    Guid PlatformAccountId,
    Guid FinancialProviderId,
    Guid LinkedLedgerAccountId,
    string ProviderCode,
    string ProviderCategory,
    string ProviderNameAr,
    string ProviderNameEn,
    string? ProviderLogoUrl,
    string CurrencyCode,
    string IdentifierType,
    string AccountDisplayNameAr,
    string AccountDisplayNameEn,
    string AccountHolderName,
    string AccountNumberOrIdentifier,
    bool IsAllowedForTopup,
    bool IsAllowedForPayoutSource,
    bool IsActive,
    decimal? DailyCollectionLimit,
    decimal TodayCollectionTotal,
    decimal CurrentLedgerBalance,
    decimal TotalInflowAmount,
    decimal TotalOutflowAmount,
    string? LastReconciliationStatus,
    decimal? LastReconciliationVariance,
    DateTimeOffset? LastReconciledAtUtc);

public sealed record TreasuryCurrencyOverviewDto(
    string CurrencyCode,
    decimal TotalTreasuryLiquidity,
    decimal BanksLiquidity,
    decimal EWalletsLiquidity,
    decimal RemittanceLiquidity,
    decimal TotalCustomerAvailableWallets,
    decimal TotalCustomerHeldBalances,
    decimal TotalCustomerLiabilities,
    decimal EarnedPlatformRevenue,
    decimal TreasuryEquityCapital,
    decimal TreasuryTransferFeeExpenses,
    decimal NetSurplusOrDeficit,
    decimal CoveragePercent,
    string SolvencyStatus,
    int ActiveTreasuryAccountsCount,
    int NegativeAccountsCount,
    int ActiveCustomerWalletsCount,
    IReadOnlyList<TreasuryAccountMonitorDto> Accounts);

public sealed record TreasuryStatementLineDto(
    Guid LedgerEntryId,
    Guid LedgerCommitId,
    string CommitReference,
    string CommitType,
    string SourceOperationType,
    string FriendlyOperationCode,
    string MovementKind,
    string Direction,
    decimal Amount,
    decimal RunningBalance,
    string CurrencyCode,
    string CounterpartyNameAr,
    string CounterpartyNameEn,
    string? CounterpartyRoleLabel,
    string? ExternalReference,
    string? ReceiptPreviewUrl,
    string? Memo,
    DateTimeOffset PostedAtUtc);

public sealed record TreasuryAccountStatementDto(
    TreasuryAccountMonitorDto Account,
    DateTimeOffset? FromUtc,
    DateTimeOffset? ToUtc,
    decimal OpeningBalanceBeforePeriod,
    decimal PeriodInflowTotal,
    decimal PeriodOutflowTotal,
    decimal ClosingLedgerBalance,
    int TotalLinesCount,
    IReadOnlyList<TreasuryStatementLineDto> Lines);

public sealed record CashflowTimeBucketDto(
    int BucketIndex,
    DateTimeOffset StartUtc,
    DateTimeOffset EndUtc,
    string LabelAr,
    string LabelEn,
    decimal InflowAmount,
    decimal OutflowAmount,
    decimal NetCashflowAmount,
    decimal EarnedFeesAmount);

public sealed record ProviderChannelReportDto(
    Guid ProviderId,
    string ProviderCode,
    string ProviderCategory,
    string ProviderNameAr,
    string ProviderNameEn,
    string? ProviderLogoUrl,
    string CurrencyCode,
    int TopUpCount,
    decimal TopUpTotalAmount,
    int PayoutCount,
    decimal PayoutTotalAmount,
    decimal InternalTransferInAmount,
    decimal InternalTransferOutAmount,
    decimal TreasuryFundingAmount,
    decimal EarnedFeesAmount,
    decimal CurrentLiquidityBalance);

public sealed record FinancialAnalyticsReportDto(
    string CurrencyCode,
    DateTimeOffset FromUtc,
    DateTimeOffset ToUtc,
    decimal TotalCustomerTopUpsInflow,
    decimal TotalCustomerPayoutsOutflow,
    decimal NetOperatingCashflow,
    decimal TotalCapitalFundingInflow,
    decimal TotalInternalTransfersVolume,
    decimal TotalEarnedRevenue,
    decimal EscrowCommissionsRevenue,
    decimal PayoutFeesRevenue,
    decimal TransferFeeExpenses,
    IReadOnlyList<CashflowTimeBucketDto> TimeBuckets,
    IReadOnlyList<ProviderChannelReportDto> ProviderChannels);

public sealed record CreateTreasuryTransferRequest(
    Guid SourcePlatformAccountId,
    Guid DestinationPlatformAccountId,
    decimal Amount,
    decimal TransferFeeAmount,
    string ExternalReference,
    string Notes,
    string? IdempotencyKey = null);

public sealed record CreateTreasuryFundingRequest(
    Guid TargetPlatformAccountId,
    decimal Amount,
    string ExternalReference,
    string Notes,
    string? IdempotencyKey = null);

public sealed record RecordBankReconciliationRequest(
    Guid PlatformAccountId,
    decimal ActualReportedBalance,
    string? StatementReference,
    string? Notes);
