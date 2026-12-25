import type { ProviderCategory } from '../../finance-providers/index.ts';

export type TreasuryTabKey = 'accounts' | 'reports' | 'reconciliations';
export type TreasuryViewMode = 'cards' | 'table';
export type TreasuryPeriodKey = '7d' | '30d' | '90d';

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
