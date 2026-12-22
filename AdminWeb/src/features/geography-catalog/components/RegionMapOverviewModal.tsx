import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { geographyApi } from '../api/geographyApi.ts';
import { isValidLatLng } from '../services/geolocationService.ts';
import type {
  AnyGeographyRow,
  CityDto,
  CountryDto,
  DistrictDto,
  GeographyLevel,
  LogisticsHubDto,
  RegionDto,
} from '../types/geography.types.ts';
import { InteractiveGeofenceMap } from './InteractiveGeofenceMap.tsx';
import type { GeofenceOverviewItem } from './MapViewportCanvas.tsx';

export interface BoundaryOverviewTarget {
  id: string;
  scope: 'country' | 'region';
  label: string;
  hasBoundary: boolean;
}

export interface RegionMapOverviewModalProps {
  open: boolean;
  mode: 'all' | 'single';
  level: GeographyLevel;
  scopeLabel: string;
  countryId?: string;
  regionId?: string;
  countryIso2?: string;
  selectedRow?: AnyGeographyRow | null;
  parentCityFallback?: CityDto | null;
  allBoundaryTargets?: BoundaryOverviewTarget[];
  items: GeofenceOverviewItem[];
  onClose: () => void;
  onSelectItemToEdit: (id: string) => void;
  onEditCurrentRow?: (row: AnyGeographyRow) => void;
}

/**
 * Unified Read-Only Map Preview Modal supporting both per-row View actions (Country, Governorate,
 * District, City, Local Unit, Logistics Hub) and View-All-on-Map across every hierarchy level.
 */
export function RegionMapOverviewModal({
  open,
  mode,
  level,
  scopeLabel,
  countryId,
  regionId,
  countryIso2,
  selectedRow = null,
  parentCityFallback = null,
  allBoundaryTargets = [],
  items,
  onClose,
  onSelectItemToEdit,
  onEditCurrentRow,
}: RegionMapOverviewModalProps) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const isEn = i18n.language.startsWith('en');
  const [boundaryState, setBoundaryState] = useState<{
    key: string;
    geoJson: string | null;
    extraItems: GeofenceOverviewItem[];
  } | null>(null);

  const singleCountry = mode === 'single' && level === 'countries' ? (selectedRow as CountryDto | null) : null;
  const singleRegion = mode === 'single' && level === 'regions' ? (selectedRow as RegionDto | null) : null;
  const singleCity = mode === 'single' && level === 'cities' ? (selectedRow as CityDto | null) : null;
  const singleDistrict = mode === 'single' && level === 'districts' ? (selectedRow as DistrictDto | null) : null;
  const singleHub = mode === 'single' && level === 'logistics-hubs' ? (selectedRow as LogisticsHubDto | null) : null;

  const isBoundaryCollectionMode =
    mode === 'all' && (level === 'countries' || level === 'regions') && allBoundaryTargets.length > 0;

  const requestKey = useMemo(() => {
    if (!open) return '';
    if (isBoundaryCollectionMode) {
      return `multi:${level}:${allBoundaryTargets.map((x) => x.id).join(',')}`;
    }
    if (singleCountry) return `country:${singleCountry.countryId}`;
    if (singleRegion) return `region-with-children:${singleRegion.regionId}`;
    const bgRegion = singleCity?.regionId ?? singleHub?.regionId ?? regionId;
    if (bgRegion) return `region:${bgRegion}`;
    if (countryId) return `country:${countryId}`;
    return '';
  }, [allBoundaryTargets, countryId, isBoundaryCollectionMode, level, open, regionId, singleCity?.regionId, singleCountry, singleHub?.regionId, singleRegion]);

  useEffect(() => {
    if (!open || !requestKey) return;
    const ctrl = new AbortController();

    const load = async () => {
      if (isBoundaryCollectionMode) {
        const boundedTargets = allBoundaryTargets.filter((x) => x.hasBoundary);
        const results = await Promise.all(
          boundedTargets.map(async (target) => {
            const res = await geographyApi
              .getBoundaryGeoJson(target.scope, target.id, ctrl.signal)
              .catch(() => null);
            if (!res?.geoJsonGeometry) return null;
            try {
              const geometry = JSON.parse(res.geoJsonGeometry) as unknown;
              return { type: 'Feature', properties: { id: target.id, label: target.label }, geometry };
            } catch {
              return null;
            }
          }),
        );
        if (ctrl.signal.aborted) return;
        const features = results.filter((f): f is NonNullable<typeof f> => f !== null);
        setBoundaryState({
          key: requestKey,
          geoJson: features.length > 0 ? JSON.stringify({ type: 'FeatureCollection', features }) : null,
          extraItems: [],
        });
        return;
      }

      if (singleRegion) {
        const [boundaryRes, regCities, regHubs] = await Promise.all([
          geographyApi.getBoundaryGeoJson('region', singleRegion.regionId, ctrl.signal).catch(() => null),
          geographyApi.listCities(singleRegion.regionId).catch(() => []),
          geographyApi.listLogisticsHubs(singleRegion.regionId).catch(() => []),
        ]);
        if (ctrl.signal.aborted) return;
        const childPoints: GeofenceOverviewItem[] = [
          ...regCities
            .filter((c) => !c.isOtherOption)
            .map((c) => ({
              id: c.cityId,
              nameAr: c.nameAr,
              nameEn: c.nameEn,
              lat: c.centerLatitude,
              lng: c.centerLongitude,
              radiusKm: c.geofenceRadiusKm,
            })),
          ...regHubs.map((h) => ({
            id: h.hubId,
            nameAr: h.nameAr,
            nameEn: h.nameEn,
            lat: h.centerLatitude,
            lng: h.centerLongitude,
            radiusKm: h.geofenceRadiusKm,
          })),
        ];
        setBoundaryState({
          key: requestKey,
          geoJson: boundaryRes?.geoJsonGeometry ?? null,
          extraItems: childPoints,
        });
        return;
      }

      const singleTargetLevel = singleCountry
        ? 'country'
        : singleCity?.regionId || singleHub?.regionId || regionId
          ? 'region'
          : countryId
            ? 'country'
            : null;
      const singleTargetId =
        singleCountry?.countryId ?? singleCity?.regionId ?? singleHub?.regionId ?? regionId ?? countryId ?? null;

      if (!singleTargetLevel || !singleTargetId) return;
      const res = await geographyApi
        .getBoundaryGeoJson(singleTargetLevel, singleTargetId, ctrl.signal)
        .catch(() => null);
      if (ctrl.signal.aborted) return;
      setBoundaryState({
        key: requestKey,
        geoJson: res?.geoJsonGeometry ?? null,
        extraItems: [],
      });
    };

    void load();
    return () => ctrl.abort();
  }, [allBoundaryTargets, countryId, isBoundaryCollectionMode, open, regionId, requestKey, singleCity?.regionId, singleCountry, singleHub?.regionId, singleRegion]);

  const activeBoundaryGeoJson =
    requestKey && boundaryState?.key === requestKey ? boundaryState.geoJson : null;
  const pointLat =
    singleCity?.centerLatitude ??
    singleHub?.centerLatitude ??
    singleDistrict?.centerLatitude ??
    (singleDistrict ? parentCityFallback?.centerLatitude ?? null : null);
  const pointLng =
    singleCity?.centerLongitude ??
    singleHub?.centerLongitude ??
    singleDistrict?.centerLongitude ??
    (singleDistrict ? parentCityFallback?.centerLongitude ?? null : null);
  const pointRadius =
    singleCity?.geofenceRadiusKm ??
    singleHub?.geofenceRadiusKm ??
    singleDistrict?.geofenceRadiusKm ??
    (singleDistrict ? parentCityFallback?.geofenceRadiusKm ?? 6 : null);

  const effectiveItems = useMemo(() => {
    const loadedChildren =
      requestKey && boundaryState?.key === requestKey ? boundaryState.extraItems : [];
    const src = singleRegion ? loadedChildren : mode === 'all' && !isBoundaryCollectionMode ? items : [];
    return src.filter((item) => isValidLatLng(item.lat, item.lng));
  }, [boundaryState, isBoundaryCollectionMode, items, mode, requestKey, singleRegion]);

  const firstPoint = effectiveItems[0] ?? null;
  const selectedName = selectedRow ? (isEn ? selectedRow.nameEn : selectedRow.nameAr) : scopeLabel;
  const missingSingleBoundary =
    Boolean(singleCountry && singleCountry.boundaryQuality === 'None') ||
    Boolean(singleRegion && singleRegion.boundaryQuality === 'None');

  return (
    <CenteredModal
      open={open}
      title={
        mode === 'single'
          ? t('geography:inspector.viewSingleTitle', { name: selectedName })
          : t('geography:inspector.overviewModalTitle', { scope: scopeLabel })
      }
      subtitle={
        mode === 'single'
          ? t('geography:inspector.viewSingleSubtitle')
          : t('geography:inspector.overviewModalSubtitle')
      }
      closeAriaLabel={t('geography:drawer.closeAria')}
      size="xl"
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {mode === 'single' && selectedRow && onEditCurrentRow && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditCurrentRow(selectedRow);
              }}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-primary-border bg-primary-soft/60 px-4 text-[13.5px] font-bold text-primary-text hover:bg-primary-soft"
            >
              <AppIcon name="edit" size="xs" />
              <span>{t('common:actions.edit')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink hover:border-ink-faint"
          >
            {t('common:actions.close')}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {missingSingleBoundary && (
          <p className="rounded-[10px] border border-warning-border bg-notice-soft px-3 py-2 text-[12px] font-semibold text-notice-strong">
            {t('geography:inspector.noBoundaryAvailable')}
          </p>
        )}

        <InteractiveGeofenceMap
          readOnly={true}
          countryIso2={singleCountry?.isoAlpha2 ?? countryIso2}
          boundaryGeoJson={activeBoundaryGeoJson}
          overviewItems={effectiveItems}
          overviewCenter={
            firstPoint ? [firstPoint.lng!, firstPoint.lat!] : undefined
          }
          latitude={mode === 'single' ? pointLat : null}
          longitude={mode === 'single' ? pointLng : null}
          radiusKm={mode === 'single' ? pointRadius : null}
          heightClassName="h-[420px]"
          showSearch={true}
          showRadiusSlider={false}
          allowFullscreen={true}
          onSelectOverviewItem={(id) => {
            onClose();
            onSelectItemToEdit(id);
          }}
          onChangeCoords={() => undefined}
        />

        {isBoundaryCollectionMode && allBoundaryTargets.length > 0 && (
          <div className="flex max-h-28 flex-wrap items-center gap-2 overflow-y-auto pt-1">
            {allBoundaryTargets.map((target) => (
              <button
                key={target.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectItemToEdit(target.id);
                }}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] font-bold text-ink hover:border-primary hover:text-primary-text"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    target.hasBoundary ? 'bg-primary' : 'bg-ink-faint'
                  }`}
                />
                <span>{target.label}</span>
              </button>
            ))}
          </div>
        )}

        {!isBoundaryCollectionMode && effectiveItems.length > 0 && (
          <div className="flex max-h-28 flex-wrap items-center gap-2 overflow-y-auto pt-1">
            {effectiveItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onClose();
                  onSelectItemToEdit(item.id);
                }}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] font-bold text-ink hover:border-primary hover:text-primary-text"
              >
                <span className="h-2 w-2 rounded-full bg-copper-accent" />
                <span>{isEn ? item.nameEn : item.nameAr}</span>
                {item.radiusKm !== null && (
                  <span dir="ltr" className="font-mono text-[11px] text-ink-muted tabular-nums">
                    ({item.radiusKm} {t('geography:inspector.kmUnit')})
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </CenteredModal>
  );
}
