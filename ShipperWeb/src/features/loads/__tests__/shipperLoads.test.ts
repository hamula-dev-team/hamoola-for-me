import { describe, expect, it, vi } from 'vitest';
import type { TFunction } from 'i18next';
import arLoads from '../../../shared/i18n/locales/ar/loads.json';
import enLoads from '../../../shared/i18n/locales/en/loads.json';
import { ShipperIndexedDbClient } from '../../../shared/storage/shipperIndexedDb.ts';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import {
  evaluatePublishReadiness,
  validateDraftForPublish,
  validateDraftForSave,
} from '../schemas/loadValidation.ts';
import {
  formatCompactDateTime,
  formatDraftRouteSummary,
  formatHubKindLabel,
} from '../utils/draftFormatting.ts';
import {
  buildSuggestionScopeKey,
  clearDependentDistrictSuggestion,
  createDefaultLoadItem,
  createEmptyDraftPayload,
  payloadFromLoadDetail,
  payloadToUpsertRequest,
} from '../utils/draftMappers.ts';
import type { LoadDetailDto } from '../types/loads.types.ts';

describe('ShipperWeb Core Drafts & IndexedDB Contracts', () => {
  it('isolates local drafts per owner, reuses workspace for officialLoadId, and prunes >14 day drafts', async () => {
    const db = new ShipperIndexedDbClient();
    const ownerA = '22222222-2222-2222-2222-222222222221';
    const ownerB = '22222222-2222-2222-2222-222222222222';
    const loadId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

    const payload = createEmptyDraftPayload('YER', null);

    const first = await db.upsertLocalDraft({
      ownerAccountId: ownerA,
      officialLoadId: loadId,
      publicLoadNumber: 'HML-26-000101',
      baseDraftVersion: 1,
      baseRowVersion: '10',
      pendingIdempotencyKey: 'key-1',
      syncState: 'DirtyChanges',
      lastErrorMessage: null,
      payload,
    });

    const second = await db.upsertLocalDraft({
      ownerAccountId: ownerA,
      officialLoadId: loadId,
      publicLoadNumber: 'HML-26-000101',
      baseDraftVersion: 1,
      baseRowVersion: '10',
      pendingIdempotencyKey: null,
      syncState: 'SaveFailed',
      lastErrorMessage: 'Offline',
      payload,
    });

    // Must reuse same localDraftId for same (ownerAccountId, officialLoadId)
    expect(second.localDraftId).toBe(first.localDraftId);
    expect(second.localRevision).toBe(2);

    // Owner B cannot see Owner A drafts
    expect(await db.listLocalDrafts(ownerB)).toHaveLength(0);
    expect(await db.listLocalDrafts(ownerA)).toHaveLength(1);

    // 14-day retention pruning
    const nowMs = Date.now();
    await db.upsertLocalDraft({
      ownerAccountId: ownerB,
      officialLoadId: null,
      publicLoadNumber: null,
      baseDraftVersion: null,
      baseRowVersion: null,
      pendingIdempotencyKey: null,
      syncState: 'LocalOnly',
      lastErrorMessage: null,
      payload,
      lastLocalEditAtUtc: new Date(nowMs - 15 * 24 * 60 * 60 * 1000).toISOString(),
    });
    expect(await db.listLocalDrafts(ownerB)).toHaveLength(1);
    const pruned = await db.pruneExpiredLocalDrafts(nowMs);
    expect(pruned).toBe(1);
    expect(await db.listLocalDrafts(ownerB)).toHaveLength(0);
    expect(await db.listLocalDrafts(ownerA)).toHaveLength(1);
  });

  it('validates ExactPin+Region stops without requiring cityId and enforces publish readiness sequentially', () => {
    const payload = createEmptyDraftPayload('YER', null);
    payload.locations[0] = {
      ...payload.locations[0],
      regionId: 'c47513e0-b3c5-5e52-8a34-9625351c79cc',
      cityId: null,
      customCityName: 'قرية تجريبية',
      latitude: 16.07834,
      longitude: 45.030692,
      coordinatePrecision: 'ExactPin',
      facilityName: 'مستودع العليمي',
      locationLandmarkNotes: 'خلف فندق روما',
    };
    payload.locations[1] = {
      ...payload.locations[1],
      regionId: '20000000-0000-0000-0000-000000000002',
      cityId: '30000000-0000-0000-0000-000000000002',
      latitude: 12.785497,
      longitude: 45.018654,
      coordinatePrecision: 'CityCenterApprox',
    };

    // Stops valid even with cityId = null on Pickup because ExactPin + RegionId exist
    expect(evaluatePublishReadiness(payload).stopsOk).toBe(true);
    expect(validateDraftForPublish(payload)?.field).toBe('primaryCargoCategoryId');

    payload.primaryCargoCategoryId = '50000000-0000-0000-0000-000000000001';
    expect(validateDraftForPublish(payload)?.field).toBe('items');

    const item = createDefaultLoadItem(1, '52000000-0000-0000-0000-000000000001');
    item.itemDescription = 'كراتين مواد غذائية';
    item.quantity = 20;
    item.lengthCm = 100;
    payload.items = [item];
    expect(validateDraftForSave(payload)?.field).toBe('item-0-dimensions');

    item.widthCm = 50;
    item.heightCm = 40;
    item.unitVolumeCbm = 0.2;
    payload.estimatedTotalWeightKg = 5000;
    expect(validateDraftForPublish(payload)?.field).toBe('pickupWindowStartUtc');

    const start = new Date('2026-12-20T08:00:00Z').toISOString();
    const endEarlier = new Date('2026-12-20T06:00:00Z').toISOString();
    const endValid = new Date('2026-12-20T12:00:00Z').toISOString();
    payload.pickupWindowStartUtc = start;
    payload.pickupWindowEndUtc = endEarlier;
    expect(validateDraftForSave(payload)?.field).toBe('pickupWindowEndUtc');

    payload.pickupWindowEndUtc = endValid;
    payload.isNegotiable = false;
    expect(validateDraftForPublish(payload)?.field).toBe('freightPriceAmount');

    payload.truckTypeId = '60000000-0000-0000-0000-000000000001';
    payload.bodyTypeId = '61000000-0000-0000-0000-000000000001';
    payload.freightPriceAmount = 150000;
    expect(validateDraftForPublish(payload)).toBeNull();
    expect(evaluatePublishReadiness(payload).isReady).toBe(true);
    expect(
      validateDraftForPublish(payload, {
        cargoPhotoRequired: true,
        cargoPhotosCount: 0,
      })?.field,
    ).toBe('cargoPhotos');
    expect(
      evaluatePublishReadiness(payload, {
        cargoPhotoRequired: true,
        cargoPhotosCount: 1,
      }).isReady,
    ).toBe(true);

    // ItemizedWeightRequired requires unitWeightKg and computes header KG automatically
    payload.weightInputMode = 'ItemizedWeightRequired';
    expect(validateDraftForPublish(payload)?.field).toBe('item-0-unitWeightKg');
    item.unitWeightKg = 15;
    expect(validateDraftForPublish(payload)).toBeNull();

    const req = payloadToUpsertRequest(payload, 'idemp-1', null);
    expect(req.locations).toHaveLength(2);
    expect(req.locations?.[0]?.cityId).toBeNull();
    expect(req.items).toHaveLength(1);
    expect(req.estimatedTotalWeightKg).toBe(300);
    expect(req.enteredWeightValue).toBeNull();

    // Incomplete draft stop with custom city name and NO pin MUST survive draft save, yet stay blocked on publish.
    const draftPayload = createEmptyDraftPayload('YER', 'unit-ton');
    draftPayload.locations[0].regionId = 'reg-sanaa';
    draftPayload.locations[0].customCityName = 'قرية غير مدرجة';
    draftPayload.locations[0].latitude = null;
    draftPayload.locations[0].longitude = null;
    const draftReq = payloadToUpsertRequest(draftPayload, 'idemp-draft', null);
    expect(draftReq.locations).not.toBeNull();
    expect(draftReq.locations?.[0]?.customCityName).toBe('قرية غير مدرجة');
    expect(validateDraftForPublish(draftPayload)?.field).toBe('stop-0-cityOrPin');
  });

  it('formats hub kinds, missing-destination routes, and tabular timestamps cleanly', () => {
    const fakeT = ((key: string) => {
      const dict: Record<string, string> = {
        'loads:editor.locations.hubKindPort': 'ميناء',
        'loads:editor.locations.hubKindBorder': 'منفذ بري',
        'loads:editor.locations.hubKindIndustrial': 'منطقة صناعية',
        'loads:editor.locations.hubKindDefault': 'مرفق لوجستي',
        'loads:localSection.missingDestination': 'لم تُحدد الوجهة',
        'loads:table.notSpecified': 'غير محدد',
      };
      return dict[key] ?? key;
    }) as unknown as TFunction;

    expect(formatHubKindLabel('BorderCrossing', fakeT)).toBe('منفذ بري');
    expect(formatHubKindLabel('Port', fakeT)).toBe('ميناء');
    expect(formatDraftRouteSummary('أمانة العاصمة', '—', fakeT)).toBe(
      'أمانة العاصمة · لم تُحدد الوجهة',
    );
    expect(formatDraftRouteSummary('أمانة العاصمة', 'ميناء عدن', fakeT)).toBe(
      'أمانة العاصمة ← ميناء عدن',
    );
    expect(formatCompactDateTime('2026-12-19T01:11:00Z', 'ar')).toMatch(
      /^\d{4}\/\d{2}\/\d{2} · \d{2}:\d{2} [صم]$/,
    );
  });

  it('dispatches marketplace-overview, close-bidding, and republish with AbortSignal and maintains AR/EN key parity', async () => {
    const collectKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
      Object.entries(obj).flatMap(([k, v]) => {
        const key = prefix ? `${prefix}.${k}` : k;
        return typeof v === 'object' && v !== null && !Array.isArray(v)
          ? collectKeys(v as Record<string, unknown>, key)
          : [key];
      });

    expect(collectKeys(arLoads.marketplace).sort()).toEqual(
      collectKeys(enLoads.marketplace).sort(),
    );

    const calls: Array<{ url: string; method?: string; signal?: AbortSignal | null }> = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), method: init?.method, signal: init?.signal });
      return new Response(JSON.stringify({ success: true, data: {} }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });

    vi.stubGlobal('fetch', mockFetch);
    vi.stubEnv('VITE_API_BASE_URL', '');
    const prevDocument = globalThis.document;
    vi.stubGlobal('document', { documentElement: { lang: 'ar' } });
    try {
      const controller = new AbortController();
      const actor = { actorUserId: 'u1', ownerAccountId: 'a1' };
      const loadId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

      await shipperLoadsApi.getMarketplaceOverview(loadId, actor, controller.signal);
      await shipperLoadsApi.closeBidding(loadId, { cycleVersion: 2 }, actor, controller.signal);
      await shipperLoadsApi.republish(
        loadId,
        {
          pricingMode: 'OpenBidding',
          audience: 'AllProviders',
          distributionScope: 'OpenMarketplaceOnly',
          biddingDeadlineUtc: null,
          idempotencyKey: null,
          rowVersion: null,
        },
        actor,
        controller.signal,
      );

      expect(calls).toHaveLength(3);
      expect(calls[0]).toMatchObject({
        url: `/api/v1/transport-requests/loads/${loadId}/marketplace-overview`,
        method: 'GET',
        signal: controller.signal,
      });
      expect(calls[1]).toMatchObject({
        url: `/api/v1/transport-requests/loads/${loadId}/close-bidding`,
        method: 'POST',
        signal: controller.signal,
      });
      expect(calls[2]).toMatchObject({
        url: `/api/v1/transport-requests/loads/${loadId}/republish`,
        method: 'POST',
        signal: controller.signal,
      });
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
      if (prevDocument) {
        vi.stubGlobal('document', prevDocument);
      }
    }
  });

  it('round-trips draft locations across save and restore without losing single stops or suggestion metadata', () => {
    const makeDetail = (locations: LoadDetailDto['locations']): LoadDetailDto => ({
      loadId: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
      publicLoadNumber: 'HML-27-000010',
      status: 'Draft',
      draftVersion: 2,
      rowVersion: '20',
      loadSource: 'ShipperLoad',
      bookingModel: 'Spot',
      shipperReferenceNumber: 'REF-1',
      primaryCargoCategoryId: null,
      customCargoCategoryName: null,
      weightInputMode: 'EstimatedTotalWeightAllowed',
      enteredWeightValue: null,
      preferredWeightUnitId: null,
      estimatedTotalWeightKg: null,
      estimatedTotalVolumeCbm: null,
      pickupWindowStartUtc: null,
      pickupWindowEndUtc: null,
      deliveryDeadlineUtc: null,
      truckTypeSelectionMode: 'Standard',
      selectedPresetId: null,
      truckTypeId: null,
      customTruckSpecification: null,
      bodyTypeId: null,
      trailerTypeId: null,
      requiredTempMinC: null,
      requiredTempMaxC: null,
      tempControlMode: null,
      requiresSpecialPermit: false,
      handlingInstructions: null,
      declaredCargoValue: null,
      declaredCargoCurrencyCode: null,
      isNegotiable: true,
      freightPriceAmount: null,
      loadCurrency: 'YER',
      locations,
      items: [],
      handlingRequirements: [],
      attachments: [],
      createdAtUtc: '2027-01-01T00:00:00Z',
      updatedAtUtc: '2027-01-01T00:00:00Z',
    } as unknown as LoadDetailDto);

    const toDetailLocations = (
      reqLocations: ReturnType<typeof payloadToUpsertRequest>['locations'],
    ): LoadDetailDto['locations'] =>
      (reqLocations ?? []).map((s, idx) => ({
        loadLocationId: `loc-${idx + 1}`,
        ...s,
        countryId: 'ye-id',
        regionNameAr: null,
        regionNameEn: null,
        cityNameAr: null,
        cityNameEn: null,
        hubNameAr: null,
        hubNameEn: null,
        districtNameAr: null,
        districtNameEn: null,
      })) as unknown as LoadDetailDto['locations'];

    // 1. Pickup only -> survives save+restore with empty Dropoff placeholder only, no duplicates
    const pickupOnly = createEmptyDraftPayload('YER', null);
    pickupOnly.locations = [
      {
        ...pickupOnly.locations[0],
        regionId: 'reg-sanaa',
        cityId: 'city-sanaa',
        latitude: 15.3694,
        longitude: 44.191,
        coordinatePrecision: 'CityCenterApprox',
        facilityName: 'مستودع التحميل',
      },
    ];
    const pickupSaved = payloadToUpsertRequest(pickupOnly, 'k1', null);
    expect(pickupSaved.locations).toHaveLength(1);
    const pickupRestored = payloadFromLoadDetail(makeDetail(toDetailLocations(pickupSaved.locations)));
    expect(pickupRestored.locations).toHaveLength(2);
    expect(pickupRestored.locations[0]).toMatchObject({
      locationType: 'Pickup',
      sequenceOrder: 1,
      regionId: 'reg-sanaa',
      cityId: 'city-sanaa',
      facilityName: 'مستودع التحميل',
    });
    expect(pickupRestored.locations[1]).toMatchObject({
      locationType: 'Dropoff',
      sequenceOrder: 2,
      regionId: '',
      cityId: null,
    });
    // Re-saving still sends only the 1 populated stop
    expect(payloadToUpsertRequest(pickupRestored, 'k1b', null).locations).toHaveLength(1);

    // 2. Dropoff only (even with sequenceOrder=1) -> adds Pickup placeholder at 1, preserves Dropoff at 2
    const dropoffOnly = createEmptyDraftPayload('YER', null);
    dropoffOnly.locations = [
      {
        ...dropoffOnly.locations[1],
        sequenceOrder: 1,
        regionId: 'reg-aden',
        cityId: 'city-aden',
        facilityName: 'ساحة التفريغ',
      },
    ];
    const dropoffSaved = payloadToUpsertRequest(dropoffOnly, 'k2', null);
    expect(dropoffSaved.locations).toHaveLength(1);
    const dropoffRestored = payloadFromLoadDetail(makeDetail(toDetailLocations(dropoffSaved.locations)));
    expect(dropoffRestored.locations).toHaveLength(2);
    expect(dropoffRestored.locations[0]).toMatchObject({
      locationType: 'Pickup',
      sequenceOrder: 1,
      regionId: '',
      cityId: null,
    });
    expect(dropoffRestored.locations[1]).toMatchObject({
      locationType: 'Dropoff',
      sequenceOrder: 2,
      regionId: 'reg-aden',
      cityId: 'city-aden',
      facilityName: 'ساحة التفريغ',
    });

    // 3. Custom city without coordinates -> survives save+restore, still blocked from publish
    const customCityOnly = createEmptyDraftPayload('YER', null);
    customCityOnly.locations[0] = {
      ...customCityOnly.locations[0],
      regionId: 'reg-marib',
      customCityName: 'مدينة مقترحة بلا إحداثيات',
      citySuggestionLandmark: 'قرب المفرق',
      citySuggestionRequestId: '11111111-1111-4111-8111-111111111111',
      citySuggestionSent: true,
    };
    const ccSaved = payloadToUpsertRequest(customCityOnly, 'k3', null);
    const ccRestored = payloadFromLoadDetail(makeDetail(toDetailLocations(ccSaved.locations)));
    expect(ccRestored.locations[0]).toMatchObject({
      regionId: 'reg-marib',
      customCityName: 'مدينة مقترحة بلا إحداثيات',
      citySuggestionLandmark: 'قرب المفرق',
      citySuggestionRequestId: '11111111-1111-4111-8111-111111111111',
      citySuggestionSent: true,
      latitude: null,
      longitude: null,
    });
    expect(validateDraftForPublish(ccRestored)?.field).toBe('stop-0-cityOrPin');

    // 4. Independent custom city + custom district tuples -> zero cross-overwrite on save+restore
    const independent = createEmptyDraftPayload('YER', null);
    independent.locations[0] = {
      ...independent.locations[0],
      regionId: 'reg-sanaa',
      customCityName: 'مدينة أ',
      citySuggestionLandmark: 'معلم المدينة',
      citySuggestionLatitude: 15.1,
      citySuggestionLongitude: 44.1,
      citySuggestionRequestId: '22222222-2222-4222-8222-222222222222',
      citySuggestionSent: true,
      customDistrictName: 'حي النور',
      districtSuggestionLandmark: 'معلم الحي',
      districtSuggestionLatitude: 15.2,
      districtSuggestionLongitude: 44.2,
      districtSuggestionRequestId: '33333333-3333-4333-8333-333333333333',
      districtSuggestionSent: false,
    };
    const indSaved = payloadToUpsertRequest(independent, 'k4', null);
    const indRestored = payloadFromLoadDetail(makeDetail(toDetailLocations(indSaved.locations)));
    expect(indRestored.locations[0]).toMatchObject({
      customCityName: 'مدينة أ',
      citySuggestionLandmark: 'معلم المدينة',
      citySuggestionLatitude: 15.1,
      citySuggestionLongitude: 44.1,
      citySuggestionRequestId: '22222222-2222-4222-8222-222222222222',
      citySuggestionSent: true,
      customDistrictName: 'حي النور',
      districtSuggestionLandmark: 'معلم الحي',
      districtSuggestionLatitude: 15.2,
      districtSuggestionLongitude: 44.2,
      districtSuggestionRequestId: '33333333-3333-4333-8333-333333333333',
      districtSuggestionSent: false,
    });

    // 5. Two complete stops saved out of order -> restored sorted by sequenceOrder
    const twoStops = createEmptyDraftPayload('YER', null);
    twoStops.locations = [
      { ...twoStops.locations[1], sequenceOrder: 2, regionId: 'reg-aden', cityId: 'city-aden' },
      { ...twoStops.locations[0], sequenceOrder: 1, regionId: 'reg-sanaa', cityId: 'city-sanaa' },
    ];
    const twoSaved = payloadToUpsertRequest(twoStops, 'k5', null);
    const twoRestored = payloadFromLoadDetail(makeDetail(toDetailLocations(twoSaved.locations)));
    expect(twoRestored.locations).toHaveLength(2);
    expect(twoRestored.locations[0].cityId).toBe('city-sanaa');
    expect(twoRestored.locations[1].cityId).toBe('city-aden');

    // 6. Empty draft -> returns two clean defaults
    const emptyRestored = payloadFromLoadDetail(makeDetail([]));
    expect(emptyRestored.locations).toHaveLength(2);
    expect(emptyRestored.locations[0].locationType).toBe('Pickup');
    expect(emptyRestored.locations[1].locationType).toBe('Dropoff');
    expect(emptyRestored.locations[0].regionId).toBe('');
    expect(emptyRestored.locations[1].regionId).toBe('');
  });

  it('scopes district suggestion identity keys by country, region, and parent city to prevent stale reuse', () => {
    const cityAScope = buildSuggestionScopeKey({
      stopIndex: 0,
      countryId: 'ye',
      regionId: 'reg-sanaa',
      target: 'District',
      name: 'حي النور',
      parentCityId: 'city-a',
    });
    const cityBScope = buildSuggestionScopeKey({
      stopIndex: 0,
      countryId: 'ye',
      regionId: 'reg-sanaa',
      target: 'District',
      name: 'حي النور',
      parentCityId: 'city-b',
    });
    const retryCityAScope = buildSuggestionScopeKey({
      stopIndex: 0,
      countryId: 'ye',
      regionId: 'reg-sanaa',
      target: 'District',
      name: '  حي النور  ',
      parentCityId: 'city-a',
    });
    const pendingCityXScope = buildSuggestionScopeKey({
      stopIndex: 0,
      countryId: 'ye',
      regionId: 'reg-sanaa',
      target: 'District',
      name: 'حي النور',
      pendingParentCityName: 'مدينة أ',
    });
    const pendingCityYScope = buildSuggestionScopeKey({
      stopIndex: 0,
      countryId: 'ye',
      regionId: 'reg-sanaa',
      target: 'District',
      name: 'حي النور',
      pendingParentCityName: 'مدينة ب',
    });

    expect(cityAScope).toBe(retryCityAScope);
    expect(cityAScope).not.toBe(cityBScope);
    expect(pendingCityXScope).not.toBe(pendingCityYScope);
    expect(cityAScope).not.toBe(pendingCityXScope);
  });

  it('clears stale district suggestion fields and legacy coords on parent city change without clobbering unrelated stop data', () => {
    const base = createEmptyDraftPayload('YER', null).locations[0];
    const withDistrict = {
      ...base,
      regionId: 'reg-sanaa',
      cityId: 'city-sanaa',
      districtId: 'dist-old',
      facilityName: 'مستودع التاجر',
      latitude: 15.3694,
      longitude: 44.191,
      customDistrictName: 'حي النور القديم',
      districtSuggestionLandmark: 'قرب الجولة القديمة',
      districtSuggestionLatitude: 15.371,
      districtSuggestionLongitude: 44.195,
      districtSuggestionRequestId: '44444444-4444-4444-8444-444444444444',
      districtSuggestionSent: true,
      publicSuggestionLandmark: 'معلم قديم',
      publicSuggestionLatitude: 15.371,
      publicSuggestionLongitude: 44.195,
      suggestPublicLocation: true,
    };

    const clearedNoPendingCity = clearDependentDistrictSuggestion(withDistrict, false);
    expect(clearedNoPendingCity).toMatchObject({
      regionId: 'reg-sanaa',
      cityId: 'city-sanaa',
      facilityName: 'مستودع التاجر',
      latitude: 15.3694,
      longitude: 44.191,
      districtId: null,
      customDistrictName: null,
      districtSuggestionLandmark: null,
      districtSuggestionLatitude: null,
      districtSuggestionLongitude: null,
      districtSuggestionRequestId: null,
      districtSuggestionSent: false,
      publicSuggestionLandmark: null,
      publicSuggestionLatitude: null,
      publicSuggestionLongitude: null,
      suggestPublicLocation: false,
    });

    const clearedWithPendingCity = clearDependentDistrictSuggestion(
      {
        ...withDistrict,
        cityId: null,
        customCityName: 'مدينة مقترحة جديدة',
        citySuggestionLandmark: 'معلم المدينة',
        citySuggestionLatitude: 15.5,
        citySuggestionLongitude: 44.5,
        citySuggestionSent: false,
      },
      true,
    );
    expect(clearedWithPendingCity).toMatchObject({
      customCityName: 'مدينة مقترحة جديدة',
      citySuggestionLandmark: 'معلم المدينة',
      citySuggestionLatitude: 15.5,
      citySuggestionLongitude: 44.5,
      districtId: null,
      customDistrictName: null,
      districtSuggestionLandmark: null,
      districtSuggestionLatitude: null,
      districtSuggestionLongitude: null,
      districtSuggestionRequestId: null,
      districtSuggestionSent: false,
      suggestPublicLocation: true,
    });
  });
});
