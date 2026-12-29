import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { useAdminTheme } from '../../../shared/theme/themeContext.ts';
import type { LoadStopDto } from '../types/loadsMarketplace.types.ts';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

export interface LoadRouteMapCardProps {
  stops: LoadStopDto[];
  estimatedDistanceKm?: number | null;
}

const OSM_RASTER_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

function createThemeMapStyle(isDark: boolean): maplibregl.StyleSpecification {
  if (!isDark) return OSM_RASTER_STYLE;
  return {
    version: 8,
    sources: {
      cartoDark: {
        type: 'raster',
        tiles: ['https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap © CARTO',
      },
    },
    layers: [
      {
        id: 'carto-dark-tiles',
        type: 'raster',
        source: 'cartoDark',
        minzoom: 0,
        maxzoom: 19,
      },
    ],
  };
}

/**
 * Admin-authorized route map showing Pickup/Stop/Dropoff coordinates.
 * Explicitly flags ExactPin vs PublicAnchor precision for operators.
 * Wraps the MapLibre host in an explicit positioned full-size box to avoid
 * Tailwind v4 @layer utilities vs unlayered maplibre-gl.css 0px collapse.
 */
export function LoadRouteMapCard({ stops, estimatedDistanceKm }: LoadRouteMapCardProps) {
  const { t } = useTranslation(['loadsMarketplace', 'common']);
  const { theme } = useAdminTheme();
  const isDark = theme === 'dark';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const validStops = stops.filter(
    (s) =>
      typeof s.latitude === 'number' &&
      typeof s.longitude === 'number' &&
      Number.isFinite(s.latitude) &&
      Number.isFinite(s.longitude),
  );

  const hasExactPin = validStops.some((s) => s.coordinatePrecision === 'ExactPin');

  useEffect(() => {
    const el = containerRef.current;
    if (!el || validStops.length === 0) return;

    const first = validStops[0]!;
    const map = new maplibregl.Map({
      container: el,
      style: createThemeMapStyle(isDark),
      center: [first.longitude!, first.latitude!],
      zoom: 6,
      attributionControl: { compact: true },
    });

    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');

    map.on('load', () => {
      setMapReady(true);

      if (validStops.length >= 2) {
        const coords = validStops.map((s) => [s.longitude!, s.latitude!] as [number, number]);
        map.addSource('hamoola-admin-route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: coords },
          },
        });
        map.addLayer({
          id: 'hamoola-admin-route-line',
          type: 'line',
          source: 'hamoola-admin-route',
          paint: {
            'line-color': isDark ? '#A78BFA' : '#3B2878',
            'line-width': 3.5,
            'line-dasharray': [2, 1.5],
          },
        });
      }

      const bounds = new maplibregl.LngLatBounds();
      for (const stop of validStops) {
        const isPickup = stop.locationType === 'Pickup';
        const isDropoff = stop.locationType === 'Dropoff';
        const color = isPickup
          ? isDark
            ? '#A78BFA'
            : '#3B2878'
          : isDropoff
            ? isDark
              ? '#FB923C'
              : '#C2610C'
            : isDark
              ? '#FACC15'
              : '#9A6700';

        const markerEl = document.createElement('div');
        markerEl.style.width = '26px';
        markerEl.style.height = '26px';
        markerEl.style.borderRadius = '9999px';
        markerEl.style.backgroundColor = color;
        markerEl.style.border = '3px solid #FFFFFF';
        markerEl.style.boxShadow = '0 2px 8px rgba(0,0,0,0.32)';
        markerEl.style.display = 'flex';
        markerEl.style.alignItems = 'center';
        markerEl.style.justifyContent = 'center';
        markerEl.style.color = '#FFFFFF';
        markerEl.style.fontSize = '11px';
        markerEl.style.fontWeight = '700';
        markerEl.textContent = String(stop.sequenceOrder);

        new maplibregl.Marker({ element: markerEl })
          .setLngLat([stop.longitude!, stop.latitude!])
          .setPopup(
            new maplibregl.Popup({ offset: 16 }).setHTML(
              `<div style="font-family:Cairo,sans-serif;font-size:12px;direction:rtl;color:#11131C"><strong>${stop.label}</strong>${stop.facilityName ? `<br/>${stop.facilityName}` : ''}</div>`,
            ),
          )
          .addTo(map);

        bounds.extend([stop.longitude!, stop.latitude!]);
      }

      if (validStops.length >= 2) {
        map.fitBounds(bounds, { padding: 52, maxZoom: 11, duration: 0 });
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      mapRef.current = null;
      map.remove();
      setMapReady(false);
    };
    // Re-initialize only when theme or stop coordinates change materially.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDark, validStops.map((s) => `${s.loadLocationId}:${s.latitude}:${s.longitude}`).join('|')]);

  return (
    <section className="admin-surface-card overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="icon-chip icon-chip--bronze">
            <AppIcon name="mapPin" size="sm" />
          </span>
          <div>
            <h2 className="text-[15px] font-bold text-ink">
              {t('loadsMarketplace:detail.routeMapTitle')}
            </h2>
            {typeof estimatedDistanceKm === 'number' && estimatedDistanceKm > 0 && (
              <p className="text-[12px] font-medium text-ink-muted">
                {t('loadsMarketplace:detail.estimatedDistance', {
                  km: Math.round(estimatedDistanceKm),
                })}
              </p>
            )}
          </div>
        </div>

        <StatusBadge
          label={
            hasExactPin
              ? t('loadsMarketplace:detail.exactPinAdminOnly')
              : t('loadsMarketplace:detail.publicAnchorApprox')
          }
          tone={hasExactPin ? 'danger' : 'info'}
          showDot
        />
      </div>

      {validStops.length === 0 ? (
        <div className="flex h-[220px] items-center justify-center bg-canvas px-4 text-[13px] font-medium text-ink-muted">
          {t('loadsMarketplace:detail.noCoordinates')}
        </div>
      ) : (
        <div className="relative h-[300px] w-full bg-canvas">
          <div className="absolute inset-0 h-full w-full">
            <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
          </div>
          {!mapReady && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-canvas/80 text-[12.5px] font-semibold text-ink-muted">
              {t('loadsMarketplace:detail.loadingMap')}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
