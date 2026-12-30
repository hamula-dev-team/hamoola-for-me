import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AttributionControl,
  LngLatBounds,
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, FeatureCollection, LineString, Point, Polygon } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerTheme } from '../../../shared/theme/themeContext.ts';
import { resolvePartnerMapStyle } from '../services/partnerMapStyleService.ts';
import type { PartnerCatalogBundle } from '../types/catalogs.types.ts';
import type { MarketplaceLoadSummaryDto } from '../types/marketplace.types.ts';
import type { UiLang } from '../utils/marketplaceFormatting.ts';

setWorkerUrl(maplibreWorkerUrl);

export interface MapViewportBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

interface MarketplaceMapViewProps {
  items: MarketplaceLoadSummaryDto[];
  catalogs: PartnerCatalogBundle | null;
  lang: UiLang;
  activeLoadId: string | null;
  heroMode?: boolean;
  onSelectLoadId: (cycleId: string | null) => void;
  onSearchThisArea?: (bounds: MapViewportBounds) => void;
  hasActiveBbox?: boolean;
  onClearBbox?: () => void;
}

interface MapFeatureProperties {
  publishingCycleId: string;
  publicLoadNumber: string;
  endpointKind: 'origin' | 'destination';
  anchorSource: string;
  endpoint: string;
}

const SOURCE_ID = 'marketplace-endpoints';
const CLUSTERS_LAYER_ID = 'marketplace-clusters';
const CLUSTER_COUNT_LAYER_ID = 'marketplace-cluster-count';
const POINTS_LAYER_ID = 'marketplace-endpoint-points';
const ROUTE_ARC_SOURCE_ID = 'marketplace-active-arc';
const ROUTE_ARC_LAYER_ID = 'marketplace-active-arc-line';
const RING_SOURCE_ID = 'marketplace-privacy-ring';
const RING_FILL_LAYER_ID = 'marketplace-privacy-ring-fill';
const RING_LINE_LAYER_ID = 'marketplace-privacy-ring-line';
const DEFAULT_CENTER: [number, number] = [44.2, 15.35];

function buildCirclePolygon(lat: number, lng: number, radiusKm: number): Feature<Polygon> {
  const steps = 40;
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

function resolveEndpointCoords(
  load: MarketplaceLoadSummaryDto,
  side: 'origin' | 'destination',
  cities: Map<string, { centerLatitude: number; centerLongitude: number }>,
  hubs: Map<string, { centerLatitude: number; centerLongitude: number }>,
): { lat: number; lng: number; source: string } | null {
  const isPrivate =
    side === 'origin' ? load.originIsPrivateLocation : load.destinationIsPrivateLocation;
  if (isPrivate) return null;

  const anchor = side === 'origin' ? load.originPublicAnchor : load.destinationPublicAnchor;
  if (anchor && Number.isFinite(anchor.lat) && Number.isFinite(anchor.lng)) {
    return { lat: anchor.lat, lng: anchor.lng, source: anchor.source };
  }

  const hubId = side === 'origin' ? load.originLogisticsHubId : load.destinationLogisticsHubId;
  const cityId = side === 'origin' ? load.originCityId : load.destinationCityId;
  const hub = hubId ? hubs.get(hubId) : undefined;
  const city = cityId ? cities.get(cityId) : undefined;
  const point = hub ?? city;
  if (!point || !Number.isFinite(point.centerLatitude) || !Number.isFinite(point.centerLongitude)) {
    return null;
  }
  return {
    lat: point.centerLatitude,
    lng: point.centerLongitude,
    source: hub ? 'VerifiedLogisticsHub' : 'VerifiedCity',
  };
}

export function MarketplaceMapView({
  items,
  catalogs,
  lang,
  activeLoadId,
  heroMode = true,
  onSelectLoadId,
  onSearchThisArea,
  hasActiveBbox = false,
  onClearBbox,
}: MarketplaceMapViewProps) {
  const { t } = useTranslation('marketplace');
  const { isDark } = usePartnerTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const activeIdRef = useRef<string | null>(activeLoadId);
  const initialFitDoneRef = useRef(false);
  const userMovedRef = useRef(false);

  const [mapStatus, setMapStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [mapRetry, setMapRetry] = useState(0);
  const [areaDirty, setAreaDirty] = useState(false);

  const citiesMap = useMemo(
    () => new Map((catalogs?.cities ?? []).map((city) => [city.cityId, city])),
    [catalogs],
  );
  const hubsMap = useMemo(
    () => new Map((catalogs?.logisticsHubs ?? []).map((hub) => [hub.hubId, hub])),
    [catalogs],
  );

  const featureCollection = useMemo<FeatureCollection<Point, MapFeatureProperties>>(() => {
    const features: Feature<Point, MapFeatureProperties>[] = [];
    for (const load of items) {
      const origin = resolveEndpointCoords(load, 'origin', citiesMap, hubsMap);
      const dest = resolveEndpointCoords(load, 'destination', citiesMap, hubsMap);
      const originName = lang === 'en' ? load.originDisplayEn : load.originDisplayAr;
      const destName = lang === 'en' ? load.destinationDisplayEn : load.destinationDisplayAr;

      if (origin) {
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [origin.lng, origin.lat] },
          properties: {
            publishingCycleId: load.publishingCycleId,
            publicLoadNumber: load.publicLoadNumber,
            endpointKind: 'origin',
            anchorSource: origin.source,
            endpoint: `${t('search.card.originLabel')}: ${originName}`,
          },
        });
      }
      if (dest) {
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [dest.lng, dest.lat] },
          properties: {
            publishingCycleId: load.publishingCycleId,
            publicLoadNumber: load.publicLoadNumber,
            endpointKind: 'destination',
            anchorSource: dest.source,
            endpoint: `${t('search.card.destinationLabel')}: ${destName}`,
          },
        });
      }
    }
    return { type: 'FeatureCollection', features };
  }, [citiesMap, hubsMap, items, lang, t]);

  const dataRef = useRef(featureCollection);
  useEffect(() => {
    dataRef.current = featureCollection;
  }, [featureCollection]);

  // Build active route dashed arc & privacy ring GeoJSON for hovered/selected load.
  const activeOverlays = useMemo(() => {
    const load = activeLoadId
      ? items.find((i) => i.publishingCycleId === activeLoadId) ?? null
      : null;
    const emptyLine: FeatureCollection<LineString> = { type: 'FeatureCollection', features: [] };
    const emptyPoly: FeatureCollection<Polygon> = { type: 'FeatureCollection', features: [] };
    if (!load) return { lines: emptyLine, rings: emptyPoly };

    const origin = resolveEndpointCoords(load, 'origin', citiesMap, hubsMap);
    const dest = resolveEndpointCoords(load, 'destination', citiesMap, hubsMap);
    const rings: Feature<Polygon>[] = [];
    if (origin) {
      rings.push(buildCirclePolygon(origin.lat, origin.lng, origin.source === 'VerifiedLogisticsHub' ? 4 : 10));
    }
    if (dest) {
      rings.push(buildCirclePolygon(dest.lat, dest.lng, dest.source === 'VerifiedLogisticsHub' ? 4 : 10));
    }
    const lines: Feature<LineString>[] =
      origin && dest
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'LineString',
                coordinates: [
                  [origin.lng, origin.lat],
                  [dest.lng, dest.lat],
                ],
              },
            },
          ]
        : [];
    return {
      lines: { type: 'FeatureCollection' as const, features: lines },
      rings: { type: 'FeatureCollection' as const, features: rings },
    };
  }, [activeLoadId, citiesMap, hubsMap, items]);

  const activeOverlaysRef = useRef(activeOverlays);
  useEffect(() => {
    activeOverlaysRef.current = activeOverlays;
  }, [activeOverlays]);

  // Effect 1: Mount MapLibre once per theme/retry.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    const styleAbort = new AbortController();
    setMapStatus('loading');
    initialFitDoneRef.current = false;

    let mapInstance: MapLibreMap | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let loadTimeout = 0;

    void resolvePartnerMapStyle(isDark, styleAbort.signal).then((style) => {
      if (cancelled || !containerRef.current) return;

      const rootStyle = getComputedStyle(document.documentElement);
      const primaryColor = rootStyle.getPropertyValue('--color-primary').trim() || '#0F766E';
      const copperColor = rootStyle.getPropertyValue('--color-copper').trim() || '#C26A2B';
      const onAccentColor = rootStyle.getPropertyValue('--color-on-accent').trim() || '#FFFFFF';
      const inkColor = rootStyle.getPropertyValue('--color-ink').trim() || '#0F172A';

      const map = new MapLibreMap({
        container: containerRef.current,
        style,
        center: DEFAULT_CENTER,
        zoom: 5.7,
        cooperativeGestures: !heroMode,
        attributionControl: false,
      });
      mapInstance = map;
      mapRef.current = map;
      const openEdge = lang === 'ar' ? 'bottom-left' : 'bottom-right';
      map.addControl(new AttributionControl({ compact: true }), openEdge);
      map.addControl(new NavigationControl({ showCompass: false }), openEdge);

      map.on('styleimagemissing', (ev) => {
        if (!map.hasImage(ev.id)) {
          map.addImage(ev.id, { width: 1, height: 1, data: new Uint8Array(4) });
        }
      });

      resizeObserver = new ResizeObserver(() => map.resize());
      resizeObserver.observe(containerRef.current);

      loadTimeout = window.setTimeout(() => {
        if (!cancelled && !map.isStyleLoaded()) setMapStatus('failed');
      }, 12000);

      map.once('style.load', () => {
        if (cancelled) return;
        window.clearTimeout(loadTimeout);
        setMapStatus('ready');
        map.resize();
      });

      map.on('error', () => {
        if (!cancelled && !map.isStyleLoaded()) setMapStatus('failed');
      });

      // Mark dirty only after user manually drags/zooms (not programmatic fitBounds).
      map.on('dragstart', () => {
        userMovedRef.current = true;
      });
      map.on('zoomstart', (ev) => {
        if (ev.originalEvent) userMovedRef.current = true;
      });
      map.on('moveend', () => {
        if (userMovedRef.current && onSearchThisArea) {
          setAreaDirty(true);
        }
      });

      const hasVectorGlyphs = typeof style.glyphs === 'string' && style.glyphs.length > 0;

      map.on('load', () => {
        if (cancelled) return;

        // Privacy radius ring layer (under points)
        map.addSource(RING_SOURCE_ID, { type: 'geojson', data: activeOverlaysRef.current.rings });
        map.addLayer({
          id: RING_FILL_LAYER_ID,
          type: 'fill',
          source: RING_SOURCE_ID,
          paint: { 'fill-color': primaryColor, 'fill-opacity': 0.14 },
        });
        map.addLayer({
          id: RING_LINE_LAYER_ID,
          type: 'line',
          source: RING_SOURCE_ID,
          paint: {
            'line-color': primaryColor,
            'line-width': 2,
            'line-dasharray': [3, 2],
            'line-opacity': 0.8,
          },
        });

        // Route arc dashed line layer
        map.addSource(ROUTE_ARC_SOURCE_ID, { type: 'geojson', data: activeOverlaysRef.current.lines });
        map.addLayer({
          id: ROUTE_ARC_LAYER_ID,
          type: 'line',
          source: ROUTE_ARC_SOURCE_ID,
          paint: {
            'line-color': copperColor,
            'line-width': 2.75,
            'line-dasharray': [2, 2],
            'line-opacity': 0.9,
          },
        });

        // Clustered public load endpoints
        map.addSource(SOURCE_ID, {
          type: 'geojson',
          data: dataRef.current,
          cluster: true,
          clusterRadius: 42,
          clusterMaxZoom: 12,
        });

        map.addLayer({
          id: CLUSTERS_LAYER_ID,
          type: 'circle',
          source: SOURCE_ID,
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': primaryColor,
            'circle-stroke-color': onAccentColor,
            'circle-stroke-width': 2,
            'circle-radius': ['step', ['get', 'point_count'], 18, 8, 22, 25, 26],
          },
        });

        if (hasVectorGlyphs) {
          map.addLayer({
            id: CLUSTER_COUNT_LAYER_ID,
            type: 'symbol',
            source: SOURCE_ID,
            filter: ['has', 'point_count'],
            layout: {
              'text-field': ['get', 'point_count_abbreviated'],
              'text-font': ['Noto Sans Bold'],
              'text-size': 12,
            },
            paint: { 'text-color': onAccentColor },
          });
        }

        map.addLayer({
          id: POINTS_LAYER_ID,
          type: 'circle',
          source: SOURCE_ID,
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': [
              'case',
              ['==', ['get', 'publishingCycleId'], activeIdRef.current ?? ''],
              inkColor,
              ['==', ['get', 'endpointKind'], 'destination'],
              copperColor,
              primaryColor,
            ],
            'circle-stroke-color': onAccentColor,
            'circle-stroke-width': 2.5,
            'circle-radius': [
              'case',
              ['==', ['get', 'publishingCycleId'], activeIdRef.current ?? ''],
              11,
              8.5,
            ],
          },
        });

        if (!initialFitDoneRef.current && dataRef.current.features.length > 0 && !hasActiveBbox) {
          fitFeaturesToBounds(map, dataRef.current);
          initialFitDoneRef.current = true;
        }

        map.on('click', CLUSTERS_LAYER_ID, (event) => {
          const feature = map.queryRenderedFeatures(event.point, {
            layers: [CLUSTERS_LAYER_ID],
          })[0];
          const clusterId = feature?.properties?.cluster_id;
          const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
          if (typeof clusterId === 'number' && source) {
            void source.getClusterExpansionZoom(clusterId).then((zoom) => {
              const point = (feature.geometry as Point).coordinates;
              map.easeTo({ center: [point[0], point[1]], zoom });
            });
          }
        });

        map.on('click', POINTS_LAYER_ID, (event) => {
          const feature = map.queryRenderedFeatures(event.point, {
            layers: [POINTS_LAYER_ID],
          })[0];
          const properties = feature?.properties as MapFeatureProperties | undefined;
          if (!properties) return;
          onSelectLoadId(properties.publishingCycleId);
        });

        for (const layerId of [CLUSTERS_LAYER_ID, POINTS_LAYER_ID]) {
          map.on('mouseenter', layerId, () => {
            map.getCanvas().style.cursor = 'pointer';
          });
          map.on('mouseleave', layerId, () => {
            map.getCanvas().style.cursor = '';
          });
        }
      });
    });

    return () => {
      cancelled = true;
      styleAbort.abort();
      window.clearTimeout(loadTimeout);
      resizeObserver?.disconnect();
      mapInstance?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroMode, isDark, mapRetry]);

  // Effect 2: Sync points GeoJSON when search results update.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    if (source) {
      source.setData(featureCollection);
      if (!initialFitDoneRef.current && !hasActiveBbox && featureCollection.features.length > 0) {
        fitFeaturesToBounds(map, featureCollection);
        initialFitDoneRef.current = true;
      }
    }
  }, [featureCollection, hasActiveBbox]);

  // Effect 3: Sync active hover/selection ring, dashed route arc & marker emphasis.
  useEffect(() => {
    activeIdRef.current = activeLoadId;
    const map = mapRef.current;
    if (!map) return;

    const ringSource = map.getSource(RING_SOURCE_ID) as GeoJSONSource | undefined;
    if (ringSource) ringSource.setData(activeOverlays.rings);
    const arcSource = map.getSource(ROUTE_ARC_SOURCE_ID) as GeoJSONSource | undefined;
    if (arcSource) arcSource.setData(activeOverlays.lines);

    if (!map.getLayer(POINTS_LAYER_ID)) return;
    const rootStyle = getComputedStyle(document.documentElement);
    const primaryColor = rootStyle.getPropertyValue('--color-primary').trim() || '#0F766E';
    const copperColor = rootStyle.getPropertyValue('--color-copper').trim() || '#C26A2B';
    const inkColor = rootStyle.getPropertyValue('--color-ink').trim() || '#0F172A';

    map.setPaintProperty(POINTS_LAYER_ID, 'circle-color', [
      'case',
      ['==', ['get', 'publishingCycleId'], activeLoadId ?? ''],
      inkColor,
      ['==', ['get', 'endpointKind'], 'destination'],
      copperColor,
      primaryColor,
    ]);
    map.setPaintProperty(POINTS_LAYER_ID, 'circle-radius', [
      'case',
      ['==', ['get', 'publishingCycleId'], activeLoadId ?? ''],
      11,
      8.5,
    ]);
  }, [activeLoadId, activeOverlays, isDark]);

  const handleSearchAreaClick = () => {
    const map = mapRef.current;
    if (!map || !onSearchThisArea) return;
    const b = map.getBounds();
    userMovedRef.current = false;
    setAreaDirty(false);
    onSearchThisArea({
      minLat: Number(b.getSouth().toFixed(4)),
      maxLat: Number(b.getNorth().toFixed(4)),
      minLng: Number(b.getWest().toFixed(4)),
      maxLng: Number(b.getEast().toFixed(4)),
    });
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-surface-subtle"
      aria-label={t('search.map.ariaLabel')}
    >
      {/* Wrapper isolates Tailwind v4 @layer absolute from unlayered maplibre-gl.css position:relative */}
      <div className="absolute inset-0 h-full w-full">
        <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      </div>

      {/* Explicit "Search this area" floating trigger on user pan/zoom */}
      {onSearchThisArea && (areaDirty || hasActiveBbox) && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-10 flex items-center justify-center gap-2 px-3 sm:top-20">
          {areaDirty && (
            <button
              type="button"
              onClick={handleSearchAreaClick}
              className="partner-btn-press pointer-events-auto inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-primary bg-primary px-4 text-[12.5px] font-bold text-on-accent shadow-lg hover:bg-primary-hover"
            >
              <AppIcon name="search" size="xs" />
              <span>{t('search.mapFirst.searchThisArea')}</span>
            </button>
          )}
          {hasActiveBbox && onClearBbox && (
            <button
              type="button"
              onClick={() => {
                setAreaDirty(false);
                onClearBbox();
              }}
              className="partner-btn-press pointer-events-auto inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-full border border-line bg-surface/95 px-3 text-[12px] font-bold text-ink shadow-md backdrop-blur-xs hover:border-danger"
            >
              <AppIcon name="close" size="xs" />
              <span>{t('search.mapFirst.clearArea')}</span>
            </button>
          )}
        </div>
      )}

      {/* Calm legend + privacy badge placed beside zoom controls on open map edge */}
      <div className="pointer-events-none absolute bottom-3 end-14 z-10 hidden flex-wrap items-center gap-2.5 rounded-full border border-line bg-surface/94 px-3 py-1.5 text-[11px] font-semibold text-ink-secondary shadow-sm backdrop-blur-xs sm:flex">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
          {t('search.card.originLabel')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-copper" aria-hidden="true" />
          {t('search.card.destinationLabel')}
        </span>
        <span className="inline-flex items-center gap-1 text-ink-muted">
          <AppIcon name="pinLocked" size="xs" />
          {t('search.mapFirst.approxBadge')}
        </span>
      </div>

      {mapStatus !== 'ready' && (
        <div
          className="absolute inset-x-3 bottom-14 z-20 mx-auto flex max-w-md items-center justify-between gap-3 rounded-[12px] border border-line bg-surface/95 px-3.5 py-2.5 shadow-md"
          role={mapStatus === 'failed' ? 'alert' : 'status'}
        >
          <p className="text-[12.5px] font-semibold text-ink-secondary">
            {t(mapStatus === 'failed' ? 'search.map.loadError' : 'search.map.loading')}
          </p>
          {mapStatus === 'failed' && (
            <button
              type="button"
              onClick={() => {
                setMapStatus('loading');
                setMapRetry((value) => value + 1);
              }}
              className="partner-btn-press min-h-[34px] shrink-0 cursor-pointer rounded-[8px] bg-primary px-3 text-[12px] font-bold text-on-accent"
            >
              {t('search.map.retry')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function fitFeaturesToBounds(
  map: MapLibreMap,
  collection: FeatureCollection<Point, MapFeatureProperties>,
): void {
  if (collection.features.length === 0) return;
  if (collection.features.length === 1) {
    const [lng, lat] = collection.features[0].geometry.coordinates;
    map.easeTo({ center: [lng, lat], zoom: 7, duration: 350 });
    return;
  }
  const bounds = new LngLatBounds();
  for (const feature of collection.features) {
    bounds.extend(feature.geometry.coordinates as [number, number]);
  }
  map.fitBounds(bounds, {
    padding: { top: 112, bottom: 72, left: 64, right: 64 },
    maxZoom: 9,
    duration: 350,
  });
}
