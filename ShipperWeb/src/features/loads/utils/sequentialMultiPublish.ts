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

/** Summarizes only loads that have not already published successfully. */
export function summarizeRemainingPlanByCurrency(
  plan: SequentialPublishPlanItem[],
  states: SequentialPublishItemState[],
): SequentialPublishCurrencyTotal[] {
  const stateByLoadId = new Map(states.map((state) => [state.loadId, state]));
  return summarizePlanByCurrency(
    plan.filter((row) => stateByLoadId.get(row.loadId)?.status !== 'succeeded'),
  );
}

const PUBLISH_STATE_STORAGE_PREFIX = 'hamoola:shipper:sequential-publish:v1:';

function normalizeRecoveredState(state: SequentialPublishItemState): SequentialPublishItemState {
  if (state.status !== 'publishing') return state;
  return {
    ...state,
    status: 'failed',
    errorMessage: null,
    errorCode: 'PublishOutcomeUnknown',
    keepIdempotencyKey: true,
  };
}

/** Stores only publication operation metadata in the current tab, never draft content or auth data. */
export function readSequentialPublishStates(ownerAccountId: string): SequentialPublishItemState[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(
      `${PUBLISH_STATE_STORAGE_PREFIX}${encodeURIComponent(ownerAccountId)}`,
    );
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const storedStates = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { states?: unknown }).states)
        ? (parsed as { states: unknown[] }).states
        : [];
    return storedStates.filter((value): value is SequentialPublishItemState => {
      if (!value || typeof value !== 'object') return false;
      const candidate = value as Partial<SequentialPublishItemState>;
      return typeof candidate.loadId === 'string' &&
        typeof candidate.publicLoadNumber === 'string' &&
        typeof candidate.rowVersion === 'string' &&
        typeof candidate.idempotencyKey === 'string' && candidate.idempotencyKey.length > 0 &&
        typeof candidate.keepIdempotencyKey === 'boolean' &&
        (candidate.audience === null || candidate.audience === 'AllProviders' ||
          candidate.audience === 'IndependentDriversOnly' || candidate.audience === 'TransportPartnersOnly') &&
        ['pending', 'publishing', 'succeeded', 'failed'].includes(String(candidate.status));
    }).map(normalizeRecoveredState);
  } catch {
    return [];
  }
}

export function readSequentialPublishPlan(ownerAccountId: string): SequentialPublishPlanItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(
      `${PUBLISH_STATE_STORAGE_PREFIX}${encodeURIComponent(ownerAccountId)}`,
    );
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as { plan?: unknown }).plan)) return [];
    return (parsed as { plan: unknown[] }).plan.filter((value): value is SequentialPublishPlanItem => {
      if (!value || typeof value !== 'object') return false;
      const row = value as Partial<SequentialPublishPlanItem>;
      return typeof row.loadId === 'string' && typeof row.rowVersion === 'string' &&
        typeof row.publicLoadNumber === 'string' && typeof row.loadCurrency === 'string' &&
        ['OpenBidding', 'FixedPriceInstantBook'].includes(String(row.pricingMode));
    });
  } catch {
    return [];
  }
}

export function writeSequentialPublishStates(
  ownerAccountId: string,
  states: SequentialPublishItemState[],
  plan: SequentialPublishPlanItem[] = [],
): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      `${PUBLISH_STATE_STORAGE_PREFIX}${encodeURIComponent(ownerAccountId)}`,
      JSON.stringify({ plan, states }),
    );
  } catch {
    // Session storage can be disabled; idempotency still protects live retries.
  }
}

/** Runs non-critical local draft cleanup after the backend publish has committed. */
export async function publishThenCleanupLocalDraft<T>(
  publish: () => Promise<T>,
  cleanup: () => Promise<unknown>,
): Promise<T> {
  const result = await publish();
  try {
    await cleanup();
  } catch {
    // Local cleanup failure cannot change the committed publish result.
  }
  return result;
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
