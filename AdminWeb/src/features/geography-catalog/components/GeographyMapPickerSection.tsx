import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { GeographyFormField } from '../schemas/geographyValidation.ts';
import type { GeocodingCandidate } from '../services/geocodingService.ts';
import { isValidLatLng } from '../services/geolocationService.ts';
import type {
  CityDto,
  CountryDto,
  GeographyLevel,
} from '../types/geography.types.ts';
import type {
  FieldErrorLookup,
  FieldUpdater,
  UnifiedGeoFieldsState,
} from '../utils/geographyFormModel.ts';
import { type GeofenceOverviewItem, InteractiveGeofenceMap } from './InteractiveGeofenceMap.tsx';

export interface GeographyMapPickerSectionProps {
  workspace?: boolean;
  level: 'cities' | 'districts' | 'logistics-hubs';
  isCreate: boolean;
  prefillLat: number | null;
  form: UnifiedGeoFieldsState;
  parentCountry: CountryDto | null;
  parentCity: CityDto | null;
  activeBoundaryGeoJson: string | null;
  overviewItems?: GeofenceOverviewItem[];
  localCatalogCandidates?: GeocodingCandidate[];
  updateField: FieldUpdater;
  clearErrorFor: (field: GeographyFormField) => void;
  errorFor: FieldErrorLookup;
  onChangeMapCoords: (lat: number, lng: number) => void;
  onSelectCandidate: (candidate: GeocodingCandidate) => void;
}

function defaultRadiusForLevel(level: GeographyLevel): number {
  return level === 'cities' ? 15 : level === 'logistics-hubs' ? 8 : 6;
}

/**
 * Interactive GIS Location & Geofence Radius column for CenteredModal City, District, and Logistics Hub forms.
 * Uses strict WGS84 validation before syncing coordinates to MapLibre so manual typing never throws.
 */
export function GeographyMapPickerSection({
  workspace = false,
  level,
  isCreate,
  prefillLat,
  form,
  parentCountry,
  parentCity,
  activeBoundaryGeoJson,
  overviewItems,
  localCatalogCandidates = [],
  updateField,
  clearErrorFor,
  errorFor,
  onChangeMapCoords,
  onSelectCandidate,
}: GeographyMapPickerSectionProps) {
  const { t } = useTranslation('geography');
  const fallbackRadius = defaultRadiusForLevel(level);

  const parsedLat = form.centerLatitude.trim() ? Number(form.centerLatitude) : null;
  const parsedLng = form.centerLongitude.trim() ? Number(form.centerLongitude) : null;
  const hasValidPoint = isValidLatLng(parsedLat, parsedLng);

  const numericRadius =
    form.geofenceRadiusKm.trim() && Number.isFinite(Number(form.geofenceRadiusKm))
      ? Math.min(100, Math.max(1, Number(form.geofenceRadiusKm)))
      : fallbackRadius;

  const radiusError = errorFor('geofenceRadiusKm');

  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-[16px] border border-line-subtle bg-surface-subtle p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AppIcon name="mapPin" size="sm" className="text-primary-text" />
          <span className="text-[13px] font-bold text-ink">{t('inspector.title')}</span>
        </div>
        {(!form.centerLatitude.trim() || !form.centerLongitude.trim()) && (
          <span className="rounded-[999px] bg-notice-soft px-2.5 py-0.5 text-[11px] font-semibold text-notice-strong">
            {t('inspector.noLocationSelected')}
          </span>
        )}
      </div>

      <InteractiveGeofenceMap
        autoLocateOnEmpty={
          !workspace && isCreate && (level === 'cities' || level === 'logistics-hubs') && prefillLat === null
        }
        countryIso2={parentCountry?.isoAlpha2}
        boundaryGeoJson={activeBoundaryGeoJson}
        overviewItems={overviewItems}
        localCatalogCandidates={localCatalogCandidates}
        latitude={hasValidPoint ? parsedLat : null}
        longitude={hasValidPoint ? parsedLng : null}
        radiusKm={
          form.geofenceRadiusKm.trim() && Number.isFinite(Number(form.geofenceRadiusKm))
            ? Number(form.geofenceRadiusKm)
            : null
        }
        overviewCenter={
          level === 'districts' && parentCity
            ? [parentCity.centerLongitude, parentCity.centerLatitude]
            : undefined
        }
        heightClassName={workspace ? 'h-[360px] sm:h-[440px] xl:h-[min(58vh,640px)]' : 'h-[290px] lg:h-[340px]'}
        showSearch={true}
        showRadiusSlider={true}
        allowFullscreen={true}
        onSelectCandidate={onSelectCandidate}
        onChangeCoords={onChangeMapCoords}
        onChangeRadius={(nextRadius) => {
          clearErrorFor('geofenceRadiusKm');
          updateField('geofenceRadiusKm', String(nextRadius));
        }}
      />

      <div className="rounded-[12px] border border-line-subtle bg-surface px-3 py-2.5">
        <div className="flex items-center gap-3">
          <label
            htmlFor="geo-drawer-radius-slider"
            className="shrink-0 text-[12.5px] font-bold text-ink"
          >
            {t('inspector.radius')}:
          </label>
          <input
            id="geo-drawer-radius-slider"
            name="geofenceRadiusSlider"
            type="range"
            min={1}
            max={100}
            step={0.5}
            value={numericRadius}
            onChange={(e) => {
              clearErrorFor('geofenceRadiusKm');
              updateField('geofenceRadiusKm', e.target.value);
            }}
            className="h-2 min-w-0 flex-1 cursor-pointer accent-primary"
          />
          <div
            dir="ltr"
            className="flex w-24 shrink-0 items-center gap-1 rounded-[9px] border border-line bg-surface-subtle px-2 py-1"
          >
            <input
              id="geo-radius"
              name="geofenceRadiusKm"
              type="number"
              step="0.5"
              min="0.5"
              aria-label={t('fields.geofenceRadiusKm')}
              value={form.geofenceRadiusKm}
              onFocus={() => clearErrorFor('geofenceRadiusKm')}
              onChange={(e) => updateField('geofenceRadiusKm', e.target.value)}
              className="w-full min-w-0 bg-transparent text-center font-mono text-[13px] font-bold text-ink tabular-nums outline-none"
            />
            <span className="shrink-0 text-[11.5px] font-bold text-ink-muted">
              {t('inspector.kmUnit')}
            </span>
          </div>
        </div>
        {radiusError && (
          <p role="alert" className="mt-1.5 text-[12px] font-semibold text-danger-strong">
            {radiusError}
          </p>
        )}
      </div>
    </div>
  );
}
