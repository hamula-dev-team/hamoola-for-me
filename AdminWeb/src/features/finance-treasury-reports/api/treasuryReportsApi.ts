import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  FinancialAnalyticsReportDto,
  TreasuryAccountStatementDto,
  TreasuryCurrencyOverviewDto,
  TreasuryReconciliationSnapshotDto,
} from '../types/treasuryReports.types.ts';

const requestTreasuryJson = createApiClient('/api/v1/admin/finance/treasury');

export const treasuryReportsApi = {
  getOverview(
    currencyCode: string,
    signal?: AbortSignal,
  ): Promise<TreasuryCurrencyOverviewDto> {
    return requestTreasuryJson<TreasuryCurrencyOverviewDto>(
      `/overview?currencyCode=${encodeURIComponent(currencyCode)}`,
      { signal },
    );
  },

  getAccountStatement(
    platformAccountId: string,
    params?: { fromUtc?: string; toUtc?: string; movementKind?: string },
    signal?: AbortSignal,
  ): Promise<TreasuryAccountStatementDto> {
    const q = new URLSearchParams();
    if (params?.fromUtc) q.set('fromUtc', params.fromUtc);
    if (params?.toUtc) q.set('toUtc', params.toUtc);
    if (params?.movementKind && params.movementKind !== 'All') {
      q.set('movementKind', params.movementKind);
    }
    const qs = q.toString();
    return requestTreasuryJson<TreasuryAccountStatementDto>(
      `/accounts/${encodeURIComponent(platformAccountId)}/statement${qs ? `?${qs}` : ''}`,
      { signal },
    );
  },

  postInternalTransfer(payload: {
    sourcePlatformAccountId: string;
    destinationPlatformAccountId: string;
    amount: number;
    transferFeeAmount: number;
    externalReference: string;
    notes: string;
  }): Promise<unknown> {
    return requestTreasuryJson<unknown>('/transfers', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        externalReference: payload.externalReference.trim(),
        notes: payload.notes.trim(),
      }),
    });
  },

  postTreasuryFunding(payload: {
    targetPlatformAccountId: string;
    amount: number;
    externalReference: string;
    notes: string;
  }): Promise<unknown> {
    return requestTreasuryJson<unknown>('/funding', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        externalReference: payload.externalReference.trim(),
        notes: payload.notes.trim(),
      }),
    });
  },

  recordReconciliation(payload: {
    platformAccountId: string;
    actualReportedBalance: number;
    statementReference?: string;
    notes?: string;
  }): Promise<TreasuryReconciliationSnapshotDto> {
    return requestTreasuryJson<TreasuryReconciliationSnapshotDto>(
      '/reconciliations',
      {
        method: 'POST',
        body: JSON.stringify({
          platformAccountId: payload.platformAccountId,
          actualReportedBalance: payload.actualReportedBalance,
          statementReference: payload.statementReference?.trim() || null,
          notes: payload.notes?.trim() || null,
        }),
      },
    );
  },

  listReconciliations(
    currencyCode: string,
    platformAccountId?: string,
    signal?: AbortSignal,
  ): Promise<TreasuryReconciliationSnapshotDto[]> {
    const q = new URLSearchParams({ currencyCode });
    if (platformAccountId) q.set('platformAccountId', platformAccountId);
    return requestTreasuryJson<TreasuryReconciliationSnapshotDto[]>(
      `/reconciliations?${q.toString()}`,
      { signal },
    );
  },

  getCashflowReport(
    currencyCode: string,
    fromUtc: string,
    toUtc: string,
    signal?: AbortSignal,
  ): Promise<FinancialAnalyticsReportDto> {
    const q = new URLSearchParams({ currencyCode, fromUtc, toUtc });
    return requestTreasuryJson<FinancialAnalyticsReportDto>(
      `/reports/cashflow?${q.toString()}`,
      { signal },
    );
  },
};
