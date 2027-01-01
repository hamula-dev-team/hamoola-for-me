import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { LocalDraftStopPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type {
  ShipperCatalogBundle,
  SyncCityItem,
  SyncLogisticsHubItem,
  SyncRegionItem,
} from '../types/loads.types.ts';
import { submitPublicLocationSuggestion } from '../api/publicCatalogsApi.ts';
import {
  buildSuggestionScopeKey,
  CLEAR_DISTRICT_SUGGESTION_PATCH,
  clearDependentDistrictSuggestion,
  normalizeSuggestionScopeName,
} from '../utils/draftMappers.ts';
import { SuggestCustomLocationModal } from './SuggestCustomLocationModal.tsx';

export interface StopLocationFieldsProps {
  uid: string;
  stopIndex: number;
  stop: LocalDraftStopPayload;
  lang: 'ar' | 'en';
  readOnly: boolean;
  catalogs: ShipperCatalogBundle | null;
  effectiveCountryId: string;
  currentL1RegionId: string;
  selectedRegionAdminLevel: number | null;
  selectedRegionId: string | null;
  l1Regions: SyncRegionItem[];
  l2Regions: SyncRegionItem[];
  availableCities: SyncCityItem[];
  availableHubs: SyncLogisticsHubItem[];
  regionLabel: string;
  subRegionLabel: string;
  showCustomCity: boolean;
  onToggleCustomCity: () => void;
  onChange: (nextStop: LocalDraftStopPayload) => void;
  onSelectCity: (cityId: string) => void;
  onSelectHub: (hubId: string) => void;
  onClearOutsideWarning: () => void;
  onCountryExplicitChange?: (hasCountry: boolean) => void;
}

export function StopLocationFields({
  uid,
  stopIndex,
  stop,
  lang,
  readOnly,
  catalogs,
  effectiveCountryId,
  currentL1RegionId,
  selectedRegionAdminLevel,
  selectedRegionId,
  l1Regions,
  l2Regions,
  availableCities,
  availableHubs,
  regionLabel,
  subRegionLabel,
  showCustomCity,
  onToggleCustomCity,
  onChange,
  onSelectCity,
  onSelectHub,
  onClearOutsideWarning,
  onCountryExplicitChange,
}: StopLocationFieldsProps) {
  const { t } = useTranslation(['loads']);
  const [suggestModalTarget, setSuggestModalTarget] = useState<'City' | 'District' | null>(null);
  const pendingReqRef = useRef<{ key: string; id: string } | null>(null);
  const scopeByRequestIdRef = useRef<Map<string, string>>(new Map());

  const resolveStableRequestId = (
    target: 'City' | 'District',
    name: string,
    existingId: string | null | undefined,
    existingName: string | null | undefined,
  ) => {
    const normNext = normalizeSuggestionScopeName(name);
    const normPrev = normalizeSuggestionScopeName(existingName);
    const cacheKey = buildSuggestionScopeKey({
      stopIndex,
      countryId: effectiveCountryId,
      regionId: stop.regionId,
      target,
      name,
      parentCityId: stop.cityId,
      pendingParentCityName: stop.customCityName,
    });
    if (existingId && normPrev === normNext) {
      const boundScope = scopeByRequestIdRef.current.get(existingId);
      // Only reuse an existing request ID if it belongs to the exact same geographic scope
      // (or was hydrated from the server before any local scope switch).
      if (!boundScope || boundScope === cacheKey) {
        scopeByRequestIdRef.current.set(existingId, cacheKey);
        pendingReqRef.current = { key: cacheKey, id: existingId };
        return existingId;
      }
    }
    if (pendingReqRef.current?.key === cacheKey) {
      scopeByRequestIdRef.current.set(pendingReqRef.current.id, cacheKey);
      return pendingReqRef.current.id;
    }
    const fresh = crypto.randomUUID();
    scopeByRequestIdRef.current.set(fresh, cacheKey);
    pendingReqRef.current = { key: cacheKey, id: fresh };
    return fresh;
  };

  const selectedCountry = (catalogs?.geography.countries ?? []).find(
    (c) => c.countryId === effectiveCountryId,
  );
  const selectedRegion = (catalogs?.geography.regions ?? []).find(
    (r) => r.regionId === (selectedRegionId || currentL1RegionId),
  );
  const selectedCity = stop.cityId
    ? availableCities.find((c) => c.cityId === stop.cityId)
    : undefined;
  const activeCountryLabel = selectedCountry
    ? (lang === 'en' ? selectedCountry.nameEn : selectedCountry.nameAr)
    : '';
  const activeRegionLabel = selectedRegion
    ? (lang === 'en' ? selectedRegion.nameEn : selectedRegion.nameAr)
    : '';
  const activeCityLabel = selectedCity
    ? (lang === 'en' ? selectedCity.nameEn : selectedCity.nameAr)
    : (stop.customCityName ?? '');
  const canSuggestDistrict = Boolean(stop.cityId || stop.customCityName?.trim());

  const clearSuggestionsPatch = {
    customCityName: null,
    customDistrictName: null,
    suggestPublicLocation: false,
    publicSuggestionLandmark: null,
    publicSuggestionLatitude: null,
    publicSuggestionLongitude: null,
    citySuggestionLandmark: null,
    citySuggestionLatitude: null,
    citySuggestionLongitude: null,
    citySuggestionRequestId: null,
    citySuggestionSent: false,
    districtSuggestionLandmark: null,
    districtSuggestionLatitude: null,
    districtSuggestionLongitude: null,
    districtSuggestionRequestId: null,
    districtSuggestionSent: false,
  };

  const hasPrivatePin = stop.latitude !== null && stop.longitude !== null;
  const cityLandmark = stop.citySuggestionLandmark ?? (stop.customCityName ? stop.publicSuggestionLandmark : null) ?? null;
  const cityLat = stop.citySuggestionLatitude ?? (stop.customCityName ? stop.publicSuggestionLatitude : null) ?? null;
  const cityLng = stop.citySuggestionLongitude ?? (stop.customCityName ? stop.publicSuggestionLongitude : null) ?? null;
  const districtLandmark = stop.districtSuggestionLandmark ?? (!stop.customCityName ? stop.publicSuggestionLandmark : null) ?? null;
  const districtLat = stop.districtSuggestionLatitude ?? (!stop.customCityName ? stop.publicSuggestionLatitude : null) ?? null;
  const districtLng = stop.districtSuggestionLongitude ?? (!stop.customCityName ? stop.publicSuggestionLongitude : null) ?? null;

  const showCountrySelect = (catalogs?.geography.countries ?? []).length > 1;

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        {showCountrySelect && (
        <div>
          <label
            htmlFor={`${uid}-country`}
            className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
          >
            {t('loads:editor.locations.countryField')}
          </label>
          <SearchableSelect
            emptyPrompt={t('loads:editor.selection.country')}
            id={`${uid}-country`}
            name={`stop-${stopIndex}-country`}
            disabled={readOnly}
            value={effectiveCountryId}
            onValueChange={(selectedValue) => {
              onCountryExplicitChange?.(Boolean(selectedValue));
              const firstL1 = catalogs?.geography.regions.find(
                (r) => r.countryId === selectedValue && r.adminLevel === 1,
              );
              onChange({
                ...stop,
                ...clearSuggestionsPatch,
                regionId: firstL1?.regionId ?? '',
                cityId: null,
                logisticsHubId: null,
                districtId: null,
              });
            }}
            className="shipper-input px-3 text-[13.5px]"
          >
            <option value="">{t('common:select.clearSelection')}</option>
            {(catalogs?.geography.countries ?? []).map((c) => (
              <option key={c.countryId} value={c.countryId}>
                {lang === 'en' ? c.nameEn : c.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>
        )}

        <div>
          <label
            htmlFor={`${uid}-region`}
            className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
          >
            {regionLabel}
          </label>
          <SearchableSelect
            emptyPrompt={t('loads:editor.selection.region')}
            id={`${uid}-region`}
            name={`stop-${stopIndex}-regionId`}
            data-validation-field={`stop-${stopIndex}-regionId`}
            disabled={readOnly}
            value={currentL1RegionId}
            onValueChange={(selectedValue) => {
              onClearOutsideWarning();
              onChange({
                ...stop,
                ...clearSuggestionsPatch,
                regionId: selectedValue,
                cityId: null,
                logisticsHubId: null,
                districtId: null,
              });
            }}
            className="shipper-input px-3 text-[13.5px]"
          >
            <option value="">{t('common:select.clearSelection')}</option>
            {l1Regions.map((r) => (
              <option key={r.regionId} value={r.regionId}>
                {lang === 'en' ? r.nameEn : r.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>

        {l2Regions.length > 0 && (
          <div>
            <label
              htmlFor={`${uid}-subregion`}
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {subRegionLabel}
            </label>
            <SearchableSelect
              emptyPrompt={t('loads:editor.selection.subregion')}
              id={`${uid}-subregion`}
              name={`stop-${stopIndex}-subregion`}
              disabled={readOnly}
              value={selectedRegionAdminLevel === 2 ? (selectedRegionId ?? '') : ''}
              onValueChange={(selectedValue) =>
                onChange({
                  ...stop,
                  ...clearSuggestionsPatch,
                  regionId: selectedValue || currentL1RegionId,
                  cityId: null,
                  districtId: null,
                })
              }
              className="shipper-input px-3 text-[13.5px]"
            >
              <option value="">{t('common:select.clearSelection')}</option>
              {l2Regions.map((r) => (
                <option key={r.regionId} value={r.regionId}>
                  {lang === 'en' ? r.nameEn : r.nameAr}
                </option>
              ))}
            </SearchableSelect>
          </div>
        )}

        <div>
          <label
            htmlFor={`${uid}-city`}
            className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
          >
            {t('loads:editor.locations.cityField')}
          </label>
          <SearchableSelect
            emptyPrompt={t('loads:editor.selection.city')}
            id={`${uid}-city`}
            name={`stop-${stopIndex}-cityId`}
            data-validation-field={`stop-${stopIndex}-cityOrPin`}
            disabled={readOnly || !stop.regionId}
            value={stop.cityId ?? ''}
            onValueChange={(selectedValue) => {
              const nextCityId = selectedValue || null;
              if (nextCityId) {
                onSelectCity(nextCityId);
              } else {
                const parentChanged = Boolean(stop.cityId);
                onChange(
                  parentChanged
                    ? clearDependentDistrictSuggestion(
                        { ...stop, cityId: null },
                        Boolean(stop.customCityName && !stop.citySuggestionSent),
                      )
                    : { ...stop, cityId: null },
                );
              }
            }}
            className="shipper-input px-3 text-[13.5px]"
          >
            <option value="">{t('common:select.clearSelection')}</option>
            {availableCities.map((c) => (
              <option key={c.cityId} value={c.cityId}>
                {lang === 'en' ? c.nameEn : c.nameAr}
              </option>
            ))}
          </SearchableSelect>
        </div>

        {availableHubs.length > 0 && (
          <div>
            <label
              htmlFor={`${uid}-hub`}
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {t('loads:editor.locations.hubField')}
            </label>
            <SearchableSelect
              emptyPrompt={t('loads:editor.selection.hub')}
              id={`${uid}-hub`}
              name={`stop-${stopIndex}-hubId`}
              disabled={readOnly}
              value={stop.logisticsHubId ?? ''}
              onValueChange={(selectedValue) => {
                const nextHub = selectedValue || null;
                if (nextHub) {
                  onSelectHub(nextHub);
                } else {
                  onChange({ ...stop, logisticsHubId: null, logisticsHubAccessPointId: null });
                }
              }}
              className="shipper-input px-3 text-[13.5px]"
            >
              <option value="">{t('common:select.clearSelection')}</option>
              {availableHubs.map((h) => (
                <option key={h.hubId} value={h.hubId}>
                  {lang === 'en' ? h.nameEn : h.nameAr}
                </option>
              ))}
            </SearchableSelect>
          </div>
        )}

        {stop.logisticsHubId &&
          (catalogs?.geography.logisticsHubAccessPoints ?? []).some(
            (ap) => ap.hubId === stop.logisticsHubId,
          ) && (
            <div>
              <label
                htmlFor={`${uid}-access-point`}
                className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
              >
                {t('loads:editor.locations.accessPointField')}
              </label>
              <SearchableSelect
                emptyPrompt={t('loads:editor.locations.accessPointField')}
                id={`${uid}-access-point`}
                name={`stop-${stopIndex}-accessPointId`}
                disabled={readOnly}
                value={stop.logisticsHubAccessPointId ?? ''}
                onValueChange={(selectedValue) => {
                  const apId = selectedValue || null;
                  const ap = apId
                    ? catalogs?.geography.logisticsHubAccessPoints?.find(
                        (item) => item.accessPointId === apId,
                      )
                    : null;
                  onChange({
                    ...stop,
                    logisticsHubAccessPointId: apId,
                    ...(ap
                      ? {
                          latitude: ap.latitude,
                          longitude: ap.longitude,
                          coordinatePrecision: 'ExactPin',
                        }
                      : {}),
                  });
                }}
                className="shipper-input px-3 text-[13.5px]"
              >
                <option value="">{t('common:select.clearSelection')}</option>
                {(catalogs?.geography.logisticsHubAccessPoints ?? [])
                  .filter((ap) => ap.hubId === stop.logisticsHubId)
                  .map((ap) => (
                    <option key={ap.accessPointId} value={ap.accessPointId}>
                      {(lang === 'en' ? ap.nameEn : ap.nameAr) +
                        (ap.isPrimary
                          ? ` (${t('loads:editor.locations.accessPointPrimary')})`
                          : '')}
                    </option>
                  ))}
              </SearchableSelect>
            </div>
          )}
      </div>

      {(!readOnly || Boolean(stop.customCityName)) && (
        <div className="space-y-1.5">
          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                if (stop.cityId && !showCustomCity) {
                  onToggleCustomCity();
                }
                setSuggestModalTarget('City');
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-primary-text hover:underline"
            >
              <AppIcon name="plus" size="xs" />
              <span>
                {stop.customCityName
                  ? t('loads:editor.locations.customCityEditBtn')
                  : t('loads:editor.locations.customCityToggle')}
              </span>
            </button>
          )}
          {!stop.cityId && Boolean(stop.customCityName) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-info-border bg-info-soft px-3 py-2 text-[12.5px]">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-info-strong">
                    {t('loads:editor.locations.customCityField')}: {stop.customCityName}
                  </p>
                  {stop.citySuggestionSent && (
                    <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10.5px] font-bold text-success-strong">
                      {t('loads:editor.locations.suggestModalSentBadge')}
                    </span>
                  )}
                </div>
                {cityLandmark && (
                  <p className="text-[11.5px] text-ink-secondary">
                    {t('loads:editor.locations.suggestModalLandmarkLabel')}: {cityLandmark}
                  </p>
                )}
                <p className="text-[11.5px] text-ink-muted">
                  {cityLat !== null && cityLng !== null
                    ? t('loads:editor.locations.suggestModalPublicPinAttached')
                    : t('loads:editor.locations.suggestModalNoPinPrivacy')}
                </p>
                {!hasPrivatePin && (
                  <p className="text-[11.5px] font-semibold text-warning-strong">
                    {t('loads:editor.locations.customCityNeedsPinForPublish')}
                  </p>
                )}
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setSuggestModalTarget('City')}
                  className="cursor-pointer rounded-[8px] border border-line bg-surface px-2.5 py-1 text-[11.5px] font-bold text-ink hover:bg-surface-subtle"
                >
                  {t('common:actions.edit')}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {canSuggestDistrict && !stop.districtId && (!readOnly || Boolean(stop.customDistrictName)) && (
        <div className="space-y-1.5">
          {!readOnly && (
            <button
              type="button"
              onClick={() => setSuggestModalTarget('District')}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-semibold text-primary-text hover:underline"
            >
              <AppIcon name="plus" size="xs" />
              <span>
                {stop.customDistrictName
                  ? t('loads:editor.locations.customDistrictEditBtn')
                  : t('loads:editor.locations.customDistrictToggle')}
              </span>
            </button>
          )}
          {Boolean(stop.customDistrictName) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-info-border bg-info-soft px-3 py-2 text-[12.5px]">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-info-strong">
                    {t('loads:editor.locations.customDistrictField')}: {stop.customDistrictName}
                  </p>
                  {stop.districtSuggestionSent && (
                    <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10.5px] font-bold text-success-strong">
                      {t('loads:editor.locations.suggestModalSentBadge')}
                    </span>
                  )}
                </div>
                {districtLandmark && (
                  <p className="text-[11.5px] text-ink-secondary">
                    {t('loads:editor.locations.suggestModalLandmarkLabel')}: {districtLandmark}
                  </p>
                )}
                <p className="text-[11.5px] text-ink-muted">
                  {districtLat !== null && districtLng !== null
                    ? t('loads:editor.locations.suggestModalPublicPinAttached')
                    : t('loads:editor.locations.suggestModalNoPinPrivacy')}
                </p>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setSuggestModalTarget('District')}
                  className="cursor-pointer rounded-[8px] border border-line bg-surface px-2.5 py-1 text-[11.5px] font-bold text-ink hover:bg-surface-subtle"
                >
                  {t('common:actions.edit')}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {suggestModalTarget && (
        <SuggestCustomLocationModal
          open={true}
          targetLevel={suggestModalTarget}
          countryLabel={activeCountryLabel}
          regionLabel={activeRegionLabel}
          cityLabel={suggestModalTarget === 'District' ? activeCityLabel : null}
          initialName={
            suggestModalTarget === 'City'
              ? (stop.customCityName ?? '')
              : (stop.customDistrictName ?? '')
          }
          initialLandmark={
            suggestModalTarget === 'City' ? (cityLandmark ?? '') : (districtLandmark ?? '')
          }
          initialLatitude={suggestModalTarget === 'City' ? cityLat : districtLat}
          initialLongitude={suggestModalTarget === 'City' ? cityLng : districtLng}
          alreadySent={
            suggestModalTarget === 'City'
              ? Boolean(stop.citySuggestionSent)
              : Boolean(stop.districtSuggestionSent)
          }
          onClose={() => setSuggestModalTarget(null)}
          onSendNow={
            effectiveCountryId && stop.regionId
              ? async (val) => {
                  const existingId =
                    suggestModalTarget === 'City'
                      ? stop.citySuggestionRequestId
                      : stop.districtSuggestionRequestId;
                  const existingName =
                    suggestModalTarget === 'City'
                      ? stop.customCityName
                      : stop.customDistrictName;
                  const reqId = resolveStableRequestId(
                    suggestModalTarget,
                    val.name,
                    existingId,
                    existingName,
                  );
                  const isSameName = normalizeSuggestionScopeName(val.name) === normalizeSuggestionScopeName(existingName);
                  const districtParentChanged =
                    suggestModalTarget === 'City' &&
                    (!isSameName || Boolean(stop.cityId));

                  // Persist stable request ID BEFORE network call so retries reuse the same idempotency key.
                  if (suggestModalTarget === 'City') {
                    onChange({
                      ...stop,
                      cityId: null,
                      districtId: null,
                      customCityName: val.name,
                      citySuggestionLandmark: val.landmark || null,
                      citySuggestionLatitude: val.latitude,
                      citySuggestionLongitude: val.longitude,
                      citySuggestionRequestId: reqId,
                      citySuggestionSent: isSameName && !stop.cityId ? Boolean(stop.citySuggestionSent) : false,
                      ...(districtParentChanged
                        ? {
                            ...CLEAR_DISTRICT_SUGGESTION_PATCH,
                            publicSuggestionLandmark: null,
                            publicSuggestionLatitude: null,
                            publicSuggestionLongitude: null,
                          }
                        : {}),
                    });
                  } else {
                    const existingScope = existingId ? scopeByRequestIdRef.current.get(existingId) : undefined;
                    const sameExistingScope = !existingScope || existingScope === buildSuggestionScopeKey({
                      stopIndex,
                      countryId: effectiveCountryId,
                      regionId: stop.regionId,
                      target: 'District',
                      name: val.name,
                      parentCityId: stop.cityId,
                      pendingParentCityName: stop.customCityName,
                    });
                    onChange({
                      ...stop,
                      districtId: null,
                      customDistrictName: val.name,
                      districtSuggestionLandmark: val.landmark || null,
                      districtSuggestionLatitude: val.latitude,
                      districtSuggestionLongitude: val.longitude,
                      districtSuggestionRequestId: reqId,
                      districtSuggestionSent: isSameName && sameExistingScope ? Boolean(stop.districtSuggestionSent) : false,
                    });
                  }

                  await submitPublicLocationSuggestion({
                    countryId: effectiveCountryId,
                    parentRegionId: stop.regionId,
                    parentCityId:
                      suggestModalTarget === 'District' ? stop.cityId : null,
                    targetLevel: suggestModalTarget,
                    enteredName: val.name,
                    sampleLatitude: val.latitude,
                    sampleLongitude: val.longitude,
                    pendingParentCityName:
                      suggestModalTarget === 'District' && !stop.cityId
                        ? stop.customCityName
                        : null,
                    sampleLandmark: val.landmark || null,
                    clientRequestId: reqId,
                  });
                  if (suggestModalTarget === 'City') {
                    onChange({
                      ...stop,
                      cityId: null,
                      districtId: null,
                      customCityName: val.name,
                      citySuggestionLandmark: val.landmark || null,
                      citySuggestionLatitude: val.latitude,
                      citySuggestionLongitude: val.longitude,
                      citySuggestionRequestId: reqId,
                      citySuggestionSent: true,
                      ...(districtParentChanged
                        ? {
                            ...CLEAR_DISTRICT_SUGGESTION_PATCH,
                            publicSuggestionLandmark: null,
                            publicSuggestionLatitude: null,
                            publicSuggestionLongitude: null,
                            suggestPublicLocation: false,
                          }
                        : {
                            suggestPublicLocation: Boolean(
                              stop.customDistrictName && !stop.districtSuggestionSent,
                            ),
                          }),
                    });
                  } else {
                    onChange({
                      ...stop,
                      districtId: null,
                      customDistrictName: val.name,
                      districtSuggestionLandmark: val.landmark || null,
                      districtSuggestionLatitude: val.latitude,
                      districtSuggestionLongitude: val.longitude,
                      districtSuggestionRequestId: reqId,
                      districtSuggestionSent: true,
                      suggestPublicLocation: Boolean(stop.customCityName && !stop.citySuggestionSent),
                    });
                  }
                }
              : undefined
          }
          onSave={(val) => {
            if (suggestModalTarget === 'City') {
              const isSameName = normalizeSuggestionScopeName(val.name) === normalizeSuggestionScopeName(stop.customCityName);
              const districtParentChanged = !isSameName || Boolean(stop.cityId);
              const reqId = resolveStableRequestId(
                'City',
                val.name,
                stop.citySuggestionRequestId,
                stop.customCityName,
              );
              const sent = val.sentImmediately ? true : (isSameName && !stop.cityId ? Boolean(stop.citySuggestionSent) : false);
              onChange({
                ...stop,
                cityId: null,
                districtId: null,
                customCityName: val.name,
                citySuggestionLandmark: val.landmark || null,
                citySuggestionLatitude: val.latitude,
                citySuggestionLongitude: val.longitude,
                citySuggestionRequestId: reqId,
                citySuggestionSent: sent,
                ...(districtParentChanged
                  ? {
                      ...CLEAR_DISTRICT_SUGGESTION_PATCH,
                      publicSuggestionLandmark: null,
                      publicSuggestionLatitude: null,
                      publicSuggestionLongitude: null,
                      suggestPublicLocation: !sent,
                    }
                  : {
                      suggestPublicLocation:
                        !sent || Boolean(stop.customDistrictName && !stop.districtSuggestionSent),
                    }),
              });
            } else {
              const isSameName = normalizeSuggestionScopeName(val.name) === normalizeSuggestionScopeName(stop.customDistrictName);
              const reqId = resolveStableRequestId(
                'District',
                val.name,
                stop.districtSuggestionRequestId,
                stop.customDistrictName,
              );
              const sent = val.sentImmediately
                ? true
                : (isSameName && reqId === stop.districtSuggestionRequestId ? Boolean(stop.districtSuggestionSent) : false);
              onChange({
                ...stop,
                districtId: null,
                customDistrictName: val.name,
                districtSuggestionLandmark: val.landmark || null,
                districtSuggestionLatitude: val.latitude,
                districtSuggestionLongitude: val.longitude,
                districtSuggestionRequestId: reqId,
                districtSuggestionSent: sent,
                suggestPublicLocation: !sent || Boolean(stop.customCityName && !stop.citySuggestionSent),
              });
            }
          }}
          onClear={() => {
            if (suggestModalTarget === 'City') {
              const noParentCityRemains = !stop.cityId;
              onChange({
                ...stop,
                customCityName: null,
                citySuggestionLandmark: null,
                citySuggestionLatitude: null,
                citySuggestionLongitude: null,
                citySuggestionRequestId: null,
                citySuggestionSent: false,
                ...(noParentCityRemains
                  ? {
                      ...CLEAR_DISTRICT_SUGGESTION_PATCH,
                      suggestPublicLocation: false,
                      publicSuggestionLandmark: null,
                      publicSuggestionLatitude: null,
                      publicSuggestionLongitude: null,
                    }
                  : {
                      suggestPublicLocation: Boolean(stop.customDistrictName && !stop.districtSuggestionSent),
                      publicSuggestionLandmark: districtLandmark,
                      publicSuggestionLatitude: districtLat,
                      publicSuggestionLongitude: districtLng,
                    }),
              });
            } else {
              onChange({
                ...stop,
                customDistrictName: null,
                districtSuggestionLandmark: null,
                districtSuggestionLatitude: null,
                districtSuggestionLongitude: null,
                districtSuggestionRequestId: null,
                districtSuggestionSent: false,
                suggestPublicLocation: Boolean(stop.customCityName && !stop.citySuggestionSent),
                publicSuggestionLandmark: cityLandmark,
                publicSuggestionLatitude: cityLat,
                publicSuggestionLongitude: cityLng,
              });
            }
          }}
        />
      )}
    </>
  );
}
