import { requestApiJson } from '../../../shared/api/httpClient.ts';
import type {
  CurrencyDto,
  CurrencyFormInput,
  CurrencyVersionPayload,
  PublicCurrenciesSyncResponse,
} from '../types/currencies.types.ts';

const API_BASE = '/api/v1/admin/finance/currencies';
const PUBLIC_SYNC_URL = '/api/v1/public/catalogs/currencies/sync';

export const currenciesApi = {
  getVersion(signal?: AbortSignal): Promise<CurrencyVersionPayload> {
    return requestApiJson<CurrencyVersionPayload>(`${API_BASE}/version`, { signal });
  },

  listCurrencies(signal?: AbortSignal): Promise<CurrencyDto[]> {
    return requestApiJson<CurrencyDto[]>(API_BASE, { signal });
  },

  /** Public active-currencies read for non-finance operational pages such as Loads & Marketplace. */
  async listPublicActiveCurrencies(signal?: AbortSignal): Promise<CurrencyDto[]> {
    const sync = await requestApiJson<PublicCurrenciesSyncResponse>(
      `${PUBLIC_SYNC_URL}?currenciesVersion=0`,
      { signal },
    );
    return sync.currencies ?? [];
  },

  createCurrency(input: CurrencyFormInput): Promise<CurrencyDto> {
    return requestApiJson<CurrencyDto>(API_BASE, {
      method: 'POST',
      body: JSON.stringify({
        currencyCode: input.currencyCode.trim().toUpperCase(),
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn.trim(),
        symbolAr: input.symbolAr.trim(),
        symbolEn: input.symbolEn.trim(),
        decimalPlaces: Number(input.decimalPlaces),
        minFreightAmount: Number(input.minFreightAmount),
        minTopupAmount: Number(input.minTopupAmount),
        isAllowedForFreight: input.isAllowedForFreight,
        isAllowedForCargoValue: input.isAllowedForCargoValue,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
        auditReason: input.auditReason?.trim() || null,
        rowVersion: null,
      }),
    });
  },

  updateCurrency(
    currencyCode: string,
    input: CurrencyFormInput,
    auditReason?: string,
    rowVersion?: string | null,
  ): Promise<CurrencyDto> {
    return requestApiJson<CurrencyDto>(
      `${API_BASE}/${encodeURIComponent(currencyCode.trim().toUpperCase())}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          currencyCode: currencyCode.trim().toUpperCase(),
          nameAr: input.nameAr.trim(),
          nameEn: input.nameEn.trim(),
          symbolAr: input.symbolAr.trim(),
          symbolEn: input.symbolEn.trim(),
          decimalPlaces: Number(input.decimalPlaces),
          minFreightAmount: Number(input.minFreightAmount),
          minTopupAmount: Number(input.minTopupAmount),
          isAllowedForFreight: input.isAllowedForFreight,
          isAllowedForCargoValue: input.isAllowedForCargoValue,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
          auditReason: auditReason?.trim() || null,
          rowVersion: rowVersion ?? input.rowVersion ?? null,
        }),
      },
    );
  },

  toggleActive(
    currencyCode: string,
    isActive: boolean,
    auditReason?: string,
    rowVersion?: string | null,
  ): Promise<boolean> {
    return requestApiJson<boolean>(
      `${API_BASE}/${encodeURIComponent(currencyCode.trim().toUpperCase())}/active`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          isActive,
          auditReason: auditReason?.trim() || null,
          rowVersion: rowVersion ?? null,
        }),
      },
    );
  },

  reorder(orderedCodes: string[]): Promise<boolean> {
    return requestApiJson<boolean>(`${API_BASE}/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ orderedCodes }),
    });
  },
};
