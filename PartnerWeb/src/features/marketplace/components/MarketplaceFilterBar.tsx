import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { PartnerCatalogBundle } from '../types/catalogs.types.ts';
import type {
  MarketplacePricingMode,
  MarketplaceSearchFilters,
} from '../types/marketplace.types.ts';
import type {
  MarketplaceFilterDraft,
  UiLang,
} from '../utils/marketplaceFormatting.ts';

type GeoFieldError = {
  field: 'nearLatitude' | 'nearLongitude' | 'radiusKm';
  messageKey: string;
} | null;

export interface MarketplaceFilterBarProps {
  lang: UiLang;
  catalogs: PartnerCatalogBundle | null;
  draft: MarketplaceFilterDraft;
  loading: boolean;
  onChangeDraft: (next: MarketplaceFilterDraft) => void;
  onApply: (filters: MarketplaceSearchFilters) => void;
  onReset: () => void;
}

export function MarketplaceFilterBar({
  lang,
  catalogs,
  draft,
  loading,
  onChangeDraft,
  onApply,
  onReset,
}: MarketplaceFilterBarProps) {
  const { t } = useTranslation('marketplace');
  const [showGeo, setShowGeo] = useState(false);
  const [geoError, setGeoError] = useState<GeoFieldError>(null);

  const regions = useMemo(() => catalogs?.regions ?? [], [catalogs]);

  const regionNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of regions) {
      map.set(r.regionId, lang === 'en' ? r.nameEn : r.nameAr);
    }
    return map;
  }, [lang, regions]);

  const formatRegionLabel = (regionId: string): string => {
    const region = regions.find((r) => r.regionId === regionId);
    if (!region) return '';
    const own = lang === 'en' ? region.nameEn : region.nameAr;
    if (region.parentRegionId) {
      const parentName = regionNameMap.get(region.parentRegionId);
      if (parentName) return `${parentName} / ${own}`;
    }
    return own;
  };

  const originCities = useMemo(() => {
    const all = catalogs?.cities ?? [];
    if (!draft.originRegionId) return all;
    return all.filter((c) => c.regionId === draft.originRegionId);
  }, [catalogs, draft.originRegionId]);

  const originDistricts = useMemo(() => {
    if (!draft.originCityId) return [];
    return (catalogs?.districts ?? []).filter(
      (district) => district.cityId === draft.originCityId && !district.isOtherOption,
    );
  }, [catalogs, draft.originCityId]);

  const originHubs = useMemo(() => {
    const all = catalogs?.logisticsHubs ?? [];
    if (draft.originCityId) return all.filter((h) => h.cityId === draft.originCityId);
    if (!draft.originRegionId) return all;
    return all.filter((h) => h.regionId === draft.originRegionId);
  }, [catalogs, draft.originCityId, draft.originRegionId]);

  const destinationCities = useMemo(() => {
    const all = catalogs?.cities ?? [];
    if (!draft.destinationRegionId) return all;
    return all.filter((c) => c.regionId === draft.destinationRegionId);
  }, [catalogs, draft.destinationRegionId]);

  const destinationDistricts = useMemo(() => {
    if (!draft.destinationCityId) return [];
    return (catalogs?.districts ?? []).filter(
      (district) => district.cityId === draft.destinationCityId && !district.isOtherOption,
    );
  }, [catalogs, draft.destinationCityId]);

  const destinationHubs = useMemo(() => {
    const all = catalogs?.logisticsHubs ?? [];
    if (draft.destinationCityId) return all.filter((h) => h.cityId === draft.destinationCityId);
    if (!draft.destinationRegionId) return all;
    return all.filter((h) => h.regionId === draft.destinationRegionId);
  }, [catalogs, draft.destinationCityId, draft.destinationRegionId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const latText = draft.nearLatitude.trim();
    const lngText = draft.nearLongitude.trim();
    const radText = draft.radiusKm.trim();

    if ((latText.length > 0) !== (lngText.length > 0)) {
      setGeoError({
        field: latText.length === 0 ? 'nearLatitude' : 'nearLongitude',
        messageKey: 'search.validation.coordinatePairRequired',
      });
      return;
    }

    let nearLatitude: number | undefined;
    let nearLongitude: number | undefined;
    let radiusKm: number | undefined;

    if (latText.length > 0 && lngText.length > 0) {
      const parsedLat = Number(latText);
      const parsedLng = Number(lngText);
      if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
        setGeoError({
          field: 'nearLatitude',
          messageKey: 'search.validation.invalidLatitude',
        });
        return;
      }
      if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
        setGeoError({
          field: 'nearLongitude',
          messageKey: 'search.validation.invalidLongitude',
        });
        return;
      }
      nearLatitude = parsedLat;
      nearLongitude = parsedLng;
    }

    if (radText.length > 0) {
      const parsedRad = Number(radText);
      if (!Number.isFinite(parsedRad) || parsedRad <= 0 || parsedRad > 500) {
        setGeoError({
          field: 'radiusKm',
          messageKey: 'search.validation.invalidRadius',
        });
        return;
      }
      radiusKm = parsedRad;
    }

    setGeoError(null);
    onApply({
      originRegionId: draft.originRegionId || undefined,
      originCityId: draft.originCityId || undefined,
      originDistrictId: draft.originDistrictId || undefined,
      originHubId: draft.originHubId || undefined,
      destinationRegionId: draft.destinationRegionId || undefined,
      destinationCityId: draft.destinationCityId || undefined,
      destinationDistrictId: draft.destinationDistrictId || undefined,
      destinationHubId: draft.destinationHubId || undefined,
      pricingMode: draft.pricingMode || undefined,
      truckTypeId: draft.truckTypeId || undefined,
      currency: draft.currency || undefined,
      nearLatitude,
      nearLongitude,
      radiusKm,
      page: 1,
      pageSize: 20,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="partner-surface-card rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2">
          <AppIcon name="sliders" size="sm" className="text-primary-text" />
          <h2 className="text-[14.5px] font-bold text-ink">
            {t('search.filters.heading')}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowGeo((prev) => !prev)}
          className="partner-btn-press inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface-subtle px-3 text-[12.5px] font-semibold text-ink-secondary hover:border-primary/50 hover:text-primary-text"
        >
          <AppIcon name="crosshair" size="xs" />
          <span>
            {showGeo
              ? t('search.filters.hideGeo')
              : t('search.filters.toggleGeo')}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="filter-origin-region"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.originRegion')}
          </label>
          <SearchableSelect
            id="filter-origin-region"
            value={draft.originRegionId}
            onValueChange={(value) =>
              onChangeDraft({
                ...draft,
                originRegionId: value,
                originCityId: '',
                originDistrictId: '',
                originHubId: '',
              })
            }
            className="partner-input px-3 text-[13.5px]"
          >
            <option value="">{t('search.filters.allRegions')}</option>
            {regions.map((r) => (
              <option key={r.regionId} value={r.regionId}>
                {formatRegionLabel(r.regionId)}
              </option>
            ))}
          </SearchableSelect>
        </div>

        <div>
          <label
            htmlFor="filter-origin-city"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.originCity')}
          </label>
          <SearchableSelect
            id="filter-origin-city"
            value={draft.originCityId}
            onValueChange={(value) =>
              onChangeDraft({
                ...draft,
                originCityId: value,
                originDistrictId: '',
                originHubId: '',
              })
            }
            className="partner-input px-3 text-[13.5px]"
          >
            <option value="">{t('search.filters.allCities')}</option>
            {originCities.map((c) => (
              <option key={c.cityId} value={c.cityId}>
                {lang === 'en' ? c.nameEn : c.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>

        {draft.originCityId && originDistricts.length > 0 && (
          <div>
            <label
              htmlFor="filter-origin-district"
              className="mb-1 block text-[12px] font-semibold text-ink-secondary"
            >
              {t('search.filters.originDistrict')}
            </label>
            <SearchableSelect
              id="filter-origin-district"
              value={draft.originDistrictId}
              onValueChange={(value) =>
                onChangeDraft({ ...draft, originDistrictId: value })
              }
              className="partner-input px-3 text-[13.5px]"
            >
              <option value="">{t('search.filters.allDistricts')}</option>
              {originDistricts.map((district) => (
                <option key={district.districtId} value={district.districtId}>
                  {lang === 'en' ? district.nameEn : district.nameAr}
                </option>
              ))}
            </SearchableSelect>
          </div>
        )}

        <div>
          <label
            htmlFor="filter-origin-hub"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.originHub')}
          </label>
          <SearchableSelect
            id="filter-origin-hub"
            value={draft.originHubId}
            onValueChange={(value) =>
              onChangeDraft({ ...draft, originHubId: value })
            }
            className="partner-input px-3 text-[13.5px]"
          >
            <option value="">{t('search.filters.allHubs')}</option>
            {originHubs.map((h) => (
              <option key={h.hubId} value={h.hubId}>
                {lang === 'en' ? h.nameEn : h.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>

        <div>
          <label
            htmlFor="filter-dest-region"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.destinationRegion')}
          </label>
          <SearchableSelect
            id="filter-dest-region"
            value={draft.destinationRegionId}
            onValueChange={(value) =>
              onChangeDraft({
                ...draft,
                destinationRegionId: value,
                destinationCityId: '',
                destinationDistrictId: '',
                destinationHubId: '',
              })
            }
            className="partner-input px-3 text-[13.5px]"
          >
            <option value="">{t('search.filters.allRegions')}</option>
            {regions.map((r) => (
              <option key={r.regionId} value={r.regionId}>
                {formatRegionLabel(r.regionId)}
              </option>
            ))}
          </SearchableSelect>
        </div>

        <div>
          <label
            htmlFor="filter-dest-city"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.destinationCity')}
          </label>
          <SearchableSelect
            id="filter-dest-city"
            value={draft.destinationCityId}
            onValueChange={(value) =>
              onChangeDraft({
                ...draft,
                destinationCityId: value,
                destinationDistrictId: '',
                destinationHubId: '',
              })
            }
            className="partner-input px-3 text-[13.5px]"
          >
            <option value="">{t('search.filters.allCities')}</option>
            {destinationCities.map((c) => (
              <option key={c.cityId} value={c.cityId}>
                {lang === 'en' ? c.nameEn : c.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>

        {draft.destinationCityId && destinationDistricts.length > 0 && (
          <div>
            <label
              htmlFor="filter-destination-district"
              className="mb-1 block text-[12px] font-semibold text-ink-secondary"
            >
              {t('search.filters.destinationDistrict')}
            </label>
            <SearchableSelect
              id="filter-destination-district"
              value={draft.destinationDistrictId}
              onValueChange={(value) =>
                onChangeDraft({ ...draft, destinationDistrictId: value })
              }
              className="partner-input px-3 text-[13.5px]"
            >
              <option value="">{t('search.filters.allDistricts')}</option>
              {destinationDistricts.map((district) => (
                <option key={district.districtId} value={district.districtId}>
                  {lang === 'en' ? district.nameEn : district.nameAr}
                </option>
              ))}
            </SearchableSelect>
          </div>
        )}

        <div>
          <label
            htmlFor="filter-dest-hub"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.destinationHub')}
          </label>
          <SearchableSelect
            id="filter-dest-hub"
            value={draft.destinationHubId}
            onValueChange={(value) =>
              onChangeDraft({ ...draft, destinationHubId: value })
            }
            className="partner-input px-3 text-[13.5px]"
          >
            <option value="">{t('search.filters.allHubs')}</option>
            {destinationHubs.map((h) => (
              <option key={h.hubId} value={h.hubId}>
                {lang === 'en' ? h.nameEn : h.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>

        <div>
          <label
            htmlFor="filter-pricing-mode"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.pricingMode')}
          </label>
          <SearchableSelect
            id="filter-pricing-mode"
            value={draft.pricingMode}
            onValueChange={(value) =>
              onChangeDraft({
                ...draft,
                pricingMode: value as '' | MarketplacePricingMode,
              })
            }
            className="partner-input px-3 text-[13.5px]"
          >
            <option value="">{t('search.filters.allPricingModes')}</option>
            <option value="OpenBidding">
              {t('search.pricingModes.OpenBidding')}
            </option>
            <option value="FixedPriceInstantBook">
              {t('search.pricingModes.FixedPriceInstantBook')}
            </option>
          </SearchableSelect>
        </div>

        <div>
          <label
            htmlFor="filter-truck-type"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.truckType')}
          </label>
          <SearchableSelect
            id="filter-truck-type"
            value={draft.truckTypeId}
            onValueChange={(value) =>
              onChangeDraft({ ...draft, truckTypeId: value })
            }
            className="partner-input px-3 text-[13.5px]"
          >
            <option value="">{t('search.filters.allTruckTypes')}</option>
            {(catalogs?.trucks ?? []).map((truck) => (
              <option key={truck.truckTypeId} value={truck.truckTypeId}>
                {lang === 'en' ? truck.nameEn : truck.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>

        <div>
          <label
            htmlFor="filter-currency"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.currency')}
          </label>
          <SearchableSelect
            id="filter-currency"
            value={draft.currency}
            onValueChange={(value) =>
              onChangeDraft({ ...draft, currency: value })
            }
            className="partner-input px-3 text-[13.5px]"
          >
            <option value="">{t('search.filters.allCurrencies')}</option>
            {(catalogs?.currencies ?? []).map((cur) => (
              <option key={cur.currencyCode} value={cur.currencyCode}>
                {lang === 'en' ? cur.nameEn : cur.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>
      </div>

      {showGeo && (
        <div className="mt-3 grid grid-cols-1 gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3 sm:grid-cols-3">
          <div>
            <label
              htmlFor="filter-near-lat"
              className="mb-1 block text-[12px] font-semibold text-ink-secondary"
            >
              {t('search.filters.nearLatitude')}
            </label>
            <input
              id="filter-near-lat"
              type="number"
              step="any"
              dir="ltr"
              value={draft.nearLatitude}
              onFocus={() => setGeoError(null)}
              onChange={(e) => {
                setGeoError(null);
                onChangeDraft({ ...draft, nearLatitude: e.target.value });
              }}
              placeholder="15.3694"
              className={`partner-input px-3 text-[13.5px] tabular-nums ${
                geoError?.field === 'nearLatitude' ? 'partner-input--error' : ''
              }`}
            />
            {geoError?.field === 'nearLatitude' && (
              <p className="mt-1 text-[12px] font-semibold text-danger-strong">
                {t(geoError.messageKey)}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="filter-near-lng"
              className="mb-1 block text-[12px] font-semibold text-ink-secondary"
            >
              {t('search.filters.nearLongitude')}
            </label>
            <input
              id="filter-near-lng"
              type="number"
              step="any"
              dir="ltr"
              value={draft.nearLongitude}
              onFocus={() => setGeoError(null)}
              onChange={(e) => {
                setGeoError(null);
                onChangeDraft({ ...draft, nearLongitude: e.target.value });
              }}
              placeholder="44.1910"
              className={`partner-input px-3 text-[13.5px] tabular-nums ${
                geoError?.field === 'nearLongitude'
                  ? 'partner-input--error'
                  : ''
              }`}
            />
            {geoError?.field === 'nearLongitude' && (
              <p className="mt-1 text-[12px] font-semibold text-danger-strong">
                {t(geoError.messageKey)}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="filter-radius-km"
              className="mb-1 block text-[12px] font-semibold text-ink-secondary"
            >
              {t('search.filters.radiusKm')}
            </label>
            <input
              id="filter-radius-km"
              type="number"
              step="any"
              dir="ltr"
              value={draft.radiusKm}
              onFocus={() => setGeoError(null)}
              onChange={(e) => {
                setGeoError(null);
                onChangeDraft({ ...draft, radiusKm: e.target.value });
              }}
              placeholder="50"
              className={`partner-input px-3 text-[13.5px] tabular-nums ${
                geoError?.field === 'radiusKm' ? 'partner-input--error' : ''
              }`}
            />
            {geoError?.field === 'radiusKm' && (
              <p className="mt-1 text-[12px] font-semibold text-danger-strong">
                {t(geoError.messageKey)}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={() => {
            setGeoError(null);
            onReset();
          }}
          disabled={loading}
          className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink-secondary hover:border-primary/50 hover:text-ink disabled:opacity-60"
        >
          {t('search.filters.reset')}
        </button>

        <button
          type="submit"
          disabled={loading}
          className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
        >
          <AppIcon name="search" size="sm" />
          <span>{t('search.filters.apply')}</span>
        </button>
      </div>
    </form>
  );
}
