import type { FilterChipOption } from '../../../shared/components/ui/FilterChips.tsx';
import type {
  AnyGeographyRow,
  CountryDto,
  CustomLocationSuggestionDto,
  GeographyLevel,
  GeographyTabKey,
  RegionDto,
} from '../types/geography.types.ts';

export type GeoFilterKind =
  | 'all'
  | 'active'
  | 'inactive'
  | 'noActiveCities'
  | 'needsReview'
  | 'cityLevel'
  | 'districtLevel'
  | 'hubLevel'
  | 'pending'
  | 'promoted'
  | 'merged'
  | 'archived';

/** Filters active hierarchy rows by deferred search query and active status chip. */
export function filterHierarchyRows(
  activeRows: AnyGeographyRow[],
  currentLevel: GeographyLevel,
  deferredSearch: string,
  filter: GeoFilterKind,
): AnyGeographyRow[] {
  const q = deferredSearch.trim().toLowerCase();
  return activeRows.filter((row) => {
    if (q) {
      const isoPart =
        currentLevel === 'countries'
          ? `${(row as CountryDto).isoAlpha2} ${(row as CountryDto).isoAlpha3} ${(row as CountryDto).dialCode}`
          : '';
      const hay = `${row.nameAr} ${row.nameEn} ${isoPart}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (filter === 'active') return row.isActive;
    if (filter === 'inactive') return !row.isActive;
    if (filter === 'needsReview') {
      return row.verificationStatus === 'NeedsReview';
    }
    if (filter === 'noActiveCities') {
      if (currentLevel === 'countries') {
        return (row as CountryDto).activeCitiesCount === 0;
      }
      if (currentLevel === 'regions') {
        return (row as RegionDto).activeCitiesCount === 0;
      }
    }
    return true;
  });
}

/** Filters and ranks custom location suggestions by status, target level, and search text. */
export function filterSuggestionRows(
  suggestions: CustomLocationSuggestionDto[],
  countriesById: Map<string, CountryDto>,
  regionsById: Map<string, RegionDto>,
  deferredSearch: string,
  filter: GeoFilterKind,
): CustomLocationSuggestionDto[] {
  const q = deferredSearch.trim().toLowerCase();
  return suggestions
    .filter((item) => {
      if (filter === 'pending' || filter === 'all') {
        return item.status === 'Pending';
      }
      if (filter === 'promoted') return item.status === 'Promoted';
      if (filter === 'merged') return item.status === 'Merged';
      if (filter === 'archived') return item.status === 'Archived';
      return item.status === 'Pending';
    })
    .filter((item) => {
      if (q) {
        const c = countriesById.get(item.countryId);
        const r = regionsById.get(item.parentRegionId);
        const hay =
          `${item.enteredName} ${c?.nameAr ?? ''} ${c?.nameEn ?? ''} ${r?.nameAr ?? ''} ${r?.nameEn ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter === 'cityLevel') return item.targetLevel === 'City';
      if (filter === 'districtLevel') return item.targetLevel === 'District';
      if (filter === 'hubLevel') return item.targetLevel === 'LogisticsHub';
      return true;
    })
    .sort((a, b) => b.occurrenceCount - a.occurrenceCount);
}

/** Builds filter chips tailored to either Custom Suggestions or Hierarchy level views. */
export function buildGeographyFilterOptions(
  activeTab: GeographyTabKey,
  currentLevel: GeographyLevel,
  activeRows: AnyGeographyRow[],
  suggestions: CustomLocationSuggestionDto[],
  t: (key: string) => string,
): Array<FilterChipOption<GeoFilterKind>> {
  if (activeTab === 'promotions') {
    const pending = suggestions.filter((s) => s.status === 'Pending');
    return [
      { value: 'all', label: t('geography:filters.pending'), count: pending.length },
      {
        value: 'cityLevel',
        label: t('geography:filters.cityLevel'),
        count: pending.filter((s) => s.targetLevel === 'City').length,
      },
      {
        value: 'districtLevel',
        label: t('geography:filters.districtLevel'),
        count: pending.filter((s) => s.targetLevel === 'District').length,
      },
      {
        value: 'hubLevel',
        label: t('geography:filters.hubLevel'),
        count: pending.filter((s) => s.targetLevel === 'LogisticsHub').length,
      },
      {
        value: 'promoted',
        label: t('geography:filters.promotedStatus'),
        count: suggestions.filter((s) => s.status === 'Promoted').length,
      },
      {
        value: 'merged',
        label: t('geography:filters.mergedStatus'),
        count: suggestions.filter((s) => s.status === 'Merged').length,
      },
      {
        value: 'archived',
        label: t('geography:filters.archivedStatus'),
        count: suggestions.filter((s) => s.status === 'Archived').length,
      },
    ];
  }

  const base: Array<FilterChipOption<GeoFilterKind>> = [
    { value: 'all', label: t('geography:filters.all'), count: activeRows.length },
    {
      value: 'active',
      label: t('geography:filters.active'),
      count: activeRows.filter((r) => r.isActive).length,
    },
    {
      value: 'inactive',
      label: t('geography:filters.inactive'),
      count: activeRows.filter((r) => !r.isActive).length,
    },
    {
      value: 'needsReview',
      label: t('geography:filters.needsReview'),
      count: activeRows.filter((r) => r.verificationStatus === 'NeedsReview').length,
    },
  ];

  if (currentLevel === 'countries' || currentLevel === 'regions') {
    const zeroCount = activeRows.filter((r) =>
      currentLevel === 'countries'
        ? (r as CountryDto).activeCitiesCount === 0
        : (r as RegionDto).activeCitiesCount === 0,
    ).length;
    base.push({
      value: 'noActiveCities',
      label: t('geography:filters.noActiveCities'),
      count: zeroCount,
    });
  }
  return base;
}
