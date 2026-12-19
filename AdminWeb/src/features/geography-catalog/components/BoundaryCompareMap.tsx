import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { useAdminTheme } from '../../../shared/theme/themeContext.ts';
import type { GeoJsonFeatureCollection } from '../services/geolocationService.ts';
import { buildUnifiedHamoolaStyle, readThemeMapColors } from '../services/mapStyleService.ts';
import type { RevisionCompareGeoJsonDto } from '../types/geography.types.ts';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

export interface BoundaryCompareMapProps {
  compareData: RevisionCompareGeoJsonDto | null;
  loading: boolean;
}

type LayerKey = 'current' | 'draft' | 'added' | 'removed';

interface ParsedFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: Record<string, never>;
    geometry: { type: string; coordinates?: unknown };
  }>;
}

function parseFeatureCollection(raw?: string | null): ParsedFeatureCollection {
  if (!raw) return { type: 'FeatureCollection', features: [] };
  try {
    const geom = JSON.parse(raw) as { type: string; coordinates?: unknown };
    return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: geom }] };
  } catch {
    return { type: 'FeatureCollection', features: [] };
  }
}

function extendBoundsFromCoords(coords: unknown, bounds: maplibregl.LngLatBounds): void {
  if (!Array.isArray(coords) || coords.length === 0) return;
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    bounds.extend([coords[0], coords[1]]);
    return;
  }
  for (const child of coords) extendBoundsFromCoords(child, bounds);
}

/** Interactive 4-overlay comparison map: Current Live vs New Draft + Added & Removed diff areas. */
export function BoundaryCompareMap({ compareData, loading }: BoundaryCompareMapProps) {
  const { t, i18n } = useTranslation(['geography']);
  const { theme } = useAdminTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [visible, setVisible] = useState<Record<LayerKey, boolean>>({
    current: true, draft: true, added: true, removed: true,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let disposed = false;
    let map: MapLibreMap | null = null;

    void buildUnifiedHamoolaStyle({
      lang: i18n.language.startsWith('en') ? 'en' : 'ar',
      isDark: theme === 'dark',
      mode: 'streets',
    }).then((style) => {
      if (disposed || !containerRef.current) return;
      map = new maplibregl.Map({ container: containerRef.current, style, center: [45.0, 15.5], zoom: 5, attributionControl: false });
      mapRef.current = map;

      map.on('load', () => {
        if (!map || disposed) return;
        const c = readThemeMapColors();
        const rootStyles = getComputedStyle(document.documentElement);
        const successFill = rootStyles.getPropertyValue('--admin-success').trim();
        const successLine = rootStyles.getPropertyValue('--admin-success-strong').trim();
        const dangerFill = rootStyles.getPropertyValue('--admin-danger').trim();
        const dangerLine = rootStyles.getPropertyValue('--admin-danger-strong').trim();
        const empty: GeoJsonFeatureCollection = { type: 'FeatureCollection', features: [] };
        const defs: Array<{ key: LayerKey; fill: string; line: string; dash?: number[]; fillOpacity: number }> = [
          { key: 'current', fill: c.primary, line: c.primaryDeep, fillOpacity: 0.14 },
          { key: 'draft', fill: c.copperAccent, line: c.copper, dash: [2, 2], fillOpacity: 0.16 },
          { key: 'added', fill: successFill, line: successLine, fillOpacity: 0.34 },
          { key: 'removed', fill: dangerFill, line: dangerLine, fillOpacity: 0.34 },
        ];
        for (const d of defs) {
          map.addSource(`cmp-${d.key}`, { type: 'geojson', data: empty });
          map.addLayer({ id: `cmp-${d.key}-fill`, type: 'fill', source: `cmp-${d.key}`, paint: { 'fill-color': d.fill, 'fill-opacity': d.fillOpacity } });
          map.addLayer({
            id: `cmp-${d.key}-line`, type: 'line', source: `cmp-${d.key}`,
            paint: { 'line-color': d.line, 'line-width': 2.2, ...(d.dash ? { 'line-dasharray': d.dash } : {}) },
          });
        }
      });
    });

    return () => {
      disposed = true;
      map?.remove();
      mapRef.current = null;
    };
  }, [theme, i18n.language]);

  const fitCompareBounds = () => {
    const map = mapRef.current;
    if (!map || !compareData) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const raw of [compareData.currentGeoJson, compareData.draftGeoJson]) {
      const fc = parseFeatureCollection(raw);
      for (const f of fc.features) {
        if ('coordinates' in f.geometry) extendBoundsFromCoords(f.geometry.coordinates, bounds);
      }
    }
    if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 36, duration: 500, maxZoom: 12 });
  };

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !compareData || !map.isStyleLoaded()) return;
    const payload: Record<LayerKey, string | null | undefined> = {
      current: compareData.currentGeoJson,
      draft: compareData.draftGeoJson,
      added: compareData.addedGeoJson,
      removed: compareData.removedGeoJson,
    };
    (Object.keys(payload) as LayerKey[]).forEach((k) => {
      const src = map.getSource(`cmp-${k}`) as GeoJSONSource | undefined;
      if (src) src.setData(parseFeatureCollection(payload[k]) as GeoJsonFeatureCollection);
      const vis = visible[k] ? 'visible' : 'none';
      if (map.getLayer(`cmp-${k}-fill`)) map.setLayoutProperty(`cmp-${k}-fill`, 'visibility', vis);
      if (map.getLayer(`cmp-${k}-line`)) map.setLayoutProperty(`cmp-${k}-line`, 'visibility', vis);
    });
    fitCompareBounds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compareData, visible]);

  const toggle = (k: LayerKey) => setVisible((prev) => ({ ...prev, [k]: !prev[k] }));

  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle px-4 py-3">
        <span className="text-[14px] font-bold text-ink">{t('geography:mapsCenter.compareTitle')}</span>
        <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold">
          {([
            ['current', t('geography:mapsCenter.layerCurrent'), 'border-primary text-primary-text'],
            ['draft', t('geography:mapsCenter.layerDraft'), 'border-copper-accent text-copper'],
            ['added', t('geography:mapsCenter.layerAdded'), 'border-success text-success-strong'],
            ['removed', t('geography:mapsCenter.layerRemoved'), 'border-danger text-danger-strong'],
          ] as Array<[LayerKey, string, string]>).map(([k, label, cls]) => (
            <button key={k} type="button" onClick={() => toggle(k)}
              className={`cursor-pointer rounded-full border px-2.5 py-1 transition-opacity ${cls} ${visible[k] ? 'opacity-100' : 'opacity-40'}`}>
              {label}
            </button>
          ))}
          {compareData && (
            <button type="button" onClick={fitCompareBounds}
              className="cursor-pointer rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-ink-secondary hover:border-primary">
              {t('geography:mapsCenter.fitViewBtn')}
            </button>
          )}
        </div>
      </div>

      <div className="relative h-[340px] w-full bg-surface-subtle">
        <div ref={containerRef} className="h-full w-full" />
        {!compareData && !loading && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-surface/65 px-6 text-center text-[13.5px] font-semibold text-ink-muted">
            {t('geography:mapsCenter.comparePlaceholder')}
          </div>
        )}
      </div>
    </div>
  );
}
