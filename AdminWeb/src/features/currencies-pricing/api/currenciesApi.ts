import { CatalogApiError } from '../../cargo-catalogs/api/cargoCatalogsApi.ts';
import type {
  CurrencyDto,
  CurrencyFormInput,
  CurrencyVersionPayload,
} from '../types/currencies.types.ts';

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const API_BASE = '/api/v1/admin/finance/currencies';

async function requestCurrencyJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new CatalogApiError('apiUnavailable');
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new CatalogApiError('apiUnavailable');
  }

  let body: ApiEnvelope<T> | T;
  try {
    body = (await response.json()) as ApiEnvelope<T> | T;
  } catch {
    throw new CatalogApiError('apiUnavailable');
  }

  if (!response.ok) {
    if (response.status === 401) throw new CatalogApiError('unauthorized');
    if (response.status === 403) throw new CatalogApiError('forbidden');
    if (response.status === 409) throw new CatalogApiError('conflict');
    if (response.status === 400 || response.status === 422) {
      const msg =
        typeof body === 'object' && body && 'message' in body
          ? body.message
          : undefined;
      throw new CatalogApiError('validation', msg);
    }
    throw new CatalogApiError('serverError');
  }

  if (
    typeof body === 'object' &&
    body !== null &&
    'data' in body &&
    body.data !== undefined
  ) {
    return body.data;
  }
  return body as T;
}

export const currenciesApi = {
  getVersion(): Promise<CurrencyVersionPayload> {
    return requestCurrencyJson<CurrencyVersionPayload>('/version');
  },

  listCurrencies(): Promise<CurrencyDto[]> {
    return requestCurrencyJson<CurrencyDto[]>('');
  },

  createCurrency(input: CurrencyFormInput): Promise<CurrencyDto> {
    return requestCurrencyJson<CurrencyDto>('', {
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
      }),
    });
  },

  updateCurrency(
    currencyCode: string,
    input: CurrencyFormInput,
    auditReason?: string,
  ): Promise<CurrencyDto> {
    return requestCurrencyJson<CurrencyDto>(
      `/${encodeURIComponent(currencyCode)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          nameAr: input.nameAr.trim(),
          nameEn: input.nameEn.trim(),
          symbolAr: input.symbolAr.trim(),
          symbolEn: input.symbolEn.trim(),
          minFreightAmount: Number(input.minFreightAmount),
          minTopupAmount: Number(input.minTopupAmount),
          isAllowedForFreight: input.isAllowedForFreight,
          isAllowedForCargoValue: input.isAllowedForCargoValue,
          auditReason: auditReason?.trim() || null,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
        }),
      },
    );
  },

  toggleActive(
    currencyCode: string,
    auditReason?: string,
  ): Promise<unknown> {
    return requestCurrencyJson(
      `/${encodeURIComponent(currencyCode)}/toggle-active`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          auditReason: auditReason?.trim() || null,
        }),
      },
    );
  },

  reorder(orderedCodes: string[]): Promise<unknown> {
    return requestCurrencyJson('/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ orderedCodes }),
    });
  },
};
