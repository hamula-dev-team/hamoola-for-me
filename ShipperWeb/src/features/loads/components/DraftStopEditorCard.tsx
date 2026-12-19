import { type KeyboardEvent as ReactKeyboardEvent, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  isEditableTarget,
  matchesShortcut,
} from '../../../shared/keyboard/keyboardUtils.ts';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import type { LocalDraftStopPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import { useStopLocationResolver } from '../hooks/useStopLocationResolver.ts';
import type { ShipperMapStyleMode } from '../services/shipperMapStyleService.ts';
import type { ShipperCatalogBundle } from '../types/loads.types.ts';
import { formatHubKindLabel } from '../utils/draftFormatting.ts';
import { FullscreenStopMapModal } from './FullscreenStopMapModal.tsx';
import { StopPinMapCanvas } from './StopPinMapCanvas.tsx';

export interface DraftStopEditorCardProps {
  index: number;
  stop: LocalDraftStopPayload;
  catalogs: ShipperCatalogBundle | null;
  readOnly: boolean;
  canRemove: boolean;
  onChange: (nextStop: LocalDraftStopPayload) => void;
  onRemove?: () => void;
}

export function DraftStopEditorCard({
  index,
  stop,
  catalogs,
  readOnly,
  canRemove,
  onChange,
  onRemove,
}: DraftStopEditorCardProps) {
  const { i18n, t } = useTranslation(['loads', 'common']);
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const uid = useId();

  const [mapStyleMode, setMapStyleMode] =
    useState<ShipperMapStyleMode>('streets');
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [showCustomCity, setShowCustomCity] = useState(
    Boolean(stop.customCityName),
  );
  const [showExtraDetails, setShowExtraDetails] = useState(
    Boolean(stop.addressLine || stop.contactName || stop.contactPhone),
  );

  const resolver = useStopLocationResolver({
    stop,
    catalogs,
    lang,
    readOnly,
    onChange,
  });

  const hasDropdownMatches =
    resolver.catalogMatches.hubs.length > 0 ||
    resolver.catalogMatches.cities.length > 0 ||
    resolver.externalResults.length > 0;

  const dismissSearchMatches = () => {
    resolver.setExternalResults([]);
    resolver.setSearchQuery('');
  };

  useEscapeLayer({
    active: !fullscreenOpen && !readOnly && hasDropdownMatches,
    onDismiss: dismissSearchMatches,
  });

  const handleInlineMapKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (isEditableTarget(event.target)) return;
    if (matchesShortcut(event.nativeEvent, { code: 'KeyF' })) {
      event.preventDefault();
      setFullscreenOpen(true);
      return;
    }
    if (matchesShortcut(event.nativeEvent, { code: 'KeyM' })) {
      event.preventDefault();
      setMapStyleMode((prev) => (prev === 'streets' ? 'satellite' : 'streets'));
    }
  };

  const l1Regions = useMemo(
    () =>
      (catalogs?.geography.regions ?? []).filter(
        (r) =>
          r.countryId === resolver.effectiveCountryId && r.adminLevel === 1,
      ),
    [catalogs, resolver.effectiveCountryId],
  );

  const currentL1RegionId = useMemo(() => {
    if (!resolver.selectedRegion) return '';
    return resolver.selectedRegion.adminLevel === 1
      ? resolver.selectedRegion.regionId
      : (resolver.selectedRegion.parentRegionId ?? '');
  }, [resolver.selectedRegion]);

  const l2Regions = useMemo(
    () =>
      (catalogs?.geography.regions ?? []).filter(
        (r) =>
          r.countryId === resolver.effectiveCountryId &&
          r.adminLevel === 2 &&
          r.parentRegionId === currentL1RegionId,
      ),
    [catalogs, currentL1RegionId, resolver.effectiveCountryId],
  );

  const scopedRegionIds = useMemo(() => {
    if (!currentL1RegionId) return new Set<string>();
    const ids = new Set<string>([currentL1RegionId]);
    for (const sub of l2Regions) ids.add(sub.regionId);
    if (stop.regionId) ids.add(stop.regionId);
    return ids;
  }, [currentL1RegionId, l2Regions, stop.regionId]);

  const availableCities = useMemo(
    () =>
      (catalogs?.geography.cities ?? []).filter(
        (c) => !c.isOtherOption && scopedRegionIds.has(c.regionId),
      ),
    [catalogs, scopedRegionIds],
  );

  const availableHubs = useMemo(
    () =>
      (catalogs?.geography.logisticsHubs ?? []).filter((h) =>
        scopedRegionIds.has(h.regionId),
      ),
    [catalogs, scopedRegionIds],
  );

  const regionLabel = resolver.selectedCountry
    ? lang === 'en'
      ? resolver.selectedCountry.primaryRegionLabelEn
      : resolver.selectedCountry.primaryRegionLabelAr
    : t('loads:editor.locations.regionField');

  const subRegionLabel = resolver.selectedCountry?.secondaryRegionLabelAr
    ? lang === 'en'
      ? (resolver.selectedCountry.secondaryRegionLabelEn ??
        t('loads:editor.locations.subRegionField'))
      : resolver.selectedCountry.secondaryRegionLabelAr
    : t('loads:editor.locations.subRegionField');

  const stopHeading = `${
    stop.locationType === 'Pickup'
      ? t('loads:editor.locations.pickupLabel')
      : t('loads:editor.locations.dropoffLabel')
  } (${t('loads:editor.locations.stopOrder', { order: stop.sequenceOrder })})`;

  return (
    <section className="shipper-surface-card rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[13px] font-bold ${
              stop.locationType === 'Pickup'
                ? 'bg-primary text-on-accent'
                : 'border border-copper-border bg-copper-soft text-copper-accent'
            }`}
          >
            {index + 1}
          </span>
          <h3 className="text-[15px] font-bold text-ink">{stopHeading}</h3>
        </div>

        <div className="flex items-center gap-2">
          {!readOnly && (
            <select
              aria-label={stopHeading}
              value={stop.locationType}
              onChange={(e) =>
                onChange({
                  ...stop,
                  locationType: e.target.value as 'Pickup' | 'Dropoff',
                })
              }
              className="rounded-[10px] border border-line bg-surface px-2.5 py-1.5 text-[12.5px] font-semibold text-ink outline-none focus:border-primary"
            >
              <option value="Pickup">{t('loads:editor.locations.pickupLabel')}</option>
              <option value="Dropoff">{t('loads:editor.locations.dropoffLabel')}</option>
            </select>
          )}
          {!readOnly && canRemove && onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="shipper-btn-press inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[10px] border border-danger-border bg-danger-subtle px-2.5 text-[12px] font-semibold text-danger-strong hover:bg-danger-soft"
            >
              <AppIcon name="close" size="xs" />
              <span>{t('loads:editor.locations.removeStop')}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Map & Smart Search Column */}
        <div
          data-shortcut-map="true"
          tabIndex={0}
          onKeyDown={handleInlineMapKeyDown}
          className="space-y-2.5 rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-primary/20 lg:col-span-5"
        >
          {!readOnly && (
            <div className="space-y-2">
              <p className="text-[12px] font-semibold text-ink-muted">
                {t('loads:editor.locations.mapHint')}
              </p>
              <div className="flex gap-2">
                <input
                  type="search"
                  value={resolver.searchQuery}
                  onChange={(e) => resolver.setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void resolver.handleSearchSubmit();
                    }
                  }}
                  placeholder={t('loads:editor.locations.searchPlaceholder')}
                  className="shipper-input px-3 text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => void resolver.handleSearchSubmit()}
                  disabled={
                    resolver.searchingExternal ||
                    resolver.searchQuery.trim().length < 2
                  }
                  className="shipper-btn-press inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] bg-primary px-3.5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                >
                  <AppIcon name="search" size="xs" />
                  <span>{t('loads:editor.locations.searchBtn')}</span>
                </button>
              </div>

              {(resolver.catalogMatches.hubs.length > 0 ||
                resolver.catalogMatches.cities.length > 0 ||
                resolver.externalResults.length > 0) && (
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-[12px] border border-line bg-surface p-1.5 shadow-md">
                  {resolver.catalogMatches.hubs.map(({ hub, regionName }) => (
                    <button
                      key={hub.hubId}
                      type="button"
                      onClick={() => resolver.applyCatalogHub(hub.hubId)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-start text-[12.5px] font-semibold text-ink hover:bg-primary-soft"
                    >
                      <span className="truncate">
                        {lang === 'en' ? hub.nameEn : hub.nameAr}
                        {regionName ? (
                          <span className="ms-1.5 text-[11.5px] font-normal text-ink-muted">
                            · {regionName}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 rounded-full bg-copper-soft px-2 py-0.5 text-[11px] font-bold text-copper-accent">
                        {formatHubKindLabel(hub.hubKind, t)}
                      </span>
                    </button>
                  ))}
                  {resolver.catalogMatches.cities.map(({ city, regionName }) => (
                    <button
                      key={city.cityId}
                      type="button"
                      onClick={() => resolver.applyCatalogCity(city.cityId)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-start text-[12.5px] font-semibold text-ink hover:bg-primary-soft"
                    >
                      <span className="truncate">
                        {lang === 'en' ? city.nameEn : city.nameAr}
                        {regionName ? (
                          <span className="ms-1.5 text-[11.5px] font-normal text-ink-muted">
                            · {regionName}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-text">
                        {t('loads:editor.locations.verifiedCityTag')}
                      </span>
                    </button>
                  ))}
                  {resolver.externalResults.map((ext) => (
                    <button
                      key={ext.id}
                      type="button"
                      onClick={() => {
                        resolver.setExternalResults([]);
                        void resolver.handlePinPicked(
                          ext.latitude,
                          ext.longitude,
                          ext.label.split(',')[0]?.trim(),
                        );
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-start text-[12px] text-ink-secondary hover:bg-surface-subtle"
                    >
                      <span className="truncate">{ext.label}</span>
                      <AppIcon name="mapPin" size="xs" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <StopPinMapCanvas
            latitude={stop.latitude}
            longitude={stop.longitude}
            readOnly={readOnly}
            mapStyleMode={mapStyleMode}
            onChangeStyleMode={setMapStyleMode}
            onPickPin={(lat, lng) => void resolver.handlePinPicked(lat, lng)}
            onOpenFullscreen={() => setFullscreenOpen(true)}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            {resolver.resolvingPin && (
              <span className="text-[12px] font-semibold text-primary-text">
                {t('loads:editor.locations.resolvingPin')}
              </span>
            )}
            {!resolver.resolvingPin && resolver.resolvedInfo?.matchedInCatalog && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-[11.5px] font-bold text-success-strong">
                <AppIcon name="check" size="xs" />
                <span>{t('loads:editor.locations.resolvedBadge')}</span>
              </span>
            )}
            {stop.latitude !== null && stop.longitude !== null && (
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-ink-muted">
                <span>
                  {stop.coordinatePrecision === 'ExactPin'
                    ? t('loads:editor.locations.pinConfirmed')
                    : t('loads:editor.locations.verifiedCityTag')}
                </span>
                <span dir="ltr" className="tabular-nums">
                  {stop.latitude.toFixed(5)}, {stop.longitude.toFixed(5)}
                </span>
              </span>
            )}
          </div>

          {resolver.outsideWarning && (
            <div
              role="alert"
              className="rounded-[12px] border border-danger-border bg-danger-subtle p-2.5 text-[12px] font-semibold text-danger-strong"
            >
              {t('loads:editor.locations.outsideScopeWarning')}
            </div>
          )}
        </div>

        {/* Structured Geography & Operational Details */}
        <div className="space-y-3.5 lg:col-span-7">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`${uid}-country`}
                className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
              >
                {t('loads:editor.locations.countryField')}
              </label>
              <select
                id={`${uid}-country`}
                disabled={readOnly}
                value={resolver.effectiveCountryId}
                onChange={(e) => {
                  const firstL1 = catalogs?.geography.regions.find(
                    (r) => r.countryId === e.target.value && r.adminLevel === 1,
                  );
                  onChange({
                    ...stop,
                    regionId: firstL1?.regionId ?? '',
                    cityId: null,
                    logisticsHubId: null,
                  });
                }}
                className="shipper-input px-3 text-[13.5px]"
              >
                <option value="">—</option>
                {(catalogs?.geography.countries ?? []).map((c) => (
                  <option key={c.countryId} value={c.countryId}>
                    {lang === 'en' ? c.nameEn : c.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={`${uid}-region`}
                className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
              >
                {regionLabel}
              </label>
              <select
                id={`${uid}-region`}
                disabled={readOnly}
                value={currentL1RegionId}
                onChange={(e) => {
                  resolver.setOutsideWarning(false);
                  onChange({
                    ...stop,
                    regionId: e.target.value,
                    cityId: null,
                    logisticsHubId: null,
                  });
                }}
                className="shipper-input px-3 text-[13.5px]"
              >
                <option value="">—</option>
                {l1Regions.map((r) => (
                  <option key={r.regionId} value={r.regionId}>
                    {lang === 'en' ? r.nameEn : r.nameAr}
                  </option>
                ))}
              </select>
            </div>

            {l2Regions.length > 0 && (
              <div>
                <label
                  htmlFor={`${uid}-subregion`}
                  className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                >
                  {subRegionLabel}
                </label>
                <select
                  id={`${uid}-subregion`}
                  disabled={readOnly}
                  value={
                    resolver.selectedRegion?.adminLevel === 2
                      ? resolver.selectedRegion.regionId
                      : ''
                  }
                  onChange={(e) =>
                    onChange({
                      ...stop,
                      regionId: e.target.value || currentL1RegionId,
                      cityId: null,
                    })
                  }
                  className="shipper-input px-3 text-[13.5px]"
                >
                  <option value="">—</option>
                  {l2Regions.map((r) => (
                    <option key={r.regionId} value={r.regionId}>
                      {lang === 'en' ? r.nameEn : r.nameAr}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor={`${uid}-city`}
                className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
              >
                {t('loads:editor.locations.cityField')}
              </label>
              <select
                id={`${uid}-city`}
                disabled={readOnly || !stop.regionId}
                value={stop.cityId ?? ''}
                onChange={(e) => {
                  const nextCityId = e.target.value || null;
                  if (nextCityId) {
                    resolver.applyCatalogCity(nextCityId);
                  } else {
                    onChange({ ...stop, cityId: null });
                  }
                }}
                className="shipper-input px-3 text-[13.5px]"
              >
                <option value="">—</option>
                {availableCities.map((c) => (
                  <option key={c.cityId} value={c.cityId}>
                    {lang === 'en' ? c.nameEn : c.nameAr}
                  </option>
                ))}
              </select>
            </div>

            {availableHubs.length > 0 && (
              <div>
                <label
                  htmlFor={`${uid}-hub`}
                  className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                >
                  {t('loads:editor.locations.hubField')}
                </label>
                <select
                  id={`${uid}-hub`}
                  disabled={readOnly}
                  value={stop.logisticsHubId ?? ''}
                  onChange={(e) => {
                    const nextHub = e.target.value || null;
                    if (nextHub) {
                      resolver.applyCatalogHub(nextHub);
                    } else {
                      onChange({ ...stop, logisticsHubId: null });
                    }
                  }}
                  className="shipper-input px-3 text-[13.5px]"
                >
                  <option value="">—</option>
                  {availableHubs.map((h) => (
                    <option key={h.hubId} value={h.hubId}>
                      {lang === 'en' ? h.nameEn : h.nameAr}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {!stop.cityId && (!readOnly || Boolean(stop.customCityName)) && (
            <div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setShowCustomCity((v) => !v)}
                  className="mb-1.5 cursor-pointer text-[12px] font-semibold text-primary-text hover:underline"
                >
                  {showCustomCity
                    ? t('loads:editor.locations.customCityHide')
                    : t('loads:editor.locations.customCityToggle')}
                </button>
              )}
              {(showCustomCity || Boolean(stop.customCityName)) && (
                <div>
                  <label
                    htmlFor={`${uid}-custom-city`}
                    className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
                  >
                    {t('loads:editor.locations.customCityField')}
                  </label>
                  <input
                    id={`${uid}-custom-city`}
                    type="text"
                    disabled={readOnly}
                    value={stop.customCityName ?? ''}
                    onChange={(e) =>
                      onChange({
                        ...stop,
                        customCityName: e.target.value || null,
                      })
                    }
                    placeholder={t('loads:editor.locations.customCityPlaceholder')}
                    className="shipper-input px-3 text-[13.5px]"
                  />
                </div>
              )}
            </div>
          )}

          {/* Core Site & Landmark Fields */}
          <div className="grid gap-3 border-t border-line-subtle pt-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`${uid}-facility`}
                className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
              >
                {t('loads:editor.locations.facilityName')}
              </label>
              <input
                id={`${uid}-facility`}
                type="text"
                disabled={readOnly}
                value={stop.facilityName ?? ''}
                onChange={(e) =>
                  onChange({ ...stop, facilityName: e.target.value || null })
                }
                placeholder={t('loads:editor.locations.facilityPlaceholder')}
                className="shipper-input px-3 text-[13.5px]"
              />
            </div>

            <div>
              <label
                htmlFor={`${uid}-landmark`}
                className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
              >
                {t('loads:editor.locations.landmarkNotes')}
              </label>
              <input
                id={`${uid}-landmark`}
                type="text"
                disabled={readOnly}
                value={stop.locationLandmarkNotes ?? ''}
                onChange={(e) =>
                  onChange({
                    ...stop,
                    locationLandmarkNotes: e.target.value || null,
                  })
                }
                placeholder={t('loads:editor.locations.landmarkPlaceholder')}
                className="shipper-input px-3 text-[13.5px]"
              />
            </div>
          </div>

          {/* Collapsible Access & Contact Details */}
          <div>
            <button
              type="button"
              onClick={() => setShowExtraDetails((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-semibold text-ink-secondary hover:text-primary-text"
            >
              <AppIcon
                name="chevronDown"
                size="xs"
                className={`transition-transform ${showExtraDetails ? 'rotate-180' : ''}`}
              />
              <span>{t('loads:editor.locations.detailsToggle')}</span>
            </button>

            {showExtraDetails && (
              <div className="mt-2.5 grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor={`${uid}-address`}
                    className="mb-1 block text-[12px] font-bold text-ink-secondary"
                  >
                    {t('loads:editor.locations.addressLine')}
                  </label>
                  <input
                    id={`${uid}-address`}
                    type="text"
                    disabled={readOnly}
                    value={stop.addressLine ?? ''}
                    onChange={(e) =>
                      onChange({ ...stop, addressLine: e.target.value || null })
                    }
                    className="shipper-input px-3 text-[13px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${uid}-contact-name`}
                    className="mb-1 block text-[12px] font-bold text-ink-secondary"
                  >
                    {t('loads:editor.locations.contactName')}
                  </label>
                  <input
                    id={`${uid}-contact-name`}
                    type="text"
                    disabled={readOnly}
                    value={stop.contactName ?? ''}
                    onChange={(e) =>
                      onChange({ ...stop, contactName: e.target.value || null })
                    }
                    className="shipper-input px-3 text-[13px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${uid}-contact-phone`}
                    className="mb-1 block text-[12px] font-bold text-ink-secondary"
                  >
                    {t('loads:editor.locations.contactPhone')}
                  </label>
                  <input
                    id={`${uid}-contact-phone`}
                    type="tel"
                    dir="ltr"
                    disabled={readOnly}
                    value={stop.contactPhone ?? ''}
                    onChange={(e) =>
                      onChange({ ...stop, contactPhone: e.target.value || null })
                    }
                    className="shipper-input px-3 text-[13px]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <FullscreenStopMapModal
        open={fullscreenOpen}
        title={stopHeading}
        lang={lang}
        readOnly={readOnly}
        latitude={stop.latitude}
        longitude={stop.longitude}
        mapStyleMode={mapStyleMode}
        searchQuery={resolver.searchQuery}
        searchingExternal={resolver.searchingExternal}
        resolvingPin={resolver.resolvingPin}
        outsideWarning={resolver.outsideWarning}
        resolvedInfo={resolver.resolvedInfo}
        catalogMatches={resolver.catalogMatches}
        externalResults={resolver.externalResults}
        onChangeSearchQuery={resolver.setSearchQuery}
        onSearchSubmit={() => void resolver.handleSearchSubmit()}
        onSelectHub={resolver.applyCatalogHub}
        onSelectCity={resolver.applyCatalogCity}
        onSelectExternal={(ext) => {
          resolver.setExternalResults([]);
          void resolver.handlePinPicked(
            ext.latitude,
            ext.longitude,
            ext.label.split(',')[0]?.trim(),
          );
        }}
        onPickPin={(lat, lng) => void resolver.handlePinPicked(lat, lng)}
        onChangeStyleMode={setMapStyleMode}
        onDismissMatches={dismissSearchMatches}
        onClose={() => setFullscreenOpen(false)}
      />
    </section>
  );
}
