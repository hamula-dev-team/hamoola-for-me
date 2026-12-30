import { describe, expect, it } from 'vitest';
import arLoads from '../../../shared/i18n/locales/ar/loads.json';
import enLoads from '../../../shared/i18n/locales/en/loads.json';
import { validateDraftForPublish } from '../schemas/loadValidation.ts';
import { createDefaultLoadItem, createDefaultStop, createEmptyDraftPayload } from '../utils/draftMappers.ts';
import {
  computeTotalItemsVolumeCbm,
  computeUnitVolumeCbm,
  getItemVolumeSummary,
  hasInvalidItemDimensions,
} from '../utils/itemVolumeMath.ts';

describe('itemVolumeMath and cargo item UX', () => {
  it('computes unit CBM accurately to 4 decimal places', () => {
    expect(computeUnitVolumeCbm(100, 50, 40)).toBe(0.2);
    expect(computeUnitVolumeCbm(60, 40, 35)).toBe(0.084);
    expect(computeUnitVolumeCbm(100, null, 40)).toBeNull();
    expect(computeUnitVolumeCbm(100, 0, 40)).toBeNull();
  });

  it('computes item total volume and multi-item sum', () => {
    const itemA = {
      quantity: 20,
      lengthCm: 60,
      widthCm: 40,
      heightCm: 50,
      unitVolumeCbm: null,
    };
    const itemB = {
      quantity: 5,
      lengthCm: 100,
      widthCm: 100,
      heightCm: 100,
      unitVolumeCbm: null,
    };
    const summaryA = getItemVolumeSummary(itemA);
    expect(summaryA.unitVolumeCbm).toBe(0.12);
    expect(summaryA.totalVolumeCbm).toBe(2.4);
    expect(summaryA.hasInvalidDimensions).toBe(false);

    expect(computeTotalItemsVolumeCbm([itemA, itemB])).toBe(7.4);
    expect(
      computeTotalItemsVolumeCbm([
        { quantity: 3, lengthCm: null, widthCm: null, heightCm: null, unitVolumeCbm: null },
      ]),
    ).toBeNull();
  });

  it('detects partial or non-positive dimensions', () => {
    expect(hasInvalidItemDimensions({ lengthCm: null, widthCm: null, heightCm: null })).toBe(false);
    expect(hasInvalidItemDimensions({ lengthCm: 50, widthCm: null, heightCm: null })).toBe(true);
    expect(hasInvalidItemDimensions({ lengthCm: 50, widthCm: 40, heightCm: null })).toBe(true);
    expect(hasInvalidItemDimensions({ lengthCm: 50, widthCm: 40, heightCm: 0 })).toBe(true);
    expect(hasInvalidItemDimensions({ lengthCm: 50, widthCm: 40, heightCm: 30 })).toBe(false);
  });

  it('blocks publish validation when an item has incomplete dimensions', () => {
    const payload = createEmptyDraftPayload();
    payload.primaryCargoCategoryId = 'cat-1';
    payload.estimatedTotalWeightKg = 1000;
    payload.pickupWindowStartUtc = '2026-12-31T08:00:00Z';
    payload.pickupWindowEndUtc = '2026-12-31T12:00:00Z';
    payload.locations = [
      { ...createDefaultStop('Pickup', 1), regionId: 'r-1', cityId: 'c-1' },
      { ...createDefaultStop('Dropoff', 2), regionId: 'r-2', cityId: 'c-2' },
    ];
    payload.items = [
      {
        ...createDefaultLoadItem(1, 'pkg-1'),
        itemDescription: 'كرتون حليب',
        quantity: 10,
        lengthCm: 50,
        widthCm: 40,
        heightCm: null,
      },
    ];

    const result = validateDraftForPublish(payload);
    expect(result).toEqual({
      field: 'item-0-dimensions',
      messageKey: 'loads:editor.validation.itemDimensionsIncomplete',
      stepIndex: 1,
    });
  });

  it('unifies AR and EN cargo item terminology and volume keys', () => {
    expect(arLoads.editor.cargo.itemTypeLabel).toBe('نوع الصنف (اختياري)');
    expect(arLoads.editor.cargo.itemTypeOtherOption).toBe('صنف آخر / غير مدرج');
    expect(arLoads.editor.cargo.dimensionsToggle).toBe('أبعاد الوحدة (اختياري)');
    expect(arLoads.editor.cargo.applyComputedVolumeBtn.length).toBeGreaterThan(0);

    expect(enLoads.editor.cargo.itemTypeLabel).toBe('Item Type (Optional)');
    expect(enLoads.editor.cargo.itemTypeOtherOption).toBe('Other / Unlisted Item');
    expect(enLoads.editor.cargo.dimensionsToggle).toBe('Unit Dimensions (Optional)');
    expect(enLoads.editor.cargo.applyComputedVolumeBtn.length).toBeGreaterThan(0);
  });
});
