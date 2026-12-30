import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type MapMouseEvent,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { usePartnerTheme } from '../../../shared/theme/themeContext.ts';
import {
  buildOsmFallbackStyle,
  resolvePartnerMapStyle,
} from '../../marketplace/services/partnerMapStyleService.ts';

setWorkerUrl(maplibreWorkerUrl);

const DEFAULT_YEMEN_CENTER: [number, number] = [44.2066, 15.3694];

interface OutboundStopMapCanvasProps {
  latitude: number | null;
  longitude: number | null;
  centerHint?: [number, number] | null;
  onPick: (lat: number, lng: number) => void;
  heightClassName?: string;
}

function OutboundStopMapCanvas({
  latitude,
  longitude,
  centerHint,
  onPick,
  heightClassName = 'h-[210px]',
}: OutboundStopMapCanvasProps) {
  const { isDark } = usePartnerTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const onPickRef = useRef(onPick);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!containerRef.current) return;
    const initialCenter: [number, number] =
      latitude != null && longitude != null
        ? [longitude, latitude]
        : centerHint ?? DEFAULT_YEMEN_CENTER;
    const initialZoom = latitude != null && longitude != null ? 13 : centerHint ? 11 : 6.2;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: buildOsmFallbackStyle(isDark),
      center: initialCenter,
      zoom: initialZoom,
      attributionControl: false,
    });
    map.addControl(new NavigationControl({ showCompass: false }), 'top-left');
    mapRef.current = map;

    const styleAbort = new AbortController();
    void resolvePartnerMapStyle(isDark, styleAbort.signal).then((style) => {
      if (!styleAbort.signal.aborted && mapRef.current === map) {
        map.setStyle(style);
      }
    });

    const handleClick = (e: MapMouseEvent) => {
      const nextLat = Number(e.lngLat.lat.toFixed(6));
      const nextLng = Number(e.lngLat.lng.toFixed(6));
      onPickRef.current(nextLat, nextLng);
    };
    map.on('click', handleClick);

    return () => {
      styleAbort.abort();
      map.off('click', handleClick);
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [isDark]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (latitude != null && longitude != null) {
      if (!markerRef.current) {
        markerRef.current = new Marker({ color: '#0F766E' })
          .setLngLat([longitude, latitude])
          .addTo(map);
      } else {
        markerRef.current.setLngLat([longitude, latitude]);
      }
      map.easeTo({ center: [longitude, latitude], zoom: Math.max(map.getZoom(), 12.5), duration: 400 });
    } else {
      markerRef.current?.remove();
      markerRef.current = null;
      if (centerHint) {
        map.easeTo({ center: centerHint, zoom: 11, duration: 400 });
      }
    }
  }, [latitude, longitude, centerHint]);

  return (
    <div className={`relative w-full overflow-hidden rounded-[12px] border border-line ${heightClassName}`}>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}

export interface OutboundStopMapPickerProps {
  label: string;
  latitude: number | null;
  longitude: number | null;
  centerHint?: [number, number] | null;
  lang: 'ar' | 'en';
  onPick: (lat: number, lng: number) => void;
}

export function OutboundStopMapPicker({
  label,
  latitude,
  longitude,
  centerHint,
  lang,
  onPick,
}: OutboundStopMapPickerProps) {
  const { t } = useTranslation('outboundLoads');
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-ink-secondary">
          {latitude != null && longitude != null ? (
            <span className="inline-flex items-center gap-1.5 text-success-strong">
              <AppIcon name="mapPin" size="xs" />
              <span>{t('editor.pinSelected')}</span>
              <span dir="ltr" className="font-mono text-[11px] tabular-nums text-ink-muted">
                ({latitude.toFixed(4)}, {longitude.toFixed(4)})
              </span>
            </span>
          ) : (
            t('editor.pinUnset')
          )}
        </span>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 text-[11.5px] font-bold text-primary-text hover:border-primary"
        >
          <AppIcon name="mapPin" size="xs" />
          <span>{t('editor.openFullscreenMap')}</span>
        </button>
      </div>

      <OutboundStopMapCanvas
        latitude={latitude}
        longitude={longitude}
        centerHint={centerHint}
        onPick={onPick}
        heightClassName="h-[200px]"
      />

      <CenteredModal
        open={expanded}
        onClose={() => setExpanded(false)}
        title={`${t('editor.mapModalTitle')} — ${label}`}
        size="lg"
        closeAriaLabel={lang === 'ar' ? 'إغلاق' : 'Close'}
      >
        <div className="space-y-4">
          <OutboundStopMapCanvas
            latitude={latitude}
            longitude={longitude}
            centerHint={centerHint}
            onPick={onPick}
            heightClassName="h-[460px]"
          />
          <div className="flex items-center justify-between gap-3">
            <span dir="ltr" className="font-mono text-[12px] tabular-nums text-ink-secondary">
              {latitude != null && longitude != null
                ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
                : '—'}
            </span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="min-h-[38px] cursor-pointer rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
            >
              {t('editor.mapModalConfirm')}
            </button>
          </div>
        </div>
      </CenteredModal>
    </div>
  );
}
