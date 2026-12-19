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
}: StopLocationFieldsProps) {
  const { t } = useTranslation(['loads']);

  return (
    <>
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
            name={`stop-${stopIndex}-country`}
            disabled={readOnly}
            value={effectiveCountryId}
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
            name={`stop-${stopIndex}-regionId`}
            data-validation-field={`stop-${stopIndex}-regionId`}
            disabled={readOnly}
            value={currentL1RegionId}
            onChange={(e) => {
              onClearOutsideWarning();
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
              name={`stop-${stopIndex}-subregion`}
              disabled={readOnly}
              value={selectedRegionAdminLevel === 2 ? (selectedRegionId ?? '') : ''}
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
            name={`stop-${stopIndex}-cityId`}
            data-validation-field={`stop-${stopIndex}-cityOrPin`}
            disabled={readOnly || !stop.regionId}
            value={stop.cityId ?? ''}
            onChange={(e) => {
              const nextCityId = e.target.value || null;
              if (nextCityId) {
                onSelectCity(nextCityId);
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
              name={`stop-${stopIndex}-hubId`}
              disabled={readOnly}
              value={stop.logisticsHubId ?? ''}
              onChange={(e) => {
                const nextHub = e.target.value || null;
                if (nextHub) {
                  onSelectHub(nextHub);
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
              onClick={onToggleCustomCity}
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
            </div>
          )}
        </div>
      )}
    </>
  );
}
