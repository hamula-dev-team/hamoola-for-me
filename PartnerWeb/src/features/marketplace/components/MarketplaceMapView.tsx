import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Map as MapLibreMap, NavigationControl, Popup, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { Feature, FeatureCollection, Point } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerTheme } from '../../../shared/theme/themeContext.ts';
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
  endpoint: string;
  route: string;
}

export function MarketplaceMapView({ items, catalogs, lang, page, onInspect, onBid }: MarketplaceMapViewProps) {
  const { t } = useTranslation('marketplace');
  const { isDark } = usePartnerTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapStatus, setMapStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [mapRetry, setMapRetry] = useState(0);

  const featureCollection = useMemo<FeatureCollection<Point, MapFeatureProperties>>(() => {
    const cities = new Map((catalogs?.cities ?? []).map((city) => [city.cityId, city]));
    const hubs = new Map((catalogs?.logisticsHubs ?? []).map((hub) => [hub.hubId, hub]));
    const features: Feature<Point, MapFeatureProperties>[] = [];

    for (const load of items) {
      const endpoints = [
        { id: load.originLogisticsHubId, cityId: load.originCityId, label: t('search.card.originLabel'), display: lang === 'en' ? load.originDisplayEn : load.originDisplayAr },
        { id: load.destinationLogisticsHubId, cityId: load.destinationCityId, label: t('search.card.destinationLabel'), display: lang === 'en' ? load.destinationDisplayEn : load.destinationDisplayAr },
      ];
      for (const endpoint of endpoints) {
        const hub = endpoint.id ? hubs.get(endpoint.id) : undefined;
        const city = endpoint.cityId ? cities.get(endpoint.cityId) : undefined;
        const point = hub ?? city;
        if (!point || !Number.isFinite(point.centerLatitude) || !Number.isFinite(point.centerLongitude)) continue;
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [point.centerLongitude, point.centerLatitude] },
          properties: {
            publishingCycleId: load.publishingCycleId,
            publicLoadNumber: load.publicLoadNumber,
            endpoint: `${endpoint.label}: ${endpoint.display}`,
            route: `${lang === 'en' ? load.originDisplayEn : load.originDisplayAr} → ${lang === 'en' ? load.destinationDisplayEn : load.destinationDisplayAr}`,
          },
        });
      }
    }
    return { type: 'FeatureCollection', features };
  }, [catalogs, items, lang, t]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || featureCollection.features.length === 0) return;
    setMapStatus('loading');

    const coordinates = featureCollection.features.map((feature) => feature.geometry.coordinates);
    const center: [number, number] = [
      coordinates.reduce((sum, point) => sum + point[0], 0) / coordinates.length,
      coordinates.reduce((sum, point) => sum + point[1], 0) / coordinates.length,
    ];
    const map = new MapLibreMap({
      container,
      style: `https://tiles.openfreemap.org/styles/${isDark ? 'dark' : 'positron'}`,
      center,
      zoom: coordinates.length === 1 ? 7 : 4,
      cooperativeGestures: true,
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(container);
    const initialResize = window.requestAnimationFrame(() => map.resize());
    const loadTimeout = window.setTimeout(() => {
      if (!map.isStyleLoaded()) setMapStatus('failed');
    }, 12000);

    map.once('style.load', () => {
      window.clearTimeout(loadTimeout);
      setMapStatus('ready');
      map.resize();
    });
    map.on('error', () => {
      if (!map.isStyleLoaded()) setMapStatus('failed');
    });

    map.on('load', () => {
      map.addSource('marketplace-endpoints', {
        type: 'geojson',
        data: featureCollection,
        cluster: true,
        clusterRadius: 42,
        clusterMaxZoom: 13,
      });
      const rootStyle = getComputedStyle(document.documentElement);
      const primaryColor = rootStyle.getPropertyValue('--color-primary').trim();
      const copperColor = rootStyle.getPropertyValue('--color-copper').trim();
      const onAccentColor = rootStyle.getPropertyValue('--color-on-accent').trim();

      map.addLayer({
        id: 'marketplace-clusters',
        type: 'circle',
        source: 'marketplace-endpoints',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': primaryColor,
          'circle-stroke-color': onAccentColor,
          'circle-stroke-width': 2,
          'circle-radius': ['step', ['get', 'point_count'], 17, 8, 21, 25, 26],
        },
      });
      map.addLayer({
        id: 'marketplace-cluster-count',
        type: 'symbol',
        source: 'marketplace-endpoints',
        filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12 },
        paint: { 'text-color': onAccentColor },
      });
      map.addLayer({
        id: 'marketplace-endpoint-points',
        type: 'circle',
        source: 'marketplace-endpoints',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': ['case', ['==', ['get', 'publishingCycleId'], selectedId ?? ''], copperColor, primaryColor],
          'circle-stroke-color': onAccentColor,
          'circle-stroke-width': 2,
          'circle-radius': 8,
        },
      });
      map.on('click', 'marketplace-clusters', (event) => {
        const feature = map.queryRenderedFeatures(event.point, { layers: ['marketplace-clusters'] })[0];
        const clusterId = feature?.properties?.cluster_id;
        const source = map.getSource('marketplace-endpoints') as GeoJSONSource;
        if (typeof clusterId === 'number') {
          void source.getClusterExpansionZoom(clusterId).then((zoom) => {
            const point = (feature.geometry as Point).coordinates;
            map.easeTo({ center: [point[0], point[1]], zoom });
          });
        }
      });
      map.on('click', 'marketplace-endpoint-points', (event) => {
        const feature = map.queryRenderedFeatures(event.point, { layers: ['marketplace-endpoint-points'] })[0];
        const properties = feature?.properties as MapFeatureProperties | undefined;
        if (!properties) return;
        setSelectedId(properties.publishingCycleId);
        const content = document.createElement('div');
        const heading = document.createElement('strong');
        heading.textContent = properties.publicLoadNumber;
        const endpoint = document.createElement('p');
        endpoint.textContent = properties.endpoint;
        content.append(heading, endpoint);
        const coordinates = (feature.geometry as Point).coordinates;
        new Popup({ closeButton: true, offset: 12 }).setDOMContent(content).setLngLat([coordinates[0], coordinates[1]]).addTo(map);
      });
      map.on('mouseenter', 'marketplace-clusters', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'marketplace-clusters', () => { map.getCanvas().style.cursor = ''; });
      map.on('mouseenter', 'marketplace-endpoint-points', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'marketplace-endpoint-points', () => { map.getCanvas().style.cursor = ''; });
    });

    return () => {
      window.cancelAnimationFrame(initialResize);
      window.clearTimeout(loadTimeout);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [featureCollection, isDark, mapRetry]);

  useEffect(() => {
    const source = mapRef.current?.getSource('marketplace-endpoints') as GeoJSONSource | undefined;
    source?.setData(featureCollection);
    const map = mapRef.current;
    if (map?.getLayer('marketplace-endpoint-points')) {
      const rootStyle = getComputedStyle(document.documentElement);
      const primaryColor = rootStyle.getPropertyValue('--color-primary').trim();
      const copperColor = rootStyle.getPropertyValue('--color-copper').trim();
      map.setPaintProperty('marketplace-endpoint-points', 'circle-color', ['case', ['==', ['get', 'publishingCycleId'], selectedId ?? ''], copperColor, primaryColor]);
    }
  }, [featureCollection, selectedId]);

  const selectedLoad = items.find((load) => load.publishingCycleId === selectedId) ?? null;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line-subtle bg-surface px-3.5 py-3">
        <p className="text-[12.5px] font-semibold text-ink-secondary">{t('search.map.pageNote', { page, count: items.length })}</p>
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-muted"><AppIcon name="pinLocked" size="xs" />{t('search.map.approximateNotice')}</span>
      </div>
      {featureCollection.features.length > 0 ? (
        <div className="relative h-[360px] overflow-hidden rounded-[16px] border border-line-subtle bg-surface-subtle sm:h-[480px]" aria-label={t('search.map.ariaLabel')}>
          <div ref={containerRef} className="absolute inset-0" />
          {mapStatus !== 'ready' && (
            <div className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface/95 px-3.5 py-3 shadow-sm" role={mapStatus === 'failed' ? 'alert' : 'status'}>
              <p className="text-[12.5px] font-semibold text-ink-secondary">{t(mapStatus === 'failed' ? 'search.map.loadError' : 'search.map.loading')}</p>
              {mapStatus === 'failed' && <button type="button" onClick={() => { setMapStatus('loading'); setMapRetry((value) => value + 1); }} className="partner-btn-press min-h-[36px] shrink-0 rounded-[9px] bg-primary px-3 text-[12px] font-bold text-on-accent">{t('search.map.retry')}</button>}
            </div>
          )}
        </div>
      ) : (
        <div className="flex h-[240px] items-center justify-center rounded-[16px] border border-line-subtle bg-surface-subtle px-6 text-center text-[13px] font-semibold text-ink-muted">{t('search.map.noPublicCoordinates')}</div>
      )}
      {selectedLoad && (
        <div className="rounded-[14px] border border-primary-border bg-surface p-3.5">
          <p className="text-[13px] font-bold text-ink">{selectedLoad.publicLoadNumber}</p>
          <p className="mt-1 text-[12.5px] text-ink-secondary">{lang === 'en' ? selectedLoad.originDisplayEn : selectedLoad.originDisplayAr} → {lang === 'en' ? selectedLoad.destinationDisplayEn : selectedLoad.destinationDisplayAr}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => onInspect(selectedLoad)} className="partner-btn-press inline-flex min-h-[40px] items-center gap-2 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[12.5px] font-bold text-primary-text"><AppIcon name="fileText" size="xs" />{t('search.card.inspectDetails')}</button>
            {selectedLoad.pricingMode === 'OpenBidding' && <button type="button" onClick={() => onBid(selectedLoad)} className="partner-btn-press inline-flex min-h-[40px] items-center gap-2 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent"><AppIcon name="coins" size="xs" />{t('details.submitBid')}</button>}
          </div>
        </div>
      )}
    </section>
  );
}
