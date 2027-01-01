import { describe, expect, it } from 'vitest';
import arCatalogs from '../../../shared/i18n/locales/ar/catalogs.json';
import enCatalogs from '../../../shared/i18n/locales/en/catalogs.json';
import type {
  CargoCategoryDto,
  CargoItemSuggestionDto,
} from '../types/cargoCatalogs.types.ts';
import { filterAndSortSuggestions } from '../utils/cargoSuggestionsFilter.ts';

const CATEGORIES: CargoCategoryDto[] = [
  {
    cargoCategoryId: 'cat-food',
    code: 'FOOD',
    nameAr: 'مواد غذائية',
    nameEn: 'Foodstuffs',
    iconKey: 'utensils',
    requiresCustomDescription: false,
    isPhotoRequired: false,
    isRestrictedOrHazardous: false,
    visibleToIndividualShipper: true,
    visibleToCommercialShipper: true,
    visibleToTransportPartner: true,
    sortOrder: 1,
    isActive: true,
    rowVersion: '1',
  },
  {
    cargoCategoryId: 'cat-build',
    code: 'CONSTRUCTION',
    nameAr: 'مواد بناء',
    nameEn: 'Construction',
    iconKey: 'building',
    requiresCustomDescription: false,
    isPhotoRequired: false,
    isRestrictedOrHazardous: false,
    visibleToIndividualShipper: true,
    visibleToCommercialShipper: true,
    visibleToTransportPartner: true,
    sortOrder: 2,
    isActive: true,
    rowVersion: '1',
  },
];

function makeSuggestion(
  overrides: Partial<CargoItemSuggestionDto>,
): CargoItemSuggestionDto {
  return {
    suggestionId: 's-1',
    cargoCategoryId: 'cat-food',
    proposedName: 'العسل والمنتجات الطبيعية',
    shortDescription: 'عبوات عسل يمني',
    submittedAccountType: 'SHIPPER_BUSINESS',
    occurrenceCount: 1,
    status: 'Pending',
    matchedItemTypeId: null,
    adminResolutionNote: null,
    firstSeenAtUtc: '2026-12-30T20:00:00Z',
    lastSeenAtUtc: '2026-12-30T20:00:00Z',
    rowVersion: '1',
    ...overrides,
  };
}

describe('cargoSuggestionsFilter and catalog terminology', () => {
  const list: CargoItemSuggestionDto[] = [
    makeSuggestion({
      suggestionId: 's-approved',
      proposedName: 'مادة معتمدة',
      status: 'Approved',
      occurrenceCount: 10,
    }),
    makeSuggestion({
      suggestionId: 's-pending-low',
      proposedName: 'القهوة المحمصة',
      shortDescription: 'بن يمني',
      status: 'Pending',
      occurrenceCount: 1,
    }),
    makeSuggestion({
      suggestionId: 's-pending-high',
      proposedName: 'العسل والمنتجات الطبيعية',
      status: 'Pending',
      occurrenceCount: 3,
    }),
    makeSuggestion({
      suggestionId: 's-safety',
      cargoCategoryId: 'cat-build',
      proposedName: 'مادة عازلة كيميائية',
      status: 'ReferredToSafety',
      occurrenceCount: 2,
    }),
    makeSuggestion({
      suggestionId: 's-rejected',
      proposedName: 'عنصر مرفوض',
      status: 'Rejected',
      occurrenceCount: 1,
    }),
    makeSuggestion({
      suggestionId: 's-withdrawn',
      proposedName: 'عنصر مسحوب',
      status: 'Withdrawn',
      occurrenceCount: 1,
    }),
    makeSuggestion({
      suggestionId: 's-clarified',
      proposedName: 'كابلات كهربائية',
      status: 'Pending',
      lastClarificationReply: 'معبأة بكراتين وليست بكرات صناعية',
      occurrenceCount: 1,
    }),
  ];

  it('orders actionable statuses before closed ones and prioritizes repeats', () => {
    const result = filterAndSortSuggestions(list, CATEGORIES, 'all', '');
    expect(result.map((s) => s.suggestionId)).toEqual([
      's-pending-high',
      's-pending-low',
      's-clarified',
      's-safety',
      's-approved',
      's-rejected',
      's-withdrawn',
    ]);
  });

  it('hides Rejected and Withdrawn clutter in activeQueue while allowing explicit filter and reply search', () => {
    const active = filterAndSortSuggestions(list, CATEGORIES, 'activeQueue', '');
    expect(active.map((s) => s.suggestionId)).not.toContain('s-rejected');
    expect(active.map((s) => s.suggestionId)).not.toContain('s-withdrawn');

    expect(
      filterAndSortSuggestions(list, CATEGORIES, 'Withdrawn', '').map(
        (s) => s.suggestionId,
      ),
    ).toEqual(['s-withdrawn']);

    expect(
      filterAndSortSuggestions(list, CATEGORIES, 'activeQueue', 'بكرات صناعية').map(
        (s) => s.suggestionId,
      ),
    ).toEqual(['s-clarified']);
  });

  it('filters by status chip and searches name, description, and category', () => {
    expect(
      filterAndSortSuggestions(list, CATEGORIES, 'ReferredToSafety', '').map(
        (s) => s.suggestionId,
      ),
    ).toEqual(['s-safety']);

    expect(
      filterAndSortSuggestions(list, CATEGORIES, 'all', 'مواد بناء').map(
        (s) => s.suggestionId,
      ),
    ).toEqual(['s-safety']);

    expect(
      filterAndSortSuggestions(list, CATEGORIES, 'all', 'بن يمني').map(
        (s) => s.suggestionId,
      ),
    ).toEqual(['s-pending-low']);

    const withInternal = [
      ...list,
      {
        ...list[0],
        suggestionId: 's-internal',
        proposedName: 'صنف تجريبي',
        internalAdminNote: 'مراجعة جمركية داخلية خاصة',
      },
    ];
    expect(
      filterAndSortSuggestions(withInternal, CATEGORIES, 'all', 'جمركية داخلية').map(
        (s) => s.suggestionId,
      ),
    ).toEqual(['s-internal']);
  });

  it('keeps AR and EN tab, KPI, and suggestion terminology unified', () => {
    expect(arCatalogs.tabs.cargo).toBe('فئات البضائع');
    expect(arCatalogs.tabs.itemTypes).toBe('أنواع الأصناف');
    expect(arCatalogs.refreshBtn).toBe('تحديث');
    expect(arCatalogs.suggestions.actions.approve).toBe('اعتماد كصنف جديد');
    expect(arCatalogs.suggestions.actions.matchExisting).toBe('دمج مع صنف قائم');
    expect(arCatalogs.kpi.itemTypesActive).toBe('الأصناف النشطة');
    expect(arCatalogs.kpi.packagingActive).toBe('وحدات التعبئة النشطة');
    expect(arCatalogs.kpi.documentsActive).toBe('أنواع الوثائق النشطة');
    expect(arCatalogs.kpi.docRulesActive).toBe('قواعد الإلزام النشطة');

    expect(enCatalogs.tabs.cargo).toBe('Cargo Categories');
    expect(enCatalogs.tabs.itemTypes).toBe('Cargo Item Types');
    expect(enCatalogs.refreshBtn).toBe('Refresh');
    expect(enCatalogs.kpi.docRulesActive).toBe('Active Requirement Rules');
  });
});
