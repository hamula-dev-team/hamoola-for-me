import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  type MapMouseEvent,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useShipperTheme } from '../../../shared/theme/themeContext.ts';
import {
  buildShipperMapStyle,
  type ShipperMapStyleMode,
} from '../services/shipperMapStyleService.ts';

export interface StopPinMapCanvasProps {
  latitude: number | null;
  longitude: number | null;
  readOnly?: boolean;
  mapStyleMode: ShipperMapStyleMode;
  onChangeStyleMode: (nextMode: ShipperMapStyleMode) => void;
  onPickPin: (lat: number, lng: number) => void;
  onOpenFullscreen?: () => void;
  heightClassName?: string;
}

const DEFAULT_CENTER: [number, number] = [44.2066, 15.3694];

/**
 * Interactive MapLibre pin-drop canvas supporting Streets/Satellite toggle
 * and on-demand Fullscreen mode trigger.
 */
export function StopPinMapCanvas({
  latitude,
  longitude,
  readOnly = false,
  mapStyleMode,
  onChangeStyleMode,
  onPickPin,
  onOpenFullscreen,
  heightClassName = 'h-[240px] sm:h-[260px]',
}: StopPinMapCanvasProps) {
  const { isDark } = useShipperTheme();
  const { t } = useTranslation('loads');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const appliedStyleKeyRef = useRef<string>(`${mapStyleMode}:${isDark ? '1' : '0'}`);
  const onPickRef = useRef(onPickPin);

  useEffect(() => {
    onPickRef.current = onPickPin;
  }, [onPickPin]);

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
      zoom: latitude !== null && longitude !== null ? 13 : 6,
      attributionControl: false,
    });

    map.addControl(
      new NavigationControl({ showCompass: false }),
      'bottom-left',
    );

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

    if (latitude === null || longitude === null) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    const pos: [number, number] = [longitude, latitude];
    const markerColor =
      getComputedStyle(document.documentElement)
        .getPropertyValue('--shipper-primary')
        .trim() || 'var(--shipper-primary)';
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
      className={`relative w-full overflow-hidden rounded-[12px] border border-line-subtle bg-surface-subtle ${heightClassName}`}
    >
      <div ref={containerRef} className="h-full w-full" />

      {/* Top Overlay Toolbar: Streets/Satellite & Fullscreen Toggle */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex items-center justify-between gap-2">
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
            <span>{t('editor.locations.fullscreenBtn')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
