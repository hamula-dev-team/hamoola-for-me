import { createApiClient } from '../../../shared/api/httpClient.ts';
import { getActiveAdminToken } from '../../../shared/auth/sessionManager.ts';
import type {
  EscrowAgingReportDto,
  MultiCurrencyTrialBalanceDto,
  SettlementsReportDto,
  UserAccountStatementDto,
} from '../types/treasuryReports.types.ts';

const requestReportsJson = createApiClient('/api/v1/admin/finance/reports');

function buildQuery(params: Record<string, string | boolean | undefined | null>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '' || v === 'ALL' || v === 'All') continue;
    q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

/** Downloads an authenticated PDF binary stream directly from the backend and triggers browser save. */
export async function downloadAuthenticatedPdf(url: string, fallbackFilename: string): Promise<void> {
  const token = getActiveAdminToken();
  const res = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!res.ok) {
    throw new Error(`PDF download failed (${res.status})`);
  }
  const disposition = res.headers.get('content-disposition');
  const match = disposition?.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
  const filename = match?.[1] ? decodeURIComponent(match[1]) : fallbackFilename;
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
}

export const financialReportsApi = {
  getUserStatement(
    ownerAccountId: string,
    params: {
      currencyCode: string;
      fromUtc?: string;
      toUtc?: string;
      userFinancialAccountId?: string;
      providerId?: string;
      movementKind?: string;
      fullAccountNumbers?: boolean;
    },
    signal?: AbortSignal,
  ): Promise<UserAccountStatementDto> {
    const qs = buildQuery({
      currencyCode: params.currencyCode,
      fromUtc: params.fromUtc,
      toUtc: params.toUtc,
      userFinancialAccountId: params.userFinancialAccountId,
      providerId: params.providerId,
      movementKind: params.movementKind,
      fullAccountNumbers: params.fullAccountNumbers,
    });
    return requestReportsJson<UserAccountStatementDto>(
      `/users/${encodeURIComponent(ownerAccountId)}/statement${qs}`,
      { signal },
    );
  },

  downloadUserStatementPdf(
    ownerAccountId: string,
    params: {
      currencyCode: string;
      fromUtc?: string;
      toUtc?: string;
      userFinancialAccountId?: string;
      providerId?: string;
      movementKind?: string;
      fullAccountNumbers?: boolean;
      lang: 'ar' | 'en';
    },
  ): Promise<void> {
    const qs = buildQuery(params);
    return downloadAuthenticatedPdf(
      `/api/v1/admin/finance/reports/users/${encodeURIComponent(ownerAccountId)}/statement/pdf${qs}`,
      `hamoola-statement-${params.currencyCode}.pdf`,
    );
  },

  downloadTreasuryStatementPdf(
    platformAccountId: string,
    params: { fromUtc?: string; toUtc?: string; movementKind?: string; lang: 'ar' | 'en' },
  ): Promise<void> {
    const qs = buildQuery(params);
    return downloadAuthenticatedPdf(
      `/api/v1/admin/finance/reports/treasury/${encodeURIComponent(platformAccountId)}/statement/pdf${qs}`,
      'hamoola-treasury-statement.pdf',
    );
  },

  getTrialBalance(signal?: AbortSignal): Promise<MultiCurrencyTrialBalanceDto> {
    return requestReportsJson<MultiCurrencyTrialBalanceDto>('/trial-balance', { signal });
  },

  downloadTrialBalancePdf(lang: 'ar' | 'en'): Promise<void> {
    return downloadAuthenticatedPdf(
      `/api/v1/admin/finance/reports/trial-balance/pdf?lang=${encodeURIComponent(lang)}`,
      'hamoola-trial-balance.pdf',
    );
  },

  getSettlementsReport(
    params: {
      currencyCode: string;
      fromUtc?: string;
      toUtc?: string;
      kind?: string;
      roleGroup?: string;
      providerId?: string;
    },
    signal?: AbortSignal,
  ): Promise<SettlementsReportDto> {
    const qs = buildQuery(params);
    return requestReportsJson<SettlementsReportDto>(`/settlements${qs}`, { signal });
  },

  downloadSettlementsPdf(params: {
    currencyCode: string;
    fromUtc?: string;
    toUtc?: string;
    kind?: string;
    roleGroup?: string;
    providerId?: string;
    lang: 'ar' | 'en';
  }): Promise<void> {
    const qs = buildQuery(params);
    return downloadAuthenticatedPdf(
      `/api/v1/admin/finance/reports/settlements/pdf${qs}`,
      `hamoola-settlements-${params.currencyCode}.pdf`,
    );
  },

  getEscrowAgingReport(
    currencyCode: string,
    signal?: AbortSignal,
  ): Promise<EscrowAgingReportDto> {
    return requestReportsJson<EscrowAgingReportDto>(
      `/escrow-aging?currencyCode=${encodeURIComponent(currencyCode)}`,
      { signal },
    );
  },

  downloadEscrowAgingPdf(currencyCode: string, lang: 'ar' | 'en'): Promise<void> {
    return downloadAuthenticatedPdf(
      `/api/v1/admin/finance/reports/escrow-aging/pdf?currencyCode=${encodeURIComponent(currencyCode)}&lang=${encodeURIComponent(lang)}`,
      `hamoola-escrow-aging-${currencyCode}.pdf`,
    );
  },

  downloadCashflowPdf(params: {
    currencyCode: string;
    fromUtc?: string;
    toUtc?: string;
    lang: 'ar' | 'en';
  }): Promise<void> {
    const qs = buildQuery(params);
    return downloadAuthenticatedPdf(
      `/api/v1/admin/finance/reports/cashflow/pdf${qs}`,
      `hamoola-cashflow-${params.currencyCode}.pdf`,
    );
  },
};
