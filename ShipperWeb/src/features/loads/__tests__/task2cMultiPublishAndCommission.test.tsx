import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../shared/i18n/index.ts';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { SchedulePricingStep } from '../components/SchedulePricingStep.tsx';
import type { LoadListItemDto } from '../types/loads.types.ts';
import { createEmptyDraftPayload } from '../utils/draftMappers.ts';
import {
  buildSequentialPublishPlan,
  fetchAllReadyDraftItems,
  initializeSequentialStates,
  publishThenCleanupLocalDraft,
  readSequentialPublishPlan,
  readSequentialPublishStates,
  runSequentialMultiPublish,
  summarizePlanByCurrency,
  summarizeRemainingPlanByCurrency,
  writeSequentialPublishStates,
} from '../utils/sequentialMultiPublish.ts';

function makeLoad(id: string, overrides: Partial<LoadListItemDto> = {}): LoadListItemDto {
  return {
    loadId: id,
    publicLoadNumber: `HML-2C-${id}`,
    ownerAccountId: 'acc-1',
    loadSource: 'ShipperLoad',
    bookingModel: 'Spot',
    loadStatus: 'Draft',
    draftVersion: 1,
    shipperReferenceNumber: null,
    primaryCargoCategoryId: 'cat-1',
    customCargoCategoryName: null,
    estimatedTotalWeightKg: 10000,
    pickupWindowStartUtc: '2027-01-05T08:00:00Z',
    pickupWindowEndUtc: '2027-01-05T12:00:00Z',
    isNegotiable: false,
    freightPriceAmount: 100_000,
    loadCurrency: 'YER',
    estimatedDistanceKm: 120,
    stopCount: 2,
    originRegionId: 'r-1',
    originCityId: 'c-1',
    originHubId: null,
    originCustomCityName: null,
    destinationRegionId: 'r-2',
    destinationCityId: 'c-2',
    destinationHubId: null,
    destinationCustomCityName: null,
    isReadyToPublish: true,
    createdAtUtc: '2027-01-01T00:00:00Z',
    updatedAtUtc: '2027-01-01T00:00:00Z',
    rowVersion: 'rv-1',
    ...overrides,
  };
}

describe('Task 2C — Commission Transparency & Sequential Multi-Publish', () => {
  it('computes 0 hold for OpenBidding and freight + fee hold for FixedPriceInstantBook without mixing currencies', () => {
    const loads: LoadListItemDto[] = [
      makeLoad('1', { isNegotiable: true, freightPriceAmount: 200_000, loadCurrency: 'YER' }),
      makeLoad('2', { isNegotiable: false, freightPriceAmount: 100_000, loadCurrency: 'YER' }),
      makeLoad('3', { isNegotiable: false, freightPriceAmount: 1_000, loadCurrency: 'SAR' }),
    ];

    const plan = buildSequentialPublishPlan(loads, 0.03);
    expect(plan[0].requiredHoldAmount).toBe(0);
    expect(plan[1].serviceFeeAmount).toBe(3_000);
    expect(plan[1].requiredHoldAmount).toBe(103_000);
    expect(plan[2].serviceFeeAmount).toBe(30);
    expect(plan[2].requiredHoldAmount).toBe(1_030);

    const totals = summarizePlanByCurrency(plan);
    expect(totals).toHaveLength(2);
    const yer = totals.find((t) => t.currencyCode === 'YER')!;
    const sar = totals.find((t) => t.currencyCode === 'SAR')!;
    expect(yer.totalFreight).toBe(300_000);
    expect(yer.totalRequiredHold).toBe(103_000);
    expect(sar.totalRequiredHold).toBe(1_030);
  });

  it('keeps an optional OpenBidding freight and fee unknown while showing zero hold', () => {
    const plan = buildSequentialPublishPlan(
      [makeLoad('open', { isNegotiable: true, freightPriceAmount: null })],
      0.03,
    );

    expect(plan[0].freightAmount).toBeNull();
    expect(plan[0].serviceFeeAmount).toBeNull();
    expect(plan[0].requiredHoldAmount).toBe(0);
    expect(summarizePlanByCurrency(plan)[0].totalServiceFees).toBeNull();
  });

  it('loads ready drafts from every official page and excludes incomplete rows', async () => {
    const calls: number[] = [];
    const result = await fetchAllReadyDraftItems(async (page, pageSize) => {
      calls.push(page);
      const items = page === 1
        ? [makeLoad('ready-1'), makeLoad('incomplete-1', { isReadyToPublish: false })]
        : [makeLoad('ready-2')];
      return {
        items,
        meta: { page, pageSize, totalCount: 3, hasNextPage: page === 1 },
      };
    });

    expect(calls).toEqual([1, 2]);
    expect(result.map((item) => item.loadId)).toEqual(['ready-1', 'ready-2']);
  });

  it('publishes 4 loads (3 succeed / 1 fails) and retries ONLY the 1 failed load with zero duplicate publishes', async () => {
    const loads = [makeLoad('1'), makeLoad('2'), makeLoad('3'), makeLoad('4')];
    const plan = buildSequentialPublishPlan(loads, 0.02);
    const initial = initializeSequentialStates(plan);

    const callsByLoad = new Map<string, Array<{ key: string; audience: string }>>();
    let failLoad3Once = true;

    const firstRun = await runSequentialMultiPublish({
      plan,
      currentStates: initial,
      audience: 'AllProviders',
      publishOne: async (req) => {
        const list = callsByLoad.get(req.loadId) ?? [];
        list.push({ key: req.idempotencyKey, audience: req.audience });
        callsByLoad.set(req.loadId, list);
        if (req.loadId === '3' && failLoad3Once) {
          failLoad3Once = false;
          throw new ShipperApiError('serverError', 'Temporary outage', 'TEMP_DOWN', 503);
        }
        return { publishingCycleId: `cycle-${req.loadId}` };
      },
      formatError: (err) => (err instanceof Error ? err.message : 'err'),
    });

    expect(firstRun.filter((s) => s.status === 'succeeded')).toHaveLength(3);
    expect(firstRun.find((s) => s.loadId === '3')?.status).toBe('failed');
    expect(firstRun.find((s) => s.loadId === '3')?.keepIdempotencyKey).toBe(true);

    // Retry ONLY failed load #3
    const secondRun = await runSequentialMultiPublish({
      plan,
      currentStates: firstRun,
      audience: 'IndependentDriversOnly',
      publishOne: async (req) => {
        const list = callsByLoad.get(req.loadId) ?? [];
        list.push({ key: req.idempotencyKey, audience: req.audience });
        callsByLoad.set(req.loadId, list);
        return { publishingCycleId: `cycle-${req.loadId}` };
      },
      formatError: (err) => (err instanceof Error ? err.message : 'err'),
    });

    expect(secondRun.every((s) => s.status === 'succeeded')).toBe(true);
    // Loads 1, 2, 4 published ONCE ONLY
    expect(callsByLoad.get('1')).toHaveLength(1);
    expect(callsByLoad.get('2')).toHaveLength(1);
    expect(callsByLoad.get('4')).toHaveLength(1);
    // Load 3 retried with SAME idempotency key after ambiguous 503
    expect(callsByLoad.get('3')).toHaveLength(2);
    expect(callsByLoad.get('3')![0].key).toBe(callsByLoad.get('3')![1].key);
    expect(callsByLoad.get('3')![0].audience).toBe('AllProviders');
    expect(callsByLoad.get('3')![1].audience).toBe('AllProviders');
  });

  it('shows only unpublished loads in the retry amount while preserving the original batch total', () => {
    const plan = buildSequentialPublishPlan(
      [makeLoad('1'), makeLoad('2'), makeLoad('3'), makeLoad('4')],
      0.02,
    );
    const states = initializeSequentialStates(plan).map((state, index) => ({
      ...state,
      status: index < 3 ? 'succeeded' as const : 'failed' as const,
    }));

    const original = summarizePlanByCurrency(plan)[0];
    const remaining = summarizeRemainingPlanByCurrency(plan, states)[0];

    expect(original.count).toBe(4);
    expect(original.totalRequiredHold).toBe(408_000);
    expect(remaining.count).toBe(1);
    expect(remaining.totalFreight).toBe(100_000);
    expect(remaining.totalServiceFees).toBe(2_000);
    expect(remaining.totalRequiredHold).toBe(102_000);
  });

  it('recovers an in-flight operation after refresh as an ambiguous retry with the original key and audience', async () => {
    const plan = buildSequentialPublishPlan([makeLoad('1'), makeLoad('2')], 0.02);
    const initial = initializeSequentialStates(plan);
    writeSequentialPublishStates('acc-refresh', [
      { ...initial[0], status: 'succeeded', audience: 'AllProviders' },
      { ...initial[1], status: 'publishing', audience: 'AllProviders' },
    ], plan);

    const recovered = readSequentialPublishStates('acc-refresh');
    expect(readSequentialPublishPlan('acc-refresh')).toHaveLength(2);
    expect(recovered[1]).toMatchObject({
      status: 'failed',
      keepIdempotencyKey: true,
      audience: 'AllProviders',
      idempotencyKey: initial[1].idempotencyKey,
    });
    expect(summarizeRemainingPlanByCurrency(plan, recovered)[0].count).toBe(1);

    const calls: string[] = [];
    const retried = await runSequentialMultiPublish({
      plan,
      currentStates: recovered,
      audience: 'TransportPartnersOnly',
      publishOne: async (request) => {
        calls.push(`${request.loadId}:${request.audience}:${request.idempotencyKey}`);
        return { publishingCycleId: `cycle-${request.loadId}` };
      },
      formatError: () => 'error',
    });

    expect(calls).toEqual([`2:AllProviders:${initial[1].idempotencyKey}`]);
    expect(retried.every((state) => state.status === 'succeeded')).toBe(true);
    window.sessionStorage.removeItem('hamoola:shipper:sequential-publish:v1:acc-refresh');
  });

  it('keeps a committed publish successful when local draft cleanup fails', async () => {
    const result = { publishingCycleId: 'cycle-committed' };
    const cleanup = vi.fn().mockRejectedValue(new Error('IndexedDB is unavailable'));
    await expect(publishThenCleanupLocalDraft(async () => result, cleanup)).resolves.toBe(result);
    expect(cleanup).toHaveBeenCalledOnce();
  });

  it('rotates idempotencyKey after definitive 422 rejection on retry', async () => {
    const plan = buildSequentialPublishPlan([makeLoad('x')], 0.02);
    const initial = initializeSequentialStates(plan);
    const keys: string[] = [];

    const first = await runSequentialMultiPublish({
      plan,
      currentStates: initial,
      audience: 'AllProviders',
      publishOne: async (req) => {
        keys.push(req.idempotencyKey);
        throw new ShipperApiError('validation', 'Insufficient balance', 'INSUFFICIENT_BALANCE', 422);
      },
      formatError: () => 'رصيد غير كافٍ',
    });

    expect(first[0].keepIdempotencyKey).toBe(false);

    const second = await runSequentialMultiPublish({
      plan,
      currentStates: first,
      audience: 'AllProviders',
      publishOne: async (req) => {
        keys.push(req.idempotencyKey);
        return { publishingCycleId: 'cycle-x' };
      },
      formatError: () => 'err',
    });

    expect(second[0].status).toBe('succeeded');
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
  });

  it('never renders 0% when governance commission rate is unavailable and exposes Retry button', async () => {
    await i18n.changeLanguage('ar');
    const onRetry = vi.fn();
    const payload = {
      ...createEmptyDraftPayload('YER', null),
      freightPriceAmount: 350_000,
    };

    render(
      <I18nextProvider i18n={i18n}>
        <SchedulePricingStep
          payload={payload}
          lang="ar"
          isEditing={true}
          currencies={[
            {
              currencyCode: 'YER',
              nameAr: 'ريال يمني',
              nameEn: 'Yemeni Rial',
              symbolAr: 'ر.ي',
              symbolEn: 'YER',
              decimalPlaces: 0,
              isAllowedForFreight: true,
              isAllowedForCargoValue: true,
              isActive: true,
              minFreightAmount: 1000,
              sortOrder: 1,
            },
          ]}
          pricingMode="FixedPriceInstantBook"
          audience="AllProviders"
          audienceStatus="unavailable"
          allowedPricingModes={[]}
          allowedAudiences={[]}
          readiness={{
            stopsOk: true,
            cargoOk: true,
            photosOk: true,
            windowsOk: true,
            fixedPricingOk: true,
            isReady: true,
          }}
          ownerCommissionRate={null}
          commissionStatus="unavailable"
          onRetryCommission={onRetry}
          onChangePricingMode={() => undefined}
          onChangeAudience={() => undefined}
          onUpdatePayload={() => undefined}
        />
      </I18nextProvider>,
    );

    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.getByText(/تعذر جلب معاينة رسوم الخدمة حالياً/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /إعادة جلب الرسوم/ }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders transparent freight, service fee, and total hold for FixedPriceInstantBook', async () => {
    await i18n.changeLanguage('ar');
    const payload = {
      ...createEmptyDraftPayload('YER', null),
      freightPriceAmount: 200_000,
    };

    render(
      <I18nextProvider i18n={i18n}>
        <SchedulePricingStep
          payload={payload}
          lang="ar"
          isEditing={true}
          currencies={[
            {
              currencyCode: 'YER',
              nameAr: 'ريال يمني',
              nameEn: 'Yemeni Rial',
              symbolAr: 'ر.ي',
              symbolEn: 'YER',
              decimalPlaces: 0,
              isAllowedForFreight: true,
              isAllowedForCargoValue: true,
              isActive: true,
              minFreightAmount: 1000,
              sortOrder: 1,
            },
          ]}
          pricingMode="FixedPriceInstantBook"
          audience="AllProviders"
          audienceStatus="ready"
          allowedPricingModes={[]}
          allowedAudiences={[]}
          readiness={{
            stopsOk: true,
            cargoOk: true,
            photosOk: true,
            windowsOk: true,
            fixedPricingOk: true,
            isReady: true,
          }}
          ownerCommissionRate={0.03}
          commissionStatus="ready"
          onChangePricingMode={() => undefined}
          onChangeAudience={() => undefined}
          onUpdatePayload={() => undefined}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('3%')).toBeTruthy();
    expect(screen.getByText(/^6,000\s/)).toBeTruthy();
    expect(screen.getByText(/^206,000\s/)).toBeTruthy();
  });
});
