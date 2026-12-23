import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { CityDto, CountryDto, RegionDto } from '../types/geography.types.ts';

export interface GeographyBreadcrumbBarProps {
  selectedCountry: CountryDto | null;
  selectedParentL1Region: RegionDto | null;
  selectedRegion: RegionDto | null;
  selectedCity: CityDto | null;
  regionChildScope: 'cities' | 'logistics-hubs';
  getName: (row: CountryDto | RegionDto | CityDto) => string;
  onNavigate: (target: 'countries' | 'regionsL1' | 'regionsL2' | 'regionScope') => void;
  onChangeRegionScope: (scope: 'cities' | 'logistics-hubs') => void;
}

/**
 * Interactive hierarchy breadcrumb (Countries -> L1 -> L2 -> City/Hub Scope)
 * paired with the Cities & Villages vs Logistics Hubs toggle inside a region.
 */
export function GeographyBreadcrumbBar({
  selectedCountry,
  selectedParentL1Region,
  selectedRegion,
  selectedCity,
  regionChildScope,
  getName,
  onNavigate,
  onChangeRegionScope,
}: GeographyBreadcrumbBarProps) {
  const { t } = useTranslation(['geography', 'common']);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface px-4 py-2.5">
      <nav
        aria-label={t('common:shell.breadcrumbAriaLabel')}
        className="flex flex-wrap items-center gap-2 text-[13.5px]"
      >
        <button
          type="button"
          onClick={() => onNavigate('countries')}
          className="cursor-pointer font-semibold text-primary-text hover:underline"
        >
          {t('geography:rootBreadcrumb')}
        </button>

        {selectedCountry && (
          <>
            <AppIcon name="chevronRight" size="xs" flipInRtl className="text-ink-faint" />
            {selectedParentL1Region || selectedRegion ? (
              <button
                type="button"
                onClick={() => onNavigate('regionsL1')}
                className="cursor-pointer font-semibold text-primary-text hover:underline"
              >
                {getName(selectedCountry)}
              </button>
            ) : (
              <span className="font-bold text-ink">{getName(selectedCountry)}</span>
            )}
          </>
        )}

        {selectedParentL1Region && (
          <>
            <AppIcon name="chevronRight" size="xs" flipInRtl className="text-ink-faint" />
            {selectedRegion ? (
              <button
                type="button"
                onClick={() => onNavigate('regionsL2')}
                className="cursor-pointer font-semibold text-primary-text hover:underline"
              >
                {getName(selectedParentL1Region)}
              </button>
            ) : (
              <span className="font-bold text-ink">{getName(selectedParentL1Region)}</span>
            )}
          </>
        )}

        {selectedRegion && (
          <>
            <AppIcon name="chevronRight" size="xs" flipInRtl className="text-ink-faint" />
            {selectedCity ? (
              <button
                type="button"
                onClick={() => onNavigate('regionScope')}
                className="cursor-pointer font-semibold text-primary-text hover:underline"
              >
                {getName(selectedRegion)}
              </button>
            ) : (
              <span className="font-bold text-ink">{getName(selectedRegion)}</span>
            )}
          </>
        )}

        {selectedCity && (
          <>
            <AppIcon name="chevronRight" size="xs" flipInRtl className="text-ink-faint" />
            <span className="font-bold text-ink">{getName(selectedCity)}</span>
          </>
        )}
      </nav>

      {selectedRegion && !selectedCity && (
        <div className="inline-flex items-center gap-1 rounded-[10px] border border-line-subtle bg-surface-subtle p-1">
          {(
            [
              { key: 'cities', label: t('geography:levels.cities') },
              { key: 'logistics-hubs', label: t('geography:levels.logistics-hubs') },
            ] as const
          ).map((item) => {
            const active = regionChildScope === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onChangeRegionScope(item.key)}
                className={`min-h-[34px] cursor-pointer rounded-[8px] px-3 text-[12.5px] font-bold transition-colors ${
                  active
                    ? 'bg-primary text-on-accent'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
