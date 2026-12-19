import { useTranslation } from 'react-i18next';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import type {
  CityDto,
  CountryDto,
  CustomLocationSuggestionDto,
  DirectoryScopeKey,
  GeographyCoverageSummaryDto,
  GeographyTabKey,
  RegionDto,
} from '../types/geography.types.ts';

export interface GeographyKpiRowProps {
  activeTab: GeographyTabKey;
  directoryScope?: DirectoryScopeKey;
  coverageSummary?: GeographyCoverageSummaryDto | null;
  selectedCountry: CountryDto | null;
  selectedParentL1Region: RegionDto | null;
  selectedRegion: RegionDto | null;
  selectedCity: CityDto | null;
  loading: boolean;
  totalActiveCountries: number;
  regionsCount: number;
  citiesCount: number;
  inScopeCitiesCount: number;
  inScopeHubsCount: number;
  districtsCount: number;
  suggestions: CustomLocationSuggestionDto[];
  onResetToCountries: () => void;
  onOpenPromotions: () => void;
  onInspectFirstNeedsReview?: (countryId: string) => void;
}

/**
 * Displays context-sensitive 4-card KPI overview adapted cleanly to Countries,
 * Single-Level Regions, Two-Level Sub-Regions, Districts, and Custom Suggestions.
 */
export function GeographyKpiRow({
  activeTab,
  directoryScope = 'admin-tree',
  coverageSummary = null,
  selectedCountry,
  selectedParentL1Region,
  selectedRegion,
  selectedCity,
  loading,
  totalActiveCountries,
  regionsCount,
  citiesCount,
  inScopeCitiesCount,
  inScopeHubsCount,
  districtsCount,
  suggestions,
  onResetToCountries,
  onOpenPromotions,
  onInspectFirstNeedsReview,
}: GeographyKpiRowProps) {
  const { t, i18n } = useTranslation('geography');
  const isEn = i18n.language.startsWith('en');

  const pendingSuggestions = suggestions.filter((s) => s.status === 'Pending');
  const topRepeated =
    pendingSuggestions.length > 0
      ? [...pendingSuggestions].sort(
          (a, b) => b.occurrenceCount - a.occurrenceCount,
        )[0]
      : null;

  const countryName = selectedCountry
    ? isEn
      ? selectedCountry.nameEn
      : selectedCountry.nameAr
    : null;
  const regionName = selectedRegion
    ? isEn
      ? selectedRegion.nameEn
      : selectedRegion.nameAr
    : null;
  const parentL1Name = selectedParentL1Region
    ? isEn
      ? selectedParentL1Region.nameEn
      : selectedParentL1Region.nameAr
    : null;
  const cityName = selectedCity
    ? isEn
      ? selectedCity.nameEn
      : selectedCity.nameAr
    : null;

  const countryPrimaryLabel = selectedCountry
    ? isEn
      ? selectedCountry.primaryRegionLabelEn
      : selectedCountry.primaryRegionLabelAr
    : null;
  const countrySecondaryLabel = selectedCountry
    ? (isEn
        ? selectedCountry.secondaryRegionLabelEn
        : selectedCountry.secondaryRegionLabelAr) ?? null
    : null;

  const isSingleLevelRegionScope = Boolean(
    selectedRegion && (!countrySecondaryLabel || selectedRegion.subRegionsCount === 0),
  );

  const card1Sub = countryName
    ? t('kpi.activeCountryScopeSub', { country: countryName })
    : t('kpi.activeCountriesSub');

  let card2Label = countryPrimaryLabel ?? t('kpi.regionsCount');
  let card2Value = regionsCount;
  let card2Sub = countryName
    ? t('kpi.inScopeSub', { scope: countryName })
    : t('kpi.regionsCountSub');

  if (selectedParentL1Region && !selectedRegion && countrySecondaryLabel) {
    card2Label = countrySecondaryLabel;
    card2Value = regionsCount;
    card2Sub = parentL1Name
      ? t('kpi.subRegionsCountSub', { scope: parentL1Name })
      : t('kpi.regionsCountSub');
  } else if (isSingleLevelRegionScope) {
    card2Label = t('kpi.citiesInScopeLabel');
    card2Value = inScopeCitiesCount;
    card2Sub = regionName
      ? t('kpi.inScopeSub', { scope: regionName })
      : t('kpi.citiesCountSub');
  } else if (selectedRegion && countrySecondaryLabel) {
    card2Label = countrySecondaryLabel;
    card2Value = selectedRegion.subRegionsCount;
    card2Sub = regionName
      ? t('kpi.subRegionsCountSub', { scope: regionName })
      : t('kpi.regionsCountSub');
  }

  let card3Label = t('kpi.citiesCount');
  let card3Value = citiesCount;
  let card3Sub = countryName
    ? t('kpi.inScopeSub', { scope: countryName })
    : t('kpi.citiesCountSub');

  if (directoryScope === 'hubs-directory') {
    card3Label = t('kpi.hubsInScopeLabel');
    card3Value = inScopeHubsCount;
    card3Sub = countryName
      ? t('kpi.inScopeSub', { scope: countryName })
      : t('kpi.citiesCountSub');
  } else if (directoryScope === 'cities-directory') {
    card3Label = t('kpi.citiesInScopeLabel');
    card3Value = inScopeCitiesCount;
    card3Sub = countryName
      ? t('kpi.inScopeSub', { scope: countryName })
      : t('kpi.citiesCountSub');
  } else if (selectedCity) {
    card3Label = t('kpi.districtsCount');
    card3Value = districtsCount;
    card3Sub = cityName
      ? t('kpi.districtsCountSub', { scope: cityName })
      : t('kpi.citiesCountSub');
  } else if (isSingleLevelRegionScope) {
    card3Label = t('kpi.hubsInScopeLabel');
    card3Value = inScopeHubsCount;
    card3Sub = regionName
      ? t('kpi.inScopeSub', { scope: regionName })
      : t('kpi.citiesCountSub');
  } else if (selectedRegion) {
    card3Label = t('kpi.citiesInScopeLabel');
    card3Value = inScopeCitiesCount;
    card3Sub = regionName
      ? t('kpi.inScopeSub', { scope: regionName })
      : t('kpi.citiesCountSub');
  }

  const card4Sub =
    pendingSuggestions.length > 0
      ? t('kpi.pendingPromotionsSub')
      : t('kpi.noPendingSub');

  const readyCountriesCount = coverageSummary
    ? coverageSummary.countries.filter((c) => c.verifiedCitiesCount > 0).length
    : 0;
  const totalSummaryCountries = coverageSummary ? coverageSummary.countries.length : totalActiveCountries;
  const totalBoundedRegionsCount = coverageSummary
    ? coverageSummary.countries.reduce((s, c) => s + c.regionsWithBoundaryCount, 0)
    : 0;
  const totalAllRegionsCount = coverageSummary
    ? coverageSummary.countries.reduce((s, c) => s + c.regionsLevel1Count + c.regionsLevel2Count, 0)
    : regionsCount;
  const boundedCountriesCount = coverageSummary
    ? coverageSummary.countries.filter((c) => c.boundaryQuality !== 'None').length
    : 0;
  const totalNeedsReview = coverageSummary
    ? coverageSummary.countries.reduce((s, c) => s + c.needsReviewTotalCount, 0)
    : 0;
  const firstCountryWithNeedsReview =
    coverageSummary?.countries.find((c) => c.needsReviewTotalCount > 0)?.countryId ?? null;

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {activeTab === 'promotions' ? (
        <>
          <KpiCard
            label={t('kpi.pendingPromotions')}
            value={pendingSuggestions.length}
            subtitle={t('kpi.pendingPromotionsSub')}
            icon="alertTriangle"
            tone="amber"
            loading={loading}
          />
          <KpiCard
            label={t('kpi.promotionsTopRepeated')}
            value={topRepeated ? topRepeated.occurrenceCount : 0}
            subtitle={topRepeated ? topRepeated.enteredName : undefined}
            icon="mapPin"
            tone="indigo"
            loading={loading}
          />
          <KpiCard
            label={t('kpi.promotionsPromoted')}
            value={
              suggestions.filter(
                (s) => s.status === 'Promoted' || s.status === 'Merged',
              ).length
            }
            icon="check"
            tone="emerald"
            loading={loading}
          />
          <KpiCard
            label={t('kpi.promotionsArchived')}
            value={suggestions.filter((s) => s.status === 'Archived').length}
            icon="packageBox"
            loading={loading}
          />
        </>
      ) : activeTab === 'readiness' ? (
        <>
          <KpiCard
            label={t('kpi.readinessMarketTitle')}
            value={t('kpi.readinessMarketRatio', {
              ready: readyCountriesCount,
              total: totalSummaryCountries,
            })}
            subtitle={t('kpi.readinessMarketSub')}
            icon="check"
            tone={readyCountriesCount === totalSummaryCountries && totalSummaryCountries > 0 ? 'emerald' : 'indigo'}
            loading={loading}
          />
          <KpiCard
            label={t('kpi.readinessBoundariesTitle')}
            value={t('kpi.readinessMarketRatio', {
              ready: totalBoundedRegionsCount,
              total: totalAllRegionsCount,
            })}
            subtitle={t('kpi.readinessBoundariesSub', { countries: boundedCountriesCount })}
            icon="layers"
            tone="indigo"
            loading={loading}
          />
          <KpiCard
            label={t('kpi.readinessNeedsReviewTitle')}
            value={totalNeedsReview}
            subtitle={
              totalNeedsReview > 0
                ? t('kpi.readinessNeedsReviewSub')
                : t('kpi.readinessAllVerifiedSub')
            }
            icon="alertTriangle"
            tone={totalNeedsReview > 0 ? 'amber' : 'emerald'}
            loading={loading}
            onClick={
              firstCountryWithNeedsReview && onInspectFirstNeedsReview
                ? () => onInspectFirstNeedsReview(firstCountryWithNeedsReview)
                : undefined
            }
          />
          <KpiCard
            label={t('kpi.pendingPromotions')}
            value={pendingSuggestions.length}
            subtitle={card4Sub}
            icon="mapPin"
            tone={pendingSuggestions.length > 0 ? 'amber' : 'neutral'}
            loading={loading}
            onClick={onOpenPromotions}
          />
        </>
      ) : (
        <>
          <KpiCard
            label={t('kpi.activeCountries')}
            value={totalActiveCountries}
            subtitle={card1Sub}
            icon="mapPin"
            tone="indigo"
            loading={loading}
            onClick={onResetToCountries}
          />
          <KpiCard
            label={card2Label}
            value={card2Value}
            subtitle={card2Sub}
            icon="layers"
            loading={loading}
          />
          <KpiCard
            label={card3Label}
            value={card3Value}
            subtitle={card3Sub}
            icon="check"
            tone="emerald"
            loading={loading}
          />
          <KpiCard
            label={t('kpi.pendingPromotions')}
            value={pendingSuggestions.length}
            subtitle={card4Sub}
            icon="alertTriangle"
            tone="amber"
            loading={loading}
            onClick={onOpenPromotions}
          />
        </>
      )}
    </section>
  );
}
