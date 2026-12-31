import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { LocalDraftStopPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type {
  ShipperCatalogBundle,
  SyncCityItem,
  SyncLogisticsHubItem,
  SyncRegionItem,
} from '../types/loads.types.ts';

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
  const [showCustomDistrict, setShowCustomDistrict] = useState(
    Boolean(stop.customDistrictName),
  );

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
                regionId: firstL1?.regionId ?? '',
                cityId: null,
                logisticsHubId: null,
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
                regionId: selectedValue,
                cityId: null,
                logisticsHubId: null,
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
                  regionId: selectedValue || currentL1RegionId,
                  cityId: null,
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
                onChange({ ...stop, cityId: null });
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
        <div>
          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                if (stop.cityId) {
                  onChange({
                    ...stop,
                    cityId: null,
                    districtId: null,
                    customDistrictName: null,
                  });
                  if (!showCustomCity) onToggleCustomCity();
                  return;
                }
                onToggleCustomCity();
              }}
              className="mb-1.5 cursor-pointer text-[12px] font-semibold text-primary-text hover:underline"
            >
              {!stop.cityId && showCustomCity
                ? t('loads:editor.locations.customCityHide')
                : t('loads:editor.locations.customCityToggle')}
            </button>
          )}
          {!stop.cityId && (showCustomCity || Boolean(stop.customCityName)) && (
            <div className="space-y-1">
              <label
                htmlFor={`${uid}-custom-city`}
                className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
              >
                {t('loads:editor.locations.customCityField')}
              </label>
              <input
                id={`${uid}-custom-city`}
                name={`stop-${stopIndex}-customCityName`}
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
              <p className="text-[11.5px] text-ink-muted">
                {t('loads:editor.locations.customCityReviewHint')}
              </p>
            </div>
          )}
        </div>
      )}

      {stop.cityId && !stop.districtId && (!readOnly || Boolean(stop.customDistrictName)) && (
        <div>
          {!readOnly && (
            <button
              type="button"
              onClick={() => setShowCustomDistrict((prev) => !prev)}
              className="mb-1.5 cursor-pointer text-[12px] font-semibold text-primary-text hover:underline"
            >
              {showCustomDistrict
                ? t('loads:editor.locations.customDistrictHide')
                : t('loads:editor.locations.customDistrictToggle')}
            </button>
          )}
          {(showCustomDistrict || Boolean(stop.customDistrictName)) && (
            <div className="space-y-1">
              <label
                htmlFor={`${uid}-custom-district`}
                className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
              >
                {t('loads:editor.locations.customDistrictField')}
              </label>
              <input
                id={`${uid}-custom-district`}
                name={`stop-${stopIndex}-customDistrictName`}
                type="text"
                disabled={readOnly}
                value={stop.customDistrictName ?? ''}
                onChange={(e) =>
                  onChange({
                    ...stop,
                    customDistrictName: e.target.value || null,
                  })
                }
                placeholder={t('loads:editor.locations.customDistrictPlaceholder')}
                className="shipper-input px-3 text-[13.5px]"
              />
              <p className="text-[11.5px] text-ink-muted">
                {t('loads:editor.locations.customDistrictReviewHint')}
              </p>
            </div>
          )}
        </div>
      )}
    </>
  );
}
