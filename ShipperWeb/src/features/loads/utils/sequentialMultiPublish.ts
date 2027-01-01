import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import type { LoadListItemDto, PagedLoadsDto } from '../types/loads.types.ts';

export type SequentialPublishMode = 'OpenBidding' | 'FixedPriceInstantBook';
export type SequentialPublishAudience =
  | 'AllProviders'
  | 'IndependentDriversOnly'
  | 'TransportPartnersOnly';

export interface SequentialPublishPlanItem {
  loadId: string;
  publicLoadNumber: string;
  rowVersion: string;
  draftAudience: SequentialPublishAudience | null;
  pricingMode: SequentialPublishMode;
  freightAmount: number | null;
  loadCurrency: string;
  serviceFeeAmount: number | null;
  requiredHoldAmount: number | null;
}

export interface SequentialPublishCurrencyTotal {
  currencyCode: string;
  count: number;
  totalFreight: number | null;
  totalServiceFees: number | null;
  totalRequiredHold: number | null;
}

export type SequentialPublishItemStatus = 'pending' | 'publishing' | 'succeeded' | 'failed';

export interface SequentialPublishItemState {
  loadId: string;
  publicLoadNumber: string;
  rowVersion: string;
  status: SequentialPublishItemStatus;
  idempotencyKey: string;
  audience: SequentialPublishAudience | null;
  publishedCycleId?: string | null;
  errorMessage?: string | null;
  errorCode?: string | null;
  /** True only when the response leaves the operation outcome ambiguous. */
  keepIdempotencyKey: boolean;
}

export interface PublishCallParams {
  loadId: string;
  rowVersion: string;
  pricingMode: SequentialPublishMode;
  audience: SequentialPublishAudience;
  idempotencyKey: string;
}

export function createPublishIdempotencyKey(loadId: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mpub-${loadId.slice(0, 8)}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function fetchAllReadyDraftItems(
  fetchPage: (page: number, pageSize: number) => Promise<PagedLoadsDto>,
): Promise<LoadListItemDto[]> {
  const pageSize = 100;
  const readyItems: LoadListItemDto[] = [];
  let page = 1;

  while (true) {
    const result = await fetchPage(page, pageSize);
    readyItems.push(...result.items.filter((item) => item.isReadyToPublish));
    if (!result.meta.hasNextPage) return readyItems;
    page += 1;
  }
}

export function buildSequentialPublishPlan(
  items: LoadListItemDto[],
  ownerCommissionRate: number,
): SequentialPublishPlanItem[] {
  return items.map((item) => {
    const pricingMode: SequentialPublishMode = item.isNegotiable
      ? 'OpenBidding'
      : 'FixedPriceInstantBook';
    const freight =
      typeof item.freightPriceAmount === 'number' &&
      Number.isFinite(item.freightPriceAmount) &&
      item.freightPriceAmount > 0
        ? item.freightPriceAmount
        : null;
    const fee =
      freight === null ? null : Math.round(freight * ownerCommissionRate * 100) / 100;
    const requiredHold =
      pricingMode === 'FixedPriceInstantBook'
        ? freight === null || fee === null
          ? null
          : Math.round((freight + fee) * 100) / 100
        : 0;

    return {
      loadId: item.loadId,
      publicLoadNumber: item.publicLoadNumber || item.loadId.slice(0, 8),
      rowVersion: item.rowVersion,
      draftAudience: item.draftAudience ?? null,
      pricingMode,
      freightAmount: freight,
      loadCurrency: (item.loadCurrency || 'YER').toUpperCase(),
      serviceFeeAmount: fee,
      requiredHoldAmount: requiredHold,
    };
  });
}

export function summarizePlanByCurrency(
  plan: SequentialPublishPlanItem[],
): SequentialPublishCurrencyTotal[] {
  const grouped = new Map<string, SequentialPublishPlanItem[]>();
  for (const row of plan) {
    const rows = grouped.get(row.loadCurrency) ?? [];
    rows.push(row);
    grouped.set(row.loadCurrency, rows);
  }

  return Array.from(grouped, ([currencyCode, rows]) => ({
    currencyCode,
    count: rows.length,
    totalFreight: rows.every((row) => row.freightAmount !== null)
      ? Math.round(rows.reduce((sum, row) => sum + (row.freightAmount ?? 0), 0) * 100) / 100
      : null,
    totalServiceFees: rows.every((row) => row.serviceFeeAmount !== null)
      ? Math.round(rows.reduce((sum, row) => sum + (row.serviceFeeAmount ?? 0), 0) * 100) / 100
      : null,
    totalRequiredHold: rows.every((row) => row.requiredHoldAmount !== null)
      ? Math.round(rows.reduce((sum, row) => sum + (row.requiredHoldAmount ?? 0), 0) * 100) / 100
      : null,
  }));
}

export function initializeSequentialStates(
  plan: SequentialPublishPlanItem[],
): SequentialPublishItemState[] {
  return plan.map((row) => ({
    loadId: row.loadId,
    publicLoadNumber: row.publicLoadNumber,
    rowVersion: row.rowVersion,
    status: 'pending',
    idempotencyKey: createPublishIdempotencyKey(row.loadId),
    audience: null,
    publishedCycleId: null,
    errorMessage: null,
    errorCode: null,
    keepIdempotencyKey: false,
  }));
}

function shouldKeepIdempotencyKey(err: unknown): boolean {
  if (err instanceof ShipperApiError) {
    if (
      err.httpStatus === 408 ||
      err.httpStatus === 429 ||
      (typeof err.httpStatus === 'number' && err.httpStatus >= 500) ||
      err.httpStatus === 0
    ) {
      return true;
    }
    if (err.httpStatus === 409) {
      const definitiveConflictCodes = new Set([
        'Common.Concurrency.Conflict',
        'Marketplace.Publishing.ActiveCycleAlreadyExists',
        'TransportRequests.Loads.CannotRepublishInCurrentStatus',
        'TransportRequests.Loads.CannotRepublishWhileSuspended',
        'TransportRequests.Loads.NotInDraftStatus',
      ]);
      return !err.code || !definitiveConflictCodes.has(err.code);
    }
    if (err.kind === 'apiUnavailable' || err.kind === 'serverError') {
      return true;
    }
    return false;
  }
  return true;
}

/** Publishes each load independently and retries only failed items. */
export async function runSequentialMultiPublish(params: {
  plan: SequentialPublishPlanItem[];
  currentStates: SequentialPublishItemState[];
  audience: SequentialPublishAudience;
  publishOne: (req: PublishCallParams) => Promise<{ publishingCycleId: string }>;
  formatError: (err: unknown) => string;
  onStateChange?: (next: SequentialPublishItemState[]) => void;
}): Promise<SequentialPublishItemState[]> {
  const states: SequentialPublishItemState[] = params.currentStates.map((s) => ({ ...s }));
  const byId = new Map(params.plan.map((p) => [p.loadId, p]));

  for (let i = 0; i < states.length; i += 1) {
    const item = states[i];
    if (item.status === 'succeeded') continue;

    const planRow = byId.get(item.loadId);
    if (!planRow) continue;

    const keepPriorAudience = item.status === 'failed' && item.keepIdempotencyKey;
    const nextKey =
      item.status === 'failed' && !item.keepIdempotencyKey
        ? createPublishIdempotencyKey(item.loadId)
        : item.idempotencyKey;
    const nextAudience = keepPriorAudience && item.audience ? item.audience : params.audience;

    states[i] = {
      ...item,
      status: 'publishing',
      idempotencyKey: nextKey,
      audience: nextAudience,
      errorMessage: null,
      errorCode: null,
    };
    params.onStateChange?.(states.map((s) => ({ ...s })));

    try {
      const res = await params.publishOne({
        loadId: planRow.loadId,
        rowVersion: planRow.rowVersion,
        pricingMode: planRow.pricingMode,
        audience: nextAudience,
        idempotencyKey: nextKey,
      });
      states[i] = {
        ...states[i],
        status: 'succeeded',
        publishedCycleId: res.publishingCycleId,
        errorMessage: null,
        errorCode: null,
        keepIdempotencyKey: false,
      };
    } catch (err) {
      const keepKey = shouldKeepIdempotencyKey(err);
      states[i] = {
        ...states[i],
        status: 'failed',
        errorMessage: params.formatError(err),
        errorCode: err instanceof ShipperApiError ? err.code : null,
        keepIdempotencyKey: keepKey,
      };
    }

    params.onStateChange?.(states.map((s) => ({ ...s })));
  }

  return states;
}
