import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LngLatBounds,
  Map as MapLibreMap,
  NavigationControl,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, FeatureCollection, Point } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerTheme } from '../../../shared/theme/themeContext.ts';
import { resolvePartnerMapStyle } from '../services/partnerMapStyleService.ts';
import type { PartnerCatalogBundle } from '../types/catalogs.types.ts';
import type { MarketplaceLoadSummaryDto } from '../types/marketplace.types.ts';
import type { UiLang } from '../utils/marketplaceFormatting.ts';

setWorkerUrl(maplibreWorkerUrl);

interface MarketplaceMapViewProps {
  items: MarketplaceLoadSummaryDto[];
  catalogs: PartnerCatalogBundle | null;
  lang: UiLang;
  page: number;
  onInspect: (load: MarketplaceLoadSummaryDto) => void;
  onBid: (load: MarketplaceLoadSummaryDto) => void;
}

interface MapFeatureProperties {
  publishingCycleId: string;
  publicLoadNumber: string;
  endpointKind: 'origin' | 'destination';
  endpoint: string;
  route: string;
}

const SOURCE_ID = 'marketplace-endpoints';
const CLUSTERS_LAYER_ID = 'marketplace-clusters';
const CLUSTER_COUNT_LAYER_ID = 'marketplace-cluster-count';
const POINTS_LAYER_ID = 'marketplace-endpoint-points';
const DEFAULT_CENTER: [number, number] = [44.2, 15.35];

export function MarketplaceMapView({
  items,
  catalogs,
  lang,
  page,
  onInspect,
  onBid,
}: MarketplaceMapViewProps) {
  const { t } = useTranslation('marketplace');
  const { isDark } = usePartnerTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const dataRef = useRef<FeatureCollection<Point, MapFeatureProperties>>({
    type: 'FeatureCollection',
    features: [],
  });
  const selectedIdRef = useRef<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapStatus, setMapStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [mapRetry, setMapRetry] = useState(0);

  const featureCollection = useMemo<FeatureCollection<Point, MapFeatureProperties>>(() => {
    const cities = new Map((catalogs?.cities ?? []).map((city) => [city.cityId, city]));
    const hubs = new Map((catalogs?.logisticsHubs ?? []).map((hub) => [hub.hubId, hub]));
    const features: Feature<Point, MapFeatureProperties>[] = [];
    const arrow = lang === 'ar' ? '←' : '→';

    for (const load of items) {
      const originName = lang === 'en' ? load.originDisplayEn : load.originDisplayAr;
      const destName = lang === 'en' ? load.destinationDisplayEn : load.destinationDisplayAr;
      const endpoints: Array<{
        kind: 'origin' | 'destination';
        hubId: string | null;
        cityId: string | null;
        label: string;
        display: string;
      }> = [
        {
          kind: 'origin',
          hubId: load.originLogisticsHubId,
          cityId: load.originCityId,
          label: t('search.card.originLabel'),
          display: originName,
        },
        {
          kind: 'destination',
          hubId: load.destinationLogisticsHubId,
          cityId: load.destinationCityId,
          label: t('search.card.destinationLabel'),
          display: destName,
        },
      ];
      for (const endpoint of endpoints) {
        const hub = endpoint.hubId ? hubs.get(endpoint.hubId) : undefined;
        const city = endpoint.cityId ? cities.get(endpoint.cityId) : undefined;
        const point = hub ?? city;
        if (
          !point ||
          !Number.isFinite(point.centerLatitude) ||
          !Number.isFinite(point.centerLongitude)
        ) {
          continue;
        }
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [point.centerLongitude, point.centerLatitude] },
          properties: {
            publishingCycleId: load.publishingCycleId,
            publicLoadNumber: load.publicLoadNumber,
            endpointKind: endpoint.kind,
            endpoint: `${endpoint.label}: ${endpoint.display}`,
            route: `${originName} ${arrow} ${destName}`,
          },
        });
      }
    }
    return { type: 'FeatureCollection', features };
  }, [catalogs, items, lang, t]);

  const hasFeatures = featureCollection.features.length > 0;

  // Effect 1: Initialize MapLibre once per theme/retry — never tears down on filter/selection updates.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !hasFeatures) return;

    let cancelled = false;
    const styleAbort = new AbortController();
    setMapStatus('loading');

    let mapInstance: MapLibreMap | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let loadTimeout = 0;

    void resolvePartnerMapStyle(isDark, styleAbort.signal).then((style) => {
      if (cancelled || !containerRef.current) return;

      const rootStyle = getComputedStyle(document.documentElement);
      const primaryColor = rootStyle.getPropertyValue('--color-primary').trim();
      const copperColor = rootStyle.getPropertyValue('--color-copper').trim();
      const onAccentColor = rootStyle.getPropertyValue('--color-on-accent').trim();
      const inkColor = rootStyle.getPropertyValue('--color-ink').trim();

      const initialFeatures = dataRef.current.features;
      const initialCoords = initialFeatures.map((f) => f.geometry.coordinates);
      const center: [number, number] =
        initialCoords.length > 0
          ? [
              initialCoords.reduce((sum, p) => sum + p[0], 0) / initialCoords.length,
              initialCoords.reduce((sum, p) => sum + p[1], 0) / initialCoords.length,
            ]
          : DEFAULT_CENTER;

      const map = new MapLibreMap({
        container: containerRef.current,
        style,
        center,
        zoom: initialCoords.length <= 1 ? 7 : 5,
        cooperativeGestures: true,
      });
      mapInstance = map;
      mapRef.current = map;
      map.addControl(new NavigationControl({ showCompass: false }), 'top-right');

      // Prevent missing sprite warnings in OpenFreeMap dark mode.
      map.on('styleimagemissing', (ev) => {
        if (!map.hasImage(ev.id)) {
          const emptyPixel = { width: 1, height: 1, data: new Uint8Array(4) };
          map.addImage(ev.id, emptyPixel);
        }
      });

      resizeObserver = new ResizeObserver(() => map.resize());
      resizeObserver.observe(containerRef.current);

      loadTimeout = window.setTimeout(() => {
        if (!cancelled && !map.isStyleLoaded()) {
          setMapStatus('failed');
        }
      }, 12000);

      map.once('style.load', () => {
        if (cancelled) return;
        window.clearTimeout(loadTimeout);
        setMapStatus('ready');
        map.resize();
      });

      map.on('error', () => {
        if (!cancelled && !map.isStyleLoaded()) {
          setMapStatus('failed');
        }
      });

      const hasVectorGlyphs = typeof style.glyphs === 'string' && style.glyphs.length > 0;

      map.on('load', () => {
        if (cancelled) return;
        map.addSource(SOURCE_ID, {
          type: 'geojson',
          data: dataRef.current,
          cluster: true,
          clusterRadius: 42,
          clusterMaxZoom: 13,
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
            'circle-radius': ['step', ['get', 'point_count'], 17, 8, 21, 25, 26],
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
              ['==', ['get', 'publishingCycleId'], selectedIdRef.current ?? ''],
              inkColor,
              ['==', ['get', 'endpointKind'], 'destination'],
              copperColor,
              primaryColor,
            ],
            'circle-stroke-color': onAccentColor,
            'circle-stroke-width': 2.5,
            'circle-radius': [
              'case',
              ['==', ['get', 'publishingCycleId'], selectedIdRef.current ?? ''],
              10,
              8,
            ],
          },
        });

        fitFeaturesToBounds(map, dataRef.current);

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
          setSelectedId(properties.publishingCycleId);
          const content = document.createElement('div');
          const heading = document.createElement('strong');
          heading.textContent = properties.publicLoadNumber;
          const endpoint = document.createElement('p');
          endpoint.textContent = properties.endpoint;
          endpoint.style.margin = '4px 0 0';
          content.append(heading, endpoint);
          const coordinates = (feature.geometry as Point).coordinates;
          new Popup({ closeButton: true, offset: 12 })
            .setDOMContent(content)
            .setLngLat([coordinates[0], coordinates[1]])
            .addTo(map);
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
  }, [hasFeatures, isDark, mapRetry]);

  // Effect 2: Update GeoJSON source & bounds cleanly whenever results change.
  useEffect(() => {
    dataRef.current = featureCollection;
    const map = mapRef.current;
    if (!map) return;
    const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
    if (source) {
      source.setData(featureCollection);
      fitFeaturesToBounds(map, featureCollection);
    }
  }, [featureCollection]);

  // Effect 3: Highlight selected load endpoints without recreating the map.
  useEffect(() => {
    selectedIdRef.current = selectedId;
    const map = mapRef.current;
    if (!map?.getLayer(POINTS_LAYER_ID)) return;
    const rootStyle = getComputedStyle(document.documentElement);
    const primaryColor = rootStyle.getPropertyValue('--color-primary').trim();
    const copperColor = rootStyle.getPropertyValue('--color-copper').trim();
    const inkColor = rootStyle.getPropertyValue('--color-ink').trim();
    map.setPaintProperty(POINTS_LAYER_ID, 'circle-color', [
      'case',
      ['==', ['get', 'publishingCycleId'], selectedId ?? ''],
      inkColor,
      ['==', ['get', 'endpointKind'], 'destination'],
      copperColor,
      primaryColor,
    ]);
    map.setPaintProperty(POINTS_LAYER_ID, 'circle-radius', [
      'case',
      ['==', ['get', 'publishingCycleId'], selectedId ?? ''],
      10,
      8,
    ]);
  }, [selectedId, isDark]);

  const selectedLoad = items.find((load) => load.publishingCycleId === selectedId) ?? null;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line-subtle bg-surface px-3.5 py-3">
        <p className="text-[12.5px] font-semibold text-ink-secondary">
          {t('search.map.pageNote', { page, count: items.length })}
        </p>
        <div className="flex flex-wrap items-center gap-3 text-[11.5px] font-semibold text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
            {t('search.card.originLabel')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-copper" aria-hidden="true" />
            {t('search.card.destinationLabel')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <AppIcon name="pinLocked" size="xs" />
            {t('search.map.approximateNotice')}
          </span>
        </div>
      </div>
      {hasFeatures ? (
        <div
          className="relative h-[360px] w-full overflow-hidden rounded-[16px] border border-line-subtle bg-surface-subtle sm:h-[480px]"
          aria-label={t('search.map.ariaLabel')}
        >
          {/* Wrapper isolates Tailwind v4 @layer absolute from unlayered maplibre-gl.css position:relative */}
          <div className="absolute inset-0 h-full w-full">
            <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
          </div>
          {mapStatus !== 'ready' && (
            <div
              className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface/95 px-3.5 py-3 shadow-sm"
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
                  className="partner-btn-press min-h-[36px] shrink-0 cursor-pointer rounded-[9px] bg-primary px-3 text-[12px] font-bold text-on-accent"
                >
                  {t('search.map.retry')}
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="flex h-[240px] items-center justify-center rounded-[16px] border border-line-subtle bg-surface-subtle px-6 text-center text-[13px] font-semibold text-ink-muted">
          {t('search.map.noPublicCoordinates')}
        </div>
      )}
      {selectedLoad && (
        <div className="partner-surface-card rounded-[14px] border border-primary-border bg-surface p-3.5">
          <p dir="ltr" className="w-fit text-[13px] font-bold text-ink tabular-nums">
            {selectedLoad.publicLoadNumber}
          </p>
          <p className="mt-1 text-[12.5px] text-ink-secondary">
            {lang === 'en' ? selectedLoad.originDisplayEn : selectedLoad.originDisplayAr}{' '}
            {lang === 'ar' ? '←' : '→'}{' '}
            {lang === 'en' ? selectedLoad.destinationDisplayEn : selectedLoad.destinationDisplayAr}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onInspect(selectedLoad)}
              className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[12.5px] font-bold text-primary-text"
            >
              <AppIcon name="fileText" size="xs" />
              {t('search.card.inspectDetails')}
            </button>
            {selectedLoad.pricingMode === 'OpenBidding' && (
              <button
                type="button"
                onClick={() => onBid(selectedLoad)}
                className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent"
              >
                <AppIcon name="coins" size="xs" />
                {t('details.submitBid')}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function fitFeaturesToBounds(
  map: MapLibreMap,
  collection: FeatureCollection<Point, MapFeatureProperties>,
): void {
  if (collection.features.length === 0) return;
  if (collection.features.length === 1) {
    const [lng, lat] = collection.features[0].geometry.coordinates;
    map.easeTo({ center: [lng, lat], zoom: 7, duration: 400 });
    return;
  }
  const bounds = new LngLatBounds();
  for (const feature of collection.features) {
    bounds.extend(feature.geometry.coordinates as [number, number]);
  }
  map.fitBounds(bounds, { padding: 48, maxZoom: 9, duration: 400 });
}
