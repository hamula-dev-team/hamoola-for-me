import type { ProviderCategory } from '../../finance-providers/index.ts';

export type TreasuryTabKey =
  | 'accounts'
  | 'userStatements'
  | 'trialBalance'
  | 'settlements'
  | 'reports'
  | 'reconciliations';
export type TreasuryViewMode = 'cards' | 'table';
export type TreasuryPeriodKey = 'all' | '7d' | '30d' | '90d' | 'custom';

export interface UserStatementAccountOptionDto {
  userFinancialAccountId: string;
  financialProviderId: string;
  providerCode: string;
  providerCategory: ProviderCategory;
  providerNameAr: string;
  providerNameEn: string;
  providerLogoUrl?: string | null;
  currencyCode: string;
  identifierType: string;
  accountAliasName?: string | null;
  accountHolderName: string;
  accountNumberOrIdentifier: string;
  verificationStatus: string;
  isActive: boolean;
}

export interface UserStatementLineDto {
  ledgerEntryId: string;
  ledgerCommitId: string;
  commitReference: string;
  friendlyOperationCode: string;
  movementKind: string;
  direction: 'Inflow' | 'Outflow';
  titleAr: string;
  titleEn: string;
  userAccountDisplayName?: string | null;
  userAccountIdentifier?: string | null;
  providerCode?: string | null;
  providerNameAr?: string | null;
  providerNameEn?: string | null;
  treasuryAccountShortNameAr?: string | null;
  treasuryAccountShortNameEn?: string | null;
  externalReference?: string | null;
  amount: number;
  runningBalance: number;
  currencyCode: string;
  statusLabelAr: string;
  statusLabelEn: string;
  memo?: string | null;
  postedAtUtc: string;
}

export interface PendingTransferRequestSummaryDto {
  requestId: string;
  friendlyCode: string;
  requestKind: 'TopUp' | 'Payout';
  status: string;
  amount: number;
  feeAmount: number;
  currencyCode: string;
  providerNameAr: string;
  providerNameEn: string;
  userAccountIdentifier?: string | null;
  externalReference?: string | null;
  notes?: string | null;
  createdAtUtc: string;
}

export interface UserAccountStatementDto {
  statementReference: string;
  integrityHash: string;
  generatedAtUtc: string;
  ownerAccountId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
  currencyCode: string;
  fromUtc?: string | null;
  toUtc?: string | null;
  filterScope: 'AllAccounts' | 'SpecificAccount' | 'SpecificProvider';
  selectedAccount?: UserStatementAccountOptionDto | null;
  selectedProviderCode?: string | null;
  selectedProviderNameAr?: string | null;
  selectedProviderNameEn?: string | null;
  openingBalanceBeforePeriod: number;
  periodInflowTotal: number;
  periodOutflowTotal: number;
  closingAvailableBalance: number;
  closingHeldBalance: number;
  channelTopUpTotal: number;
  channelPayoutTotal: number;
  channelNetFlow: number;
  totalLinesCount: number;
  lines: UserStatementLineDto[];
  pendingOrRejectedRequests: PendingTransferRequestSummaryDto[];
  availableAccounts: UserStatementAccountOptionDto[];
}

export interface TrialBalanceLineDto {
  accountGroup: 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense';
  accountCode: string;
  labelAr: string;
  labelEn: string;
  providerCode?: string | null;
  providerCategory?: ProviderCategory | null;
  providerLogoUrl?: string | null;
  debitBalance: number;
  creditBalance: number;
}

export interface CurrencyTrialBalanceDto {
  currencyCode: string;
  totalDebits: number;
  totalCredits: number;
  variance: number;
  isBalanced: boolean;
  totalTreasuryLiquidity: number;
  totalCustomerAvailable: number;
  totalCustomerHeld: number;
  totalCustomerLiabilities: number;
  totalEarnedRevenue: number;
  totalEquityCapital: number;
  totalExpenses: number;
  netSurplusOrDeficit: number;
  coveragePercent: number;
  solvencyStatus: 'FullyCovered' | 'NeedsFunding' | 'NegativeAccountAlert';
  lines: TrialBalanceLineDto[];
}

export interface MultiCurrencyTrialBalanceDto {
  reportReference: string;
  integrityHash: string;
  asOfUtc: string;
  currencies: CurrencyTrialBalanceDto[];
}

export interface SettlementReportRowDto {
  requestId: string;
  friendlyCode: string;
  kind: 'TopUp' | 'Payout';
  status: string;
  ownerAccountId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
  providerCode: string;
  providerCategory: ProviderCategory;
  providerNameAr: string;
  providerNameEn: string;
  providerLogoUrl?: string | null;
  userAccountIdentifier?: string | null;
  treasuryAccountShortNameAr?: string | null;
  treasuryAccountShortNameEn?: string | null;
  currencyCode: string;
  grossAmount: number;
  feeAmount: number;
  netAmount: number;
  externalReference?: string | null;
  reviewedByName?: string | null;
  processingMinutes?: number | null;
  createdAtUtc: string;
  reviewedAtUtc?: string | null;
}

export interface SettlementsReportDto {
  reportReference: string;
  integrityHash: string;
  generatedAtUtc: string;
  currencyCode: string;
  fromUtc: string;
  toUtc: string;
  kindFilter?: string | null;
  roleGroupFilter?: string | null;
  topUpCount: number;
  topUpApprovedTotal: number;
  payoutCount: number;
  payoutDisbursedTotal: number;
  totalPayoutFees: number;
  pendingCount: number;
  rejectedOrFailedCount: number;
  rows: SettlementReportRowDto[];
}

export interface EscrowAgingBucketDto {
  bucketKey: '0_7' | '8_15' | '16_30' | '30_plus';
  labelAr: string;
  labelEn: string;
  count: number;
  totalHoldAmount: number;
}

export interface EscrowAgingItemDto {
  escrowOperationId: string;
  friendlyLoadCode: string;
  ownerAccountId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
  operationStage: string;
  currencyCode: string;
  freightAmount: number;
  ownerFeeAmount: number;
  totalHoldAmount: number;
  daysOld: number;
  bucketKey: string;
  lastFailureCode?: string | null;
  heldAtUtc: string;
}

export interface EscrowAgingReportDto {
  reportReference: string;
  integrityHash: string;
  asOfUtc: string;
  currencyCode: string;
  totalActiveCount: number;
  totalHeldAmount: number;
  attentionRequiredCount: number;
  buckets: EscrowAgingBucketDto[];
  items: EscrowAgingItemDto[];
}

export interface TreasuryReconciliationSnapshotDto {
  snapshotId: string;
  platformAccountId: string;
  accountDisplayNameAr: string;
  accountDisplayNameEn: string;
  accountNumberOrIdentifier: string;
  providerCode: string;
  providerCategory: ProviderCategory;
  providerNameAr: string;
  providerNameEn: string;
  providerLogoUrl?: string | null;
  currencyCode: string;
  ledgerBalanceAtCheck: number;
  actualReportedBalance: number;
  varianceAmount: number;
  reconciliationStatus: 'Matched' | 'Discrepancy';
  statementReference?: string | null;
  notes?: string | null;
  checkedByActorUserId: string;
  checkedByActorName?: string | null;
  checkedAtUtc: string;
}

export interface TreasuryAccountMonitorDto {
  platformAccountId: string;
  financialProviderId: string;
  linkedLedgerAccountId: string;
  providerCode: string;
  providerCategory: ProviderCategory;
  providerNameAr: string;
  providerNameEn: string;
  providerLogoUrl?: string | null;
  currencyCode: string;
  identifierType: string;
  accountDisplayNameAr: string;
  accountDisplayNameEn: string;
  accountHolderName: string;
  accountNumberOrIdentifier: string;
  isAllowedForTopup: boolean;
  isAllowedForPayoutSource: boolean;
  isActive: boolean;
  dailyCollectionLimit?: number | null;
  todayCollectionTotal: number;
  currentLedgerBalance: number;
  totalInflowAmount: number;
  totalOutflowAmount: number;
  lastReconciliationStatus?: 'Matched' | 'Discrepancy' | null;
  lastReconciliationVariance?: number | null;
  lastReconciledAtUtc?: string | null;
}

export interface TreasuryCurrencyOverviewDto {
  currencyCode: string;
  totalTreasuryLiquidity: number;
  banksLiquidity: number;
  eWalletsLiquidity: number;
  remittanceLiquidity: number;
  totalCustomerAvailableWallets: number;
  totalCustomerHeldBalances: number;
  totalCustomerLiabilities: number;
  earnedPlatformRevenue: number;
  treasuryEquityCapital: number;
  treasuryTransferFeeExpenses: number;
  netSurplusOrDeficit: number;
  coveragePercent: number;
  solvencyStatus: 'FullyCovered' | 'NeedsFunding' | 'NegativeAccountAlert';
  activeTreasuryAccountsCount: number;
  negativeAccountsCount: number;
  activeCustomerWalletsCount: number;
  accounts: TreasuryAccountMonitorDto[];
}

export interface TreasuryStatementLineDto {
  ledgerEntryId: string;
  ledgerCommitId: string;
  commitReference: string;
  commitType: string;
  sourceOperationType: string;
  friendlyOperationCode: string;
  movementKind: 'TopUpInflow' | 'PayoutOutflow' | 'InternalTransfer' | 'TreasuryFunding';
  direction: 'Inflow' | 'Outflow';
  amount: number;
  runningBalance: number;
  currencyCode: string;
  counterpartyNameAr: string;
  counterpartyNameEn: string;
  counterpartyRoleLabel?: string | null;
  externalReference?: string | null;
  receiptPreviewUrl?: string | null;
  memo?: string | null;
  postedAtUtc: string;
}

export interface TreasuryAccountStatementDto {
  account: TreasuryAccountMonitorDto;
  fromUtc?: string | null;
  toUtc?: string | null;
  openingBalanceBeforePeriod: number;
  periodInflowTotal: number;
  periodOutflowTotal: number;
  closingLedgerBalance: number;
  totalLinesCount: number;
  lines: TreasuryStatementLineDto[];
}

export interface CashflowTimeBucketDto {
  bucketIndex: number;
  startUtc: string;
  endUtc: string;
  labelAr: string;
  labelEn: string;
  inflowAmount: number;
  outflowAmount: number;
  netCashflowAmount: number;
  earnedFeesAmount: number;
}

export interface ProviderChannelReportDto {
  providerId: string;
  providerCode: string;
  providerCategory: ProviderCategory;
  providerNameAr: string;
  providerNameEn: string;
  providerLogoUrl?: string | null;
  currencyCode: string;
  topUpCount: number;
  topUpTotalAmount: number;
  payoutCount: number;
  payoutTotalAmount: number;
  internalTransferInAmount: number;
  internalTransferOutAmount: number;
  treasuryFundingAmount: number;
  earnedFeesAmount: number;
  currentLiquidityBalance: number;
}

export interface FinancialAnalyticsReportDto {
  currencyCode: string;
  fromUtc: string;
  toUtc: string;
  totalCustomerTopUpsInflow: number;
  totalCustomerPayoutsOutflow: number;
  netOperatingCashflow: number;
  totalCapitalFundingInflow: number;
  totalInternalTransfersVolume: number;
  totalEarnedRevenue: number;
  escrowCommissionsRevenue: number;
  payoutFeesRevenue: number;
  transferFeeExpenses: number;
  timeBuckets: CashflowTimeBucketDto[];
  providerChannels: ProviderChannelReportDto[];
}

export function formatTreasuryMoney(
  amount: number,
  decimalsMap: Record<string, number>,
  currencyCode: string,
): string {
  const decimals = decimalsMap[currencyCode] ?? (currencyCode === 'YER' ? 0 : 2);
  return `${amount.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} ${currencyCode}`;
}

/** Strips verbose prefixes/currency suffixes for crisp executive card & modal display. */
export function formatShortTreasuryName(
  rawAccountName: string | null | undefined,
  fallbackProviderName?: string | null,
): string {
  const base = (rawAccountName ?? '').trim();
  const stripped = base
    .replace(/^(حساب|محفظة|شبكة)\s+خزينة\s+حمولة\s*[—–-]\s*/i, '')
    .replace(/^خزينة\s+حمولة\s*[—–-]\s*/i, '')
    .replace(/^Hamoola\s+Treasury\s*(Account|Wallet)?\s*[—–-]\s*/i, '')
    .replace(/\s*\((ريال يمني|ريال سعودي|دولار أمريكي|درهم إماراتي|YER|SAR|USD|AED)\)\s*$/i, '')
    .trim();
  if (stripped.length > 0) return stripped;
  return (fallbackProviderName ?? base).trim() || '—';
}

/** Formats ISO timestamps consistently as compact YYYY-MM-DD HH:mm (safe for RTL tabular-nums). */
export function formatCleanDateTime(isoUtc: string | null | undefined): string {
  if (!isoUtc) return '—';
  const d = new Date(isoUtc);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
