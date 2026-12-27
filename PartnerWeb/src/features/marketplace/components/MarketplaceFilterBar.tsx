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
  field: 'radiusCityId' | 'radiusKm' | 'coordinates';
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

  const routeSelection = (side: 'origin' | 'destination') => {
    const hubId = side === 'origin' ? draft.originHubId : draft.destinationHubId;
    const cityId = side === 'origin' ? draft.originCityId : draft.destinationCityId;
    const regionId = side === 'origin' ? draft.originRegionId : draft.destinationRegionId;
    return hubId ? `hub:${hubId}` : cityId ? `city:${cityId}` : regionId ? `region:${regionId}` : '';
  };

  const applyRouteSelection = (side: 'origin' | 'destination', token: string) => {
    const [kind, id] = token.split(':');
    const next = { ...draft };
    if (side === 'origin') {
      next.originRegionId = kind === 'region' ? id : '';
      next.originCityId = kind === 'city' ? id : '';
      next.originDistrictId = '';
      next.originHubId = kind === 'hub' ? id : '';
    } else {
      next.destinationRegionId = kind === 'region' ? id : '';
      next.destinationCityId = kind === 'city' ? id : '';
      next.destinationDistrictId = '';
      next.destinationHubId = kind === 'hub' ? id : '';
    }
    onChangeDraft(next);
  };

  const routeChoices = useMemo(() => {
    const regionsById = new Map(regions.map((region) => [region.regionId, region]));
    const labelForRegion = (regionId: string) => {
      const region = regionsById.get(regionId);
      return region ? (lang === 'en' ? region.nameEn : region.nameAr) : '';
    };
    return [
      ...(catalogs?.regions ?? []).map((region) => ({
        token: `region:${region.regionId}`,
        label: `${lang === 'en' ? region.nameEn : region.nameAr} · ${t('search.filters.regionKind')}`,
      })),
      ...(catalogs?.cities ?? []).filter((city) => !city.isOtherOption).map((city) => ({
        token: `city:${city.cityId}`,
        label: `${lang === 'en' ? city.nameEn : city.nameAr} · ${labelForRegion(city.regionId)}`,
      })),
      ...(catalogs?.logisticsHubs ?? []).map((hub) => ({
        token: `hub:${hub.hubId}`,
        label: `${lang === 'en' ? hub.nameEn : hub.nameAr} · ${labelForRegion(hub.regionId)}`,
      })),
    ];
  }, [catalogs, lang, regions, t]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const radText = draft.radiusKm.trim();
    const radiusCityId = draft.radiusCityId || undefined;
    const latText = draft.nearLatitude.trim();
    const lngText = draft.nearLongitude.trim();
    const hasLat = latText.length > 0;
    const hasLng = lngText.length > 0;
    if (hasLat !== hasLng) {
      setGeoError({ field: 'coordinates', messageKey: 'search.validation.coordinatesPairRequired' });
      return;
    }
    let nearLatitude: number | undefined;
    let nearLongitude: number | undefined;
    if (hasLat && hasLng) {
      const parsedLat = Number(latText);
      const parsedLng = Number(lngText);
      if (
        !Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90 ||
        !Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180
      ) {
        setGeoError({ field: 'coordinates', messageKey: 'search.validation.invalidCoordinates' });
        return;
      }
      nearLatitude = parsedLat;
      nearLongitude = parsedLng;
    }
    let radiusKm: number | undefined;
    if (radText.length > 0) {
      const parsedRad = Number(radText);
      if (![25, 50, 100, 250, 500].includes(parsedRad)) {
        setGeoError({
          field: 'radiusKm',
          messageKey: 'search.validation.invalidRadius',
        });
        return;
      }
      radiusKm = parsedRad;
    }
    const hasAnyOriginAnchor = Boolean(radiusCityId) || (nearLatitude !== undefined && nearLongitude !== undefined);
    if (hasAnyOriginAnchor !== (radiusKm !== undefined)) {
      setGeoError({ field: hasAnyOriginAnchor ? 'radiusKm' : 'radiusCityId', messageKey: 'search.validation.radiusPairRequired' });
      return;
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
      pickupDate: draft.pickupDate || undefined,
      truckTypeId: draft.truckTypeId || undefined,
      bodyTypeId: draft.bodyTypeId || undefined,
      trailerTypeId: draft.trailerTypeId || undefined,
      currency: draft.currency || undefined,
      radiusCityId,
      nearLatitude: radiusCityId ? undefined : nearLatitude,
      nearLongitude: radiusCityId ? undefined : nearLongitude,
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

      <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div>
          <label htmlFor="filter-route-origin" className="mb-1 block text-[12px] font-bold text-ink-secondary">{t('search.filters.pickupLocation')}</label>
          <SearchableSelect id="filter-route-origin" value={routeSelection('origin')} onValueChange={(value) => applyRouteSelection('origin', value)} className="partner-input px-3 text-[13.5px]">
            <option value="">{t('search.filters.allLocations')}</option>
            {routeChoices.map((choice) => <option key={choice.token} value={choice.token}>{choice.label}</option>)}
          </SearchableSelect>
        </div>
        <button
          type="button"
          aria-label={t('search.filters.swapRoute')}
          title={t('search.filters.swapRoute')}
          onClick={() => onChangeDraft({
            ...draft,
            originRegionId: draft.destinationRegionId,
            originCityId: draft.destinationCityId,
            originDistrictId: draft.destinationDistrictId,
            originHubId: draft.destinationHubId,
            destinationRegionId: draft.originRegionId,
            destinationCityId: draft.originCityId,
            destinationDistrictId: draft.originDistrictId,
            destinationHubId: draft.originHubId,
          })}
          className="partner-btn-press inline-flex min-h-[44px] w-[44px] cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface text-primary-text hover:border-primary"
        ><AppIcon name="refresh" size="sm" /></button>
        <div>
          <label htmlFor="filter-route-destination" className="mb-1 block text-[12px] font-bold text-ink-secondary">{t('search.filters.deliveryLocation')}</label>
          <SearchableSelect id="filter-route-destination" value={routeSelection('destination')} onValueChange={(value) => applyRouteSelection('destination', value)} className="partner-input px-3 text-[13.5px]">
            <option value="">{t('search.filters.allLocations')}</option>
            {routeChoices.map((choice) => <option key={choice.token} value={choice.token}>{choice.label}</option>)}
          </SearchableSelect>
        </div>
      </div>

      <div className="mt-3 max-w-sm">
          <label
            htmlFor="filter-pickup-date"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.pickupDate')}
          </label>
          <input
            id="filter-pickup-date"
            type="date"
            lang={lang === 'ar' ? 'ar-SA' : 'en-GB'}
            value={draft.pickupDate}
            onChange={(event) => onChangeDraft({ ...draft, pickupDate: event.target.value })}
            className="partner-input px-3 text-[13.5px]"
          />
      </div>
      <details className="group rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5">
        <summary className="cursor-pointer list-none text-[12.5px] font-bold text-ink-secondary marker:hidden">
          <span className="inline-flex items-center gap-2"><AppIcon name="sliders" size="xs" />{t('search.filters.moreFilters')}<AppIcon name="chevronDown" size="xs" className="transition-transform group-open:rotate-180" /></span>
        </summary>
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-line-subtle pt-3 sm:grid-cols-2 lg:grid-cols-3">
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
            htmlFor="filter-body-type"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.bodyType')}
          </label>
          <SearchableSelect
            id="filter-body-type"
            value={draft.bodyTypeId}
            onValueChange={(value) =>
              onChangeDraft({ ...draft, bodyTypeId: value, trailerTypeId: value ? '' : draft.trailerTypeId })
            }
            className="partner-input px-3 text-[13.5px]"
          >
            <option value="">{t('search.filters.allBodyTypes')}</option>
            {(catalogs?.bodies ?? []).map((body) => (
              <option key={body.bodyTypeId} value={body.bodyTypeId}>
                {lang === 'en' ? body.nameEn : body.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>

        <div>
          <label
            htmlFor="filter-trailer-type"
            className="mb-1 block text-[12px] font-semibold text-ink-secondary"
          >
            {t('search.filters.trailerType')}
          </label>
          <SearchableSelect
            id="filter-trailer-type"
            value={draft.trailerTypeId}
            onValueChange={(value) =>
              onChangeDraft({ ...draft, trailerTypeId: value, bodyTypeId: value ? '' : draft.bodyTypeId })
            }
            className="partner-input px-3 text-[13.5px]"
          >
            <option value="">{t('search.filters.allTrailerTypes')}</option>
            {(catalogs?.trailers ?? []).map((trailer) => (
              <option key={trailer.trailerTypeId} value={trailer.trailerTypeId}>
                {lang === 'en' ? trailer.nameEn : trailer.nameAr}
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
      </details>

      {showGeo && (
        <div className="mt-3 space-y-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="filter-radius-city"
                className="mb-1 block text-[12px] font-semibold text-ink-secondary"
              >
                {t('search.filters.radiusCity')}
              </label>
              <SearchableSelect id="filter-radius-city" value={draft.radiusCityId} onValueChange={(value) => { setGeoError(null); onChangeDraft({ ...draft, radiusCityId: value, ...(value ? { nearLatitude: '', nearLongitude: '' } : {}) }); }} className={`partner-input px-3 text-[13.5px] ${geoError?.field === 'radiusCityId' ? 'partner-input--error' : ''}`}>
                <option value="">{t('search.filters.chooseRadiusCity')}</option>
                {(catalogs?.cities ?? []).filter((city) => !city.isOtherOption).map((city) => <option key={city.cityId} value={city.cityId}>{lang === 'en' ? city.nameEn : city.nameAr}</option>)}
              </SearchableSelect>
              {geoError?.field === 'radiusCityId' && <p className="mt-1 text-[12px] font-semibold text-danger-strong">{t(geoError.messageKey)}</p>}
            </div>

            <div>
              <label
                htmlFor="filter-radius-km"
                className="mb-1 block text-[12px] font-semibold text-ink-secondary"
              >
                {t('search.filters.radiusKm')}
              </label>
              <SearchableSelect
                id="filter-radius-km"
                value={draft.radiusKm}
                onValueChange={(value) => { setGeoError(null); onChangeDraft({ ...draft, radiusKm: value }); }}
                className={`partner-input px-3 text-[13.5px] ${geoError?.field === 'radiusKm' ? 'partner-input--error' : ''}`}
              ><option value="">{t('search.filters.chooseRadius')}</option>{[25, 50, 100, 250, 500].map((km) => <option key={km} value={String(km)}>{km} {t('search.filters.km')}</option>)}</SearchableSelect>
              {geoError?.field === 'radiusKm' && (
                <p className="mt-1 text-[12px] font-semibold text-danger-strong">
                  {t(geoError.messageKey)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-line-subtle pt-3 sm:grid-cols-2">
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-ink-muted">
                {t('search.filters.gpsHint')}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator === 'undefined' || !navigator.geolocation) {
                    setGeoError({ field: 'coordinates', messageKey: 'search.validation.gpsUnavailable' });
                    return;
                  }
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      setGeoError(null);
                      onChangeDraft({
                        ...draft,
                        radiusCityId: '',
                        nearLatitude: pos.coords.latitude.toFixed(4),
                        nearLongitude: pos.coords.longitude.toFixed(4),
                        radiusKm: draft.radiusKm || '50',
                      });
                    },
                    () => {
                      setGeoError({ field: 'coordinates', messageKey: 'search.validation.gpsPermissionDenied' });
                    },
                    { enableHighAccuracy: false, timeout: 8000 },
                  );
                }}
                className="partner-btn-press inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[9px] border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text hover:bg-primary/15"
              >
                <AppIcon name="mapPin" size="xs" />
                <span>{t('search.filters.useCurrentLocation')}</span>
              </button>
            </div>
            <div>
              <label htmlFor="filter-near-lat" className="mb-1 block text-[12px] font-semibold text-ink-secondary">
                {t('search.filters.nearLatitude')}
              </label>
              <input
                id="filter-near-lat"
                type="number"
                step="0.0001"
                dir="ltr"
                value={draft.nearLatitude}
                onChange={(e) => { setGeoError(null); onChangeDraft({ ...draft, nearLatitude: e.target.value, radiusCityId: '' }); }}
                placeholder="15.3694"
                className={`partner-input px-3 text-[13.5px] tabular-nums ${geoError?.field === 'coordinates' ? 'partner-input--error' : ''}`}
              />
            </div>
            <div>
              <label htmlFor="filter-near-lng" className="mb-1 block text-[12px] font-semibold text-ink-secondary">
                {t('search.filters.nearLongitude')}
              </label>
              <input
                id="filter-near-lng"
                type="number"
                step="0.0001"
                dir="ltr"
                value={draft.nearLongitude}
                onChange={(e) => { setGeoError(null); onChangeDraft({ ...draft, nearLongitude: e.target.value, radiusCityId: '' }); }}
                placeholder="44.1910"
                className={`partner-input px-3 text-[13.5px] tabular-nums ${geoError?.field === 'coordinates' ? 'partner-input--error' : ''}`}
              />
            </div>
            {geoError?.field === 'coordinates' && (
              <p className="sm:col-span-2 text-[12px] font-semibold text-danger-strong">{t(geoError.messageKey)}</p>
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
