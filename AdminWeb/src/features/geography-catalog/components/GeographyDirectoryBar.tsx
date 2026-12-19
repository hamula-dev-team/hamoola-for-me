import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useTranslation } from 'react-i18next';
import type { CountryDto, DirectoryScopeKey, RegionDto } from '../types/geography.types.ts';

export interface GeographyDirectoryBarProps {
  scope: DirectoryScopeKey;
  countries: CountryDto[];
  selectedCountryId: string;
  regions: RegionDto[];
  selectedRegionFilterId: string;
  onChangeScope: (scope: DirectoryScopeKey) => void;
  onChangeCountryId: (countryId: string) => void;
  onChangeRegionFilterId: (regionId: string) => void;
}

/**
 * Top workspace switcher for the Geographic Directory separating Administrative Hierarchy,
 * Country-wide Cities & Villages, and Country-wide Logistics Hubs without locking adds to a drilldown.
 */
export function GeographyDirectoryBar({
  scope,
  countries,
  selectedCountryId,
  regions,
  selectedRegionFilterId,
  onChangeScope,
  onChangeCountryId,
  onChangeRegionFilterId,
}: GeographyDirectoryBarProps) {
  const { t, i18n } = useTranslation('geography');
  const isEn = i18n.language.startsWith('en');

  const regionNamesById = new Map(regions.map((r) => [r.regionId, isEn ? r.nameEn : r.nameAr]));
  const items: Array<{ key: DirectoryScopeKey; label: string }> = [
    { key: 'admin-tree', label: t('directory.scopes.adminTree') },
    { key: 'cities-directory', label: t('directory.scopes.citiesDirectory') },
    { key: 'hubs-directory', label: t('directory.scopes.hubsDirectory') },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-line-subtle bg-surface p-3 shadow-xs">
      <div
        role="tablist"
        aria-label={t('directory.scopesAria')}
        className="inline-flex flex-wrap gap-1 rounded-[12px] bg-surface-subtle p-1"
      >
        {items.map((item) => {
          const active = scope === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeScope(item.key)}
              className={`min-h-[36px] cursor-pointer rounded-[9px] px-3.5 text-[13px] font-bold transition-colors ${
                active
                  ? 'bg-primary text-on-accent shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {scope !== 'admin-tree' && (
        <div className="flex flex-wrap items-center gap-2">
          <SearchableSelect
            id="geo-dir-country"
            name="directoryCountry"
            aria-label={t('directory.countryFilterAria')}
            value={selectedCountryId}
            onValueChange={(value) => onChangeCountryId(value)}
            className="min-h-[38px] rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] font-semibold text-ink outline-none focus:border-primary"
          >
            {countries.map((c) => (
              <option key={c.countryId} value={c.countryId}>
                {isEn ? c.nameEn : c.nameAr}
              </option>
            ))}
          </SearchableSelect>

          <SearchableSelect
            id="geo-dir-region"
            name="directoryRegion"
            aria-label={t('directory.regionFilterAria')}
            value={selectedRegionFilterId}
            onValueChange={(value) => onChangeRegionFilterId(value)}
            className="min-h-[38px] min-w-[180px] rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] font-semibold text-ink outline-none focus:border-primary"
          >
            <option value="">{t('directory.allRegionsOption')}</option>
            {regions.map((r) => {
              const parentName = r.parentRegionId ? regionNamesById.get(r.parentRegionId) : null;
              const name = isEn ? r.nameEn : r.nameAr;
              return (
                <option key={r.regionId} value={r.regionId}>
                  {parentName ? `${parentName} ← ${name}` : name}
                </option>
              );
            })}
          </SearchableSelect>
        </div>
      )}
    </div>
  );
}
