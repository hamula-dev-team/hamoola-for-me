import { type FormEvent, type MouseEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { CityDto, DistrictDto } from '../types/geography.types.ts';

export interface GeofenceInspectorCardProps {
  level: 'cities' | 'districts';
  selectedCity: CityDto | null;
  selectedDistrict: DistrictDto | null;
  parentCity: CityDto | null;
  saving: boolean;
  onSaveCoords: (coords: {
    lat: number;
    lng: number;
    radiusKm: number;
  }) => Promise<void>;
}

/**
 * Interactive GIS center-pin and geofence radius inspector card for Cities & Districts.
 * Falls back cleanly to parent City coordinates when a District has NULL coordinates.
 */
export function GeofenceInspectorCard({
  level,
  selectedCity,
  selectedDistrict,
  parentCity,
  saving,
  onSaveCoords,
}: GeofenceInspectorCardProps) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const isEn = i18n.language.startsWith('en');

  const activeTarget = level === 'cities' ? selectedCity : selectedDistrict;
  const activeKey =
    level === 'cities'
      ? (selectedCity?.cityId ?? 'none-city')
      : (selectedDistrict?.districtId ?? 'none-district');

  if (!activeTarget) {
    return (
      <aside className="rounded-[16px] border border-line-subtle bg-surface p-5">
        <h2 className="text-[16px] font-bold text-ink">
          {t('geography:inspector.title')}
        </h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-muted">
          {t('geography:inspector.selectHint')}
        </p>
      </aside>
    );
  }

  const targetName = isEn ? activeTarget.nameEn : activeTarget.nameAr;

  return (
    <GeofenceInspectorBody
      key={activeKey}
      level={level}
      targetName={targetName}
      selectedCity={selectedCity}
      selectedDistrict={selectedDistrict}
      parentCity={parentCity}
      saving={saving}
      onSaveCoords={onSaveCoords}
    />
  );
}

function GeofenceInspectorBody({
  level,
  targetName,
  selectedCity,
  selectedDistrict,
  parentCity,
  saving,
  onSaveCoords,
}: {
  level: 'cities' | 'districts';
  targetName: string;
  selectedCity: CityDto | null;
  selectedDistrict: DistrictDto | null;
  parentCity: CityDto | null;
  saving: boolean;
  onSaveCoords: (coords: {
    lat: number;
    lng: number;
    radiusKm: number;
  }) => Promise<void>;
}) {
  const { t } = useTranslation(['geography', 'common']);

  const isDistrictMissingCoords =
    level === 'districts' &&
    selectedDistrict !== null &&
    (selectedDistrict.centerLatitude === null ||
      selectedDistrict.centerLongitude === null);

  const initialLat =
    level === 'cities'
      ? (selectedCity?.centerLatitude ?? 15.3694)
      : (selectedDistrict?.centerLatitude ?? parentCity?.centerLatitude ?? 15.3694);
  const initialLng =
    level === 'cities'
      ? (selectedCity?.centerLongitude ?? 44.191)
      : (selectedDistrict?.centerLongitude ?? parentCity?.centerLongitude ?? 44.191);
  const initialRadius =
    level === 'cities'
      ? (selectedCity?.geofenceRadiusKm ?? 25)
      : (selectedDistrict?.geofenceRadiusKm ?? 8);

  const [latInput, setLatInput] = useState(initialLat.toFixed(6));
  const [lngInput, setLngInput] = useState(initialLng.toFixed(6));
  const [radiusInput, setRadiusInput] = useState(String(initialRadius));
  const [zoom, setZoom] = useState(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const numericLat = Number(latInput);
  const numericLng = Number(lngInput);
  const numericRadius = Number(radiusInput);

  const visualRadiusPx = Math.min(
    86,
    Math.max(16, (Number.isFinite(numericRadius) ? numericRadius : 15) * 1.4 * zoom),
  );

  const handleCanvasClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - rect.left) / rect.width - 0.5;
    const dy = (e.clientY - rect.top) / rect.height - 0.5;
    const baseLat = Number.isFinite(numericLat) ? numericLat : initialLat;
    const baseLng = Number.isFinite(numericLng) ? numericLng : initialLng;
    const scale = 0.25 / zoom;
    const nextLat = Math.max(-90, Math.min(90, baseLat - dy * scale));
    const nextLng = Math.max(-180, Math.min(180, baseLng + dx * scale));
    setErrorMsg(null);
    setLatInput(nextLat.toFixed(6));
    setLngInput(nextLng.toFixed(6));
  };

  const handleResetToInitial = () => {
    setErrorMsg(null);
    setLatInput(initialLat.toFixed(6));
    setLngInput(initialLng.toFixed(6));
    setRadiusInput(String(initialRadius));
    setZoom(1);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(numericLat) || numericLat < -90 || numericLat > 90) {
      setErrorMsg(t('geography:validation.latitudeRange'));
      return;
    }
    if (
      !Number.isFinite(numericLng) ||
      numericLng < -180 ||
      numericLng > 180
    ) {
      setErrorMsg(t('geography:validation.longitudeRange'));
      return;
    }
    if (!Number.isFinite(numericRadius) || numericRadius <= 0) {
      setErrorMsg(t('geography:validation.radiusPositive'));
      return;
    }
    setErrorMsg(null);
    await onSaveCoords({
      lat: numericLat,
      lng: numericLng,
      radiusKm: numericRadius,
    });
  };

  return (
    <aside className="rounded-[16px] border border-line-subtle bg-surface p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-bold text-ink">
            {t('geography:inspector.title')}
          </h2>
          <p className="mt-0.5 text-[13px] font-semibold text-primary-text">
            {targetName}
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetToInitial}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[10px] border border-line-subtle bg-surface-subtle px-2.5 text-[12px] font-semibold text-ink-secondary hover:border-primary hover:text-primary-text"
        >
          <AppIcon name="refresh" size="xs" />
          <span>{t('geography:actions.resetMap')}</span>
        </button>
      </div>

      {isDistrictMissingCoords && (
        <div className="mt-3 flex items-start gap-2 rounded-[12px] border border-warning-border bg-notice-soft p-3 text-[12.5px] font-semibold text-notice-strong">
          <AppIcon name="info" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('geography:inspector.parentFallbackNotice')}</span>
        </div>
      )}

      {/* Desaturated light map canvas with interactive center pin + geofence ring */}
      <div
        onClick={handleCanvasClick}
        role="application"
        aria-label={t('geography:inspector.title')}
        className="relative mt-3.5 h-52 w-full cursor-crosshair overflow-hidden rounded-[14px] border border-line-subtle bg-canvas"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--admin-border-subtle) 1px, transparent 1px), linear-gradient(to bottom, var(--admin-border-subtle) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      >
        {/* Subtle desaturated arterial lines */}
        <svg
          viewBox="0 0 320 200"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
          preserveAspectRatio="none"
        >
          <path
            d="M0 120 Q 110 85 160 100 T 320 75"
            stroke="var(--admin-border-default)"
            strokeWidth="3"
            fill="none"
          />
          <path
            d="M110 0 Q 145 95 160 100 T 210 200"
            stroke="var(--admin-border-default)"
            strokeWidth="2.2"
            fill="none"
          />
        </svg>

        {/* Geofence radius ring + center pin */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            style={{
              width: `${visualRadiusPx * 2}px`,
              height: `${visualRadiusPx * 2}px`,
            }}
            className="flex items-center justify-center rounded-full border-2 border-primary/70 bg-primary/12 transition-all duration-150"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-primary text-on-accent shadow-sm">
              <AppIcon name="mapPin" size="sm" />
            </span>
          </div>
        </div>

        {/* Map HUD controls */}
        <div
          className="absolute top-2.5 end-2.5 flex flex-col gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label="+"
            onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] border border-line bg-surface text-[15px] font-bold text-ink hover:border-primary"
          >
            +
          </button>
          <button
            type="button"
            aria-label="-"
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] border border-line bg-surface text-[15px] font-bold text-ink hover:border-primary"
          >
            −
          </button>
        </div>

        <span
          dir="ltr"
          className="pointer-events-none absolute bottom-2.5 start-2.5 rounded-[8px] border border-line-subtle bg-surface/95 px-2.5 py-1 text-[11.5px] font-bold text-ink tabular-nums"
        >
          {Number.isFinite(numericRadius) ? numericRadius : initialRadius}{' '}
          {t('geography:inspector.kmUnit')}
        </span>
      </div>

      <p className="mt-2 text-[11.5px] text-ink-muted">
        {t('geography:inspector.clickMapHint')}
      </p>

      <form
        noValidate
        onSubmit={(e) => void handleSubmit(e)}
        className="mt-4 space-y-3"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="geo-inspector-lat"
              className="block text-[12.5px] font-bold text-ink"
            >
              {t('geography:inspector.latitude')}
            </label>
            <input
              id="geo-inspector-lat"
              name="inspectorLat"
              type="number"
              step="0.000001"
              dir="ltr"
              value={latInput}
              onFocus={() => setErrorMsg(null)}
              onChange={(e) => setLatInput(e.target.value)}
              className="admin-input mt-1 px-3 font-mono text-[13.5px] tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="geo-inspector-lng"
              className="block text-[12.5px] font-bold text-ink"
            >
              {t('geography:inspector.longitude')}
            </label>
            <input
              id="geo-inspector-lng"
              name="inspectorLng"
              type="number"
              step="0.000001"
              dir="ltr"
              value={lngInput}
              onFocus={() => setErrorMsg(null)}
              onChange={(e) => setLngInput(e.target.value)}
              className="admin-input mt-1 px-3 font-mono text-[13.5px] tabular-nums"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="geo-inspector-radius"
            className="block text-[12.5px] font-bold text-ink"
          >
            {t('geography:inspector.radius')}
          </label>
          <div className="relative mt-1">
            <input
              id="geo-inspector-radius"
              name="inspectorRadius"
              type="number"
              step="0.5"
              min="0.5"
              dir="ltr"
              value={radiusInput}
              onFocus={() => setErrorMsg(null)}
              onChange={(e) => setRadiusInput(e.target.value)}
              className="admin-input px-3 pe-12 font-mono text-[14px] font-bold tabular-nums"
            />
            <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-[12px] font-bold text-ink-muted">
              {t('geography:inspector.kmUnit')}
            </span>
          </div>
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="rounded-[10px] border border-danger-border bg-danger-soft px-3 py-2 text-[12.5px] font-semibold text-danger-strong"
          >
            {errorMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-[12px] bg-primary px-4 text-[14px] font-bold text-on-accent transition-colors hover:bg-primary-hover disabled:opacity-60"
        >
          {isDistrictMissingCoords
            ? t('geography:actions.setCenterPoint')
            : t('geography:inspector.saveCoords')}
        </button>
      </form>
    </aside>
  );
}
