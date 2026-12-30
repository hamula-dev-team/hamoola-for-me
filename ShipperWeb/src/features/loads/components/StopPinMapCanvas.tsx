import { type ReactNode, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  type GeoJSONSource,
  type MapMouseEvent,
} from 'maplibre-gl';
import type { Feature, FeatureCollection, Polygon } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useShipperTheme } from '../../../shared/theme/themeContext.ts';
import {
  buildShipperMapStyle,
  type ShipperMapStyleMode,
} from '../services/shipperMapStyleService.ts';

export interface PublicAnchorPreview {
  latitude: number;
  longitude: number;
  radiusKm?: number;
  label: string;
}

export interface StopPinMapCanvasProps {
  latitude: number | null;
  longitude: number | null;
  publicAnchor?: PublicAnchorPreview | null;
  readOnly?: boolean;
  mapStyleMode: ShipperMapStyleMode;
  onChangeStyleMode: (nextMode: ShipperMapStyleMode) => void;
  onPickPin: (lat: number, lng: number) => void;
  onOpenFullscreen?: () => void;
  onLocateMe?: () => void;
  locating?: boolean;
  heightClassName?: string;
  topOverlay?: ReactNode;
}

const DEFAULT_CENTER: [number, number] = [44.2066, 15.3694];
const RING_SOURCE_ID = 'shipper-public-privacy-ring';
const RING_FILL_LAYER_ID = 'shipper-public-privacy-ring-fill';
const RING_LINE_LAYER_ID = 'shipper-public-privacy-ring-line';

function buildCirclePolygon(
  lat: number,
  lng: number,
  radiusKm: number,
): Feature<Polygon> {
  const steps = 48;
  const coords: [number, number][] = [];
  const earthKm = 6371;
  const latRad = (lat * Math.PI) / 180;
  const dLat = (radiusKm / earthKm) * (180 / Math.PI);
  const dLng = (radiusKm / (earthKm * Math.max(0.2, Math.cos(latRad)))) * (180 / Math.PI);
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * 2 * Math.PI;
    coords.push([lng + dLng * Math.cos(theta), lat + dLat * Math.sin(theta)]);
  }
  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'Polygon', coordinates: [coords] },
  };
}

/**
 * Interactive MapLibre pin-drop canvas supporting Streets/Satellite toggle,
 * public privacy ring preview, floating top search overlay, and Fullscreen trigger.
 */
export function StopPinMapCanvas({
  latitude,
  longitude,
  publicAnchor = null,
  readOnly = false,
  mapStyleMode,
  onChangeStyleMode,
  onPickPin,
  onOpenFullscreen,
  onLocateMe,
  locating = false,
  heightClassName = 'h-[340px] sm:h-[400px]',
  topOverlay,
}: StopPinMapCanvasProps) {
  const { isDark } = useShipperTheme();
  const { t } = useTranslation('loads');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const publicAnchorRef = useRef<PublicAnchorPreview | null>(publicAnchor);
  const appliedStyleKeyRef = useRef<string>(`${mapStyleMode}:${isDark ? '1' : '0'}`);
  const onPickRef = useRef(onPickPin);

  useEffect(() => {
    onPickRef.current = onPickPin;
  }, [onPickPin]);

  useEffect(() => {
    publicAnchorRef.current = publicAnchor;
  }, [publicAnchor]);

  const syncPrivacyRing = (map: MapLibreMap, fromStyleLoad = false) => {
    const anchor = publicAnchorRef.current;
    const data: FeatureCollection<Polygon> = {
      type: 'FeatureCollection',
      features: anchor
        ? [buildCirclePolygon(anchor.latitude, anchor.longitude, anchor.radiusKm ?? 8)]
        : [],
    };
    try {
      const existing = map.getSource(RING_SOURCE_ID) as GeoJSONSource | undefined;
      if (existing) {
        existing.setData(data);
        return;
      }
      if (!fromStyleLoad && !map.isStyleLoaded()) return;

      const ringColor =
        getComputedStyle(document.documentElement)
          .getPropertyValue('--shipper-primary')
          .trim() || '#0F766E';
      map.addSource(RING_SOURCE_ID, { type: 'geojson', data });
      map.addLayer({
        id: RING_FILL_LAYER_ID,
        type: 'fill',
        source: RING_SOURCE_ID,
        paint: {
          'fill-color': ringColor,
          'fill-opacity': 0.14,
        },
      });
      map.addLayer({
        id: RING_LINE_LAYER_ID,
        type: 'line',
        source: RING_SOURCE_ID,
        paint: {
          'line-color': ringColor,
          'line-width': 2.25,
          'line-dasharray': [3, 2],
          'line-opacity': 0.85,
        },
      });
    } catch {
      // Style may still be transitioning; the next style.load / idle tick will attach the ring.
    }
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const initialCenter: [number, number] =
      latitude !== null && longitude !== null
        ? [longitude, latitude]
        : DEFAULT_CENTER;

    appliedStyleKeyRef.current = `${mapStyleMode}:${isDark ? '1' : '0'}`;

    const map = new MapLibreMap({
      container: el,
      style: buildShipperMapStyle(mapStyleMode, isDark),
      center: initialCenter,
      zoom: latitude !== null && longitude !== null ? 11 : 6,
      attributionControl: false,
    });

    map.addControl(
      new NavigationControl({ showCompass: false }),
      'bottom-left',
    );

    map.on('style.load', () => {
      syncPrivacyRing(map, true);
    });
    map.on('idle', () => {
      if (publicAnchorRef.current && !map.getSource(RING_SOURCE_ID)) {
        syncPrivacyRing(map, true);
      }
    });

    if (!readOnly) {
      map.on('click', (evt: MapMouseEvent) => {
        const nextLat = Number(evt.lngLat.lat.toFixed(6));
        const nextLng = Number(evt.lngLat.lng.toFixed(6));
        onPickRef.current(nextLat, nextLng);
      });
    }

    mapRef.current = map;

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Mount map instance once; style and marker updates sync through dedicated effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const nextKey = `${mapStyleMode}:${isDark ? '1' : '0'}`;
    if (appliedStyleKeyRef.current === nextKey) return;
    appliedStyleKeyRef.current = nextKey;
    map.setStyle(buildShipperMapStyle(mapStyleMode, isDark), { diff: false });
  }, [isDark, mapStyleMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    syncPrivacyRing(map);
  }, [publicAnchor, mapStyleMode, isDark]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (latitude === null || longitude === null) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    const pos: [number, number] = [longitude, latitude];
    const markerColor =
      getComputedStyle(document.documentElement)
        .getPropertyValue('--shipper-primary')
        .trim() || '#0F766E';
    if (!markerRef.current) {
      const marker = new Marker({
        color: markerColor,
        draggable: !readOnly,
      })
        .setLngLat(pos)
        .addTo(map);

      if (!readOnly) {
        marker.on('dragend', () => {
          const next = marker.getLngLat();
          onPickRef.current(
            Number(next.lat.toFixed(6)),
            Number(next.lng.toFixed(6)),
          );
        });
      }
      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat(pos);
      markerRef.current.setDraggable(!readOnly);
    }

    map.easeTo({
      center: pos,
      zoom: Math.max(map.getZoom(), 11),
      duration: 450,
    });
  }, [latitude, longitude, readOnly]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[14px] border border-line-subtle bg-surface-subtle ${heightClassName}`}
    >
      {/* Wrapper isolates Tailwind v4 @layer absolute from unlayered maplibre-gl.css position:relative */}
      <div className="absolute inset-0 h-full w-full">
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      </div>

      {/* Floating Search & Quick-Pick Overlay */}
      {topOverlay && (
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20">
          <div className="pointer-events-auto">{topOverlay}</div>
        </div>
      )}

      {/* Bottom-Right (physical) Map Mode & Actions Toolbar — always opposite bottom-left zoom controls */}
      <div className="pointer-events-none absolute bottom-3 right-3 z-10 flex flex-wrap items-center justify-end gap-2">
        {onLocateMe && !readOnly && (
          <button
            type="button"
            disabled={locating}
            onClick={onLocateMe}
            title={t('editor.locations.locateMeBtn')}
            aria-label={t('editor.locations.locateMeBtn')}
            className="shipper-btn-press pointer-events-auto inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface/95 px-2.5 text-[11.5px] font-bold text-ink shadow-sm backdrop-blur-xs hover:border-primary hover:text-primary-text disabled:opacity-60"
          >
            <AppIcon
              name={locating ? 'refresh' : 'crosshair'}
              size="xs"
              className={locating ? 'animate-spin' : ''}
            />
            <span className="hidden sm:inline">{t('editor.locations.locateMeBtn')}</span>
          </button>
        )}

        <div
          role="group"
          aria-label={t('editor.locations.styleSatellite')}
          className="pointer-events-auto inline-flex items-center rounded-[10px] border border-line bg-surface/95 p-0.5 shadow-sm backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => onChangeStyleMode('streets')}
            className={`cursor-pointer rounded-[8px] px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
              mapStyleMode === 'streets'
                ? 'bg-primary text-on-accent'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {t('editor.locations.styleStreets')}
          </button>
          <button
            type="button"
            onClick={() => onChangeStyleMode('satellite')}
            className={`cursor-pointer rounded-[8px] px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
              mapStyleMode === 'satellite'
                ? 'bg-primary text-on-accent'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {t('editor.locations.styleSatellite')}
          </button>
        </div>

        {onOpenFullscreen && (
          <button
            type="button"
            onClick={onOpenFullscreen}
            title={t('editor.locations.fullscreenBtn')}
            aria-label={t('editor.locations.fullscreenBtn')}
            className="shipper-btn-press pointer-events-auto inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface/95 px-2.5 text-[11.5px] font-bold text-ink shadow-sm backdrop-blur-xs hover:border-primary hover:text-primary-text"
          >
            <AppIcon name="maximize" size="xs" />
            <span className="hidden sm:inline">{t('editor.locations.fullscreenBtn')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
