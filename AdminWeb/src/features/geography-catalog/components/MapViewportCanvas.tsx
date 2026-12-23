import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  MapMouseEvent,
  Marker,
} from 'maplibre-gl';
import { useAdminTheme } from '../../../shared/theme/themeContext.ts';
import {
  computePointAtBearingKm,
  createGeodesicCircleGeoJson,
  type GeoJsonFeatureCollection,
  haversineDistanceKm,
  isValidLatLng,
} from '../services/geolocationService.ts';
import {
  applyViewportModeToMap,
  buildUnifiedHamoolaStyle,
  type MapVisualMode,
  readThemeMapColors,
} from '../services/mapStyleService.ts';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

export interface GeofenceOverviewItem {
  id: string;
  nameAr: string;
  nameEn: string;
  lat: number | null;
  lng: number | null;
  radiusKm: number | null;
}

export interface MapViewportCanvasProps {
  latitude: number | null;
  longitude: number | null;
  radiusKm: number | null;
  overviewCenter: [number, number];
  overviewItems?: GeofenceOverviewItem[];
  activeItemId?: string | null;
  showOverview: boolean;
  rulerActive: boolean;
  rulerPoints: [number, number][];
  mode: MapVisualMode;
  autoSpin: boolean;
  readOnly: boolean;
  isFullscreen: boolean;
  lang: 'ar' | 'en';
  rulerLabelText: string | null;
  boundaryGeoJson?: string | null;
  recenterNonce?: number;
  onStopSpin: () => void;
  onChangeCoords: (lat: number, lng: number) => void;
  onChangeRadius?: (radiusKm: number) => void;
  onSelectOverviewItem?: (id: string) => void;
  onAddRulerPoint?: (lngLat: [number, number]) => void;
}

function createOverviewGeoJson(
  items: GeofenceOverviewItem[] | undefined,
  activeItemId: string | null | undefined,
  showOverview: boolean,
  lang: 'ar' | 'en',
): { polygons: GeoJsonFeatureCollection; dots: GeoJsonFeatureCollection } {
  if (!showOverview || !items || items.length === 0) {
    return {
      polygons: { type: 'FeatureCollection', features: [] },
      dots: { type: 'FeatureCollection', features: [] },
    };
  }

  const polygonFeatures: GeoJsonFeatureCollection['features'] = [];
  const dotFeatures: GeoJsonFeatureCollection['features'] = [];

  for (const item of items) {
    if (
      item.id === activeItemId ||
      item.lat === null ||
      item.lng === null ||
      !Number.isFinite(item.lat) ||
      !Number.isFinite(item.lng)
    ) {
      continue;
    }

    const label = lang === 'ar' ? item.nameAr : item.nameEn;
    dotFeatures.push({
      type: 'Feature',
      properties: { id: item.id, label },
      geometry: { type: 'Point', coordinates: [item.lng, item.lat] },
    });

    const circle = createGeodesicCircleGeoJson(item.lat, item.lng, item.radiusKm ?? 10);
    for (const feat of circle.features) {
      polygonFeatures.push({
        ...feat,
        properties: { id: item.id, label },
      });
    }
  }

  return {
    polygons: { type: 'FeatureCollection', features: polygonFeatures },
    dots: { type: 'FeatureCollection', features: dotFeatures },
  };
}

function createRulerGeoJson(
  points: [number, number][],
  labelText: string | null,
): GeoJsonFeatureCollection {
  const features: GeoJsonFeatureCollection['features'] = [];
  for (const pt of points) {
    features.push({
      type: 'Feature',
      properties: { kind: 'point' },
      geometry: { type: 'Point', coordinates: pt },
    });
  }
  if (points.length === 2) {
    features.push({
      type: 'Feature',
      properties: { kind: 'line' },
      geometry: { type: 'LineString', coordinates: points },
    });
    if (labelText) {
      const midLng = (points[0][0] + points[1][0]) / 2;
      const midLat = (points[0][1] + points[1][1]) / 2;
      features.push({
        type: 'Feature',
        properties: { kind: 'label', label: labelText },
        geometry: { type: 'Point', coordinates: [midLng, midLat] },
      });
    }
  }
  return { type: 'FeatureCollection', features };
}

function extendGeoJsonBounds(coords: unknown, bounds: maplibregl.LngLatBounds): void {
  if (!Array.isArray(coords) || coords.length === 0) return;
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    bounds.extend([coords[0], coords[1]]);
    return;
  }
  for (const child of coords) extendGeoJsonBounds(child, bounds);
}

function parseBoundaryFeatureCollection(raw: string | null): GeoJsonFeatureCollection {
  const empty: GeoJsonFeatureCollection = { type: 'FeatureCollection', features: [] };
  if (!raw) return empty;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
      return parsed as unknown as GeoJsonFeatureCollection;
    }
    if (parsed.type === 'Feature' && parsed.geometry) {
      return {
        type: 'FeatureCollection',
        features: [parsed as unknown as GeoJsonFeatureCollection['features'][number]],
      };
    }
    if (parsed.type === 'Polygon' || parsed.type === 'MultiPolygon') {
      return {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: parsed as unknown as GeoJsonFeatureCollection['features'][number]['geometry'],
          },
        ],
      };
    }
  } catch {
    // Ignore malformed boundary GeoJSON safely
  }
  return empty;
}

function extendCollectionBounds(
  fc: GeoJsonFeatureCollection,
  bounds: maplibregl.LngLatBounds,
): void {
  for (const feat of fc.features) {
    const geom = feat?.geometry as { coordinates?: unknown } | undefined;
    if (geom?.coordinates) extendGeoJsonBounds(geom.coordinates, bounds);
  }
}

/**
 * Core WebGL MapLibre canvas managing unified Arabic Vector + Satellite layers,
 * 3D Orbital Globe spin, geodesic rings, draggable radius handle, multi-zone overview, and ruler.
 */
export function MapViewportCanvas({
  latitude,
  longitude,
  radiusKm,
  overviewCenter,
  overviewItems,
  activeItemId,
  showOverview,
  rulerActive,
  rulerPoints,
  mode,
  autoSpin,
  readOnly,
  isFullscreen,
  lang,
  rulerLabelText,
  boundaryGeoJson = null,
  recenterNonce = 0,
  onStopSpin,
  onChangeCoords,
  onChangeRadius,
  onSelectOverviewItem,
  onAddRulerPoint,
}: MapViewportCanvasProps) {
  const { isDark } = useAdminTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const radiusHandleRef = useRef<Marker | null>(null);
  const isStyleReadyRef = useRef(false);
  const isFlyingRef = useRef(false);
  const lastThemeLangRef = useRef<string | null>(null);
  const lastAppliedModeRef = useRef<MapVisualMode>(mode);
  const lastFittedBoundaryRef = useRef<string | null>(null);
  const [styleLoading, setStyleLoading] = useState(true);

  const callbacksRef = useRef({
    onChangeCoords,
    onChangeRadius,
    onSelectOverviewItem,
    onAddRulerPoint,
    onStopSpin,
  });
  useEffect(() => {
    callbacksRef.current = {
      onChangeCoords,
      onChangeRadius,
      onSelectOverviewItem,
      onAddRulerPoint,
      onStopSpin,
    };
  }, [onChangeCoords, onChangeRadius, onSelectOverviewItem, onAddRulerPoint, onStopSpin]);

  const stateSnapshotRef = useRef({
    latitude,
    longitude,
    radiusKm,
    overviewItems,
    activeItemId,
    showOverview,
    rulerActive,
    rulerPoints,
    rulerLabelText,
    boundaryGeoJson,
    lang,
    mode,
    isDark,
  });
  useEffect(() => {
    stateSnapshotRef.current = {
      latitude,
      longitude,
      radiusKm,
      overviewItems,
      activeItemId,
      showOverview,
      rulerActive,
      rulerPoints,
      rulerLabelText,
      boundaryGeoJson,
      lang,
      mode,
      isDark,
    };
  }, [
    latitude,
    longitude,
    radiusKm,
    overviewItems,
    activeItemId,
    showOverview,
    rulerActive,
    rulerPoints,
    rulerLabelText,
    boundaryGeoJson,
    lang,
    mode,
    isDark,
  ]);

  const syncOverlayLayers = (map: MapLibreMap) => {
    const snap = stateSnapshotRef.current;
    const palette = readThemeMapColors();

    // 0. Assigned administrative boundary GeoJSON overlay (single polygon or FeatureCollection)
    const boundaryData = parseBoundaryFeatureCollection(snap.boundaryGeoJson);
    const boundarySrc = map.getSource('assigned-boundary-src') as GeoJSONSource | undefined;
    if (boundarySrc) {
      boundarySrc.setData(boundaryData);
    } else {
      map.addSource('assigned-boundary-src', { type: 'geojson', data: boundaryData });
      map.addLayer({
        id: 'assigned-boundary-fill',
        type: 'fill',
        source: 'assigned-boundary-src',
        paint: {
          'fill-color': palette.primary,
          'fill-opacity': 0.1,
        },
      });
      map.addLayer({
        id: 'assigned-boundary-line',
        type: 'line',
        source: 'assigned-boundary-src',
        paint: {
          'line-color': palette.primary,
          'line-width': 2.2,
          'line-opacity': 0.72,
          'line-dasharray': [4, 2.5],
        },
      });
    }

    // 1. Multi-geofence overview polygons + clickable center dots
    const overviewData = createOverviewGeoJson(
      snap.overviewItems,
      snap.activeItemId,
      snap.showOverview,
      snap.lang,
    );
    const polySrc = map.getSource('hamoola-overlay-overview-poly-src') as GeoJSONSource | undefined;
    const dotSrc = map.getSource('hamoola-overlay-overview-dots-src') as GeoJSONSource | undefined;
    if (polySrc && dotSrc) {
      polySrc.setData(overviewData.polygons);
      dotSrc.setData(overviewData.dots);
    } else {
      map.addSource('hamoola-overlay-overview-poly-src', {
        type: 'geojson',
        data: overviewData.polygons,
      });
      map.addSource('hamoola-overlay-overview-dots-src', {
        type: 'geojson',
        data: overviewData.dots,
      });
      map.addLayer({
        id: 'hamoola-overlay-overview-fill',
        type: 'fill',
        source: 'hamoola-overlay-overview-poly-src',
        paint: {
          'fill-color': palette.copper,
          'fill-opacity': 0.08,
        },
      });
      map.addLayer({
        id: 'hamoola-overlay-overview-line',
        type: 'line',
        source: 'hamoola-overlay-overview-poly-src',
        paint: {
          'line-color': palette.copperAccent,
          'line-width': 1.4,
          'line-opacity': 0.65,
          'line-dasharray': [3, 2],
        },
      });
      map.addLayer({
        id: 'hamoola-overlay-overview-dots',
        type: 'circle',
        source: 'hamoola-overlay-overview-dots-src',
        paint: {
          'circle-radius': 6,
          'circle-color': palette.copper,
          'circle-stroke-width': 2,
          'circle-stroke-color': palette.surface,
        },
      });
      map.addLayer({
        id: 'hamoola-overlay-overview-labels',
        type: 'symbol',
        source: 'hamoola-overlay-overview-dots-src',
        layout: {
          'text-field': ['get', 'label'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 11,
          'text-offset': [0, 1.3],
          'text-anchor': 'top',
        },
        paint: {
          'text-color': palette.ink,
          'text-halo-color': palette.surface,
          'text-halo-width': 1.4,
        },
      });
    }

    // 2. Active Geofence circle
    const activeData = createGeodesicCircleGeoJson(snap.latitude, snap.longitude, snap.radiusKm);
    const activeSrc = map.getSource('geofence-source') as GeoJSONSource | undefined;
    if (activeSrc) {
      activeSrc.setData(activeData);
    } else {
      map.addSource('geofence-source', { type: 'geojson', data: activeData });
      map.addLayer({
        id: 'geofence-fill',
        type: 'fill',
        source: 'geofence-source',
        paint: {
          'fill-color': palette.primary,
          'fill-opacity': 0.17,
        },
      });
      map.addLayer({
        id: 'geofence-outline',
        type: 'line',
        source: 'geofence-source',
        paint: {
          'line-color': palette.copperAccent,
          'line-width': 2.6,
          'line-dasharray': [2, 1.5],
        },
      });
    }

    // 3. Distance Ruler line, endpoints & midpoint km readout
    const rulerData = createRulerGeoJson(snap.rulerPoints, snap.rulerLabelText);
    const rulerSrc = map.getSource('ruler-source') as GeoJSONSource | undefined;
    if (rulerSrc) {
      rulerSrc.setData(rulerData);
    } else {
      map.addSource('ruler-source', { type: 'geojson', data: rulerData });
      map.addLayer({
        id: 'ruler-line',
        type: 'line',
        source: 'ruler-source',
        filter: ['==', ['get', 'kind'], 'line'],
        paint: {
          'line-color': palette.copperAccent,
          'line-width': 3,
          'line-dasharray': [2.5, 1.5],
        },
      });
      map.addLayer({
        id: 'ruler-points',
        type: 'circle',
        source: 'ruler-source',
        filter: ['==', ['get', 'kind'], 'point'],
        paint: {
          'circle-radius': 6,
          'circle-color': palette.copperAccent,
          'circle-stroke-width': 2,
          'circle-stroke-color': palette.surface,
        },
      });
      map.addLayer({
        id: 'ruler-labels',
        type: 'symbol',
        source: 'ruler-source',
        filter: ['==', ['get', 'kind'], 'label'],
        layout: {
          'text-field': ['get', 'label'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 12.5,
          'text-offset': [0, -1],
        },
        paint: {
          'text-color': palette.surface,
          'text-halo-color': palette.primaryDeep,
          'text-halo-width': 2.2,
        },
      });
    }
  };

  // Mount MapLibre once per viewport container (inline vs fullscreen portal).
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    let cancelled = false;
    isStyleReadyRef.current = false;
    setStyleLoading(true);

    const init = async () => {
      const snap = stateSnapshotRef.current;
      const style = await buildUnifiedHamoolaStyle({
        lang: snap.lang,
        isDark: snap.isDark,
        mode: snap.mode,
      });
      if (cancelled) return;

      const hasPoint = isValidLatLng(snap.latitude, snap.longitude);

      const map = new maplibregl.Map({
        container: el,
        style,
        center: hasPoint ? [snap.longitude!, snap.latitude!] : overviewCenter,
        zoom:
          snap.mode === 'globe'
            ? isFullscreen
              ? 2.75
              : 1.95
            : hasPoint
              ? snap.radiusKm && snap.radiusKm <= 8
                ? 11.4
                : 9.8
              : 5.5,
        pitch: snap.mode === 'globe' ? 18 : snap.mode === 'streets' && snap.radiusKm && snap.radiusKm <= 8 ? 28 : 0,
        attributionControl: { compact: true },
      });

      map.addControl(
        new maplibregl.NavigationControl({ visualizePitch: true }),
        'bottom-right',
      );
      if (isFullscreen) {
        map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
      }

      // Keep MapLibre attribution collapsed into its compact (i) button unless explicitly opened by click
      // so English tile credit strings never clutter the Arabic UI while staying accessible.
      const syncCompactAttrib = () => {
        const attribEl = el.querySelector('.maplibregl-ctrl-attrib') as HTMLElement | null;
        if (!attribEl) return;
        attribEl.classList.add('maplibregl-compact');
        if (attribEl.dataset.userToggled !== 'true') {
          attribEl.classList.remove('maplibregl-compact-show');
        }
      };

      const attribBtn = el.querySelector('.maplibregl-ctrl-attrib-button');
      attribBtn?.addEventListener('click', () => {
        const attribEl = el.querySelector('.maplibregl-ctrl-attrib') as HTMLElement | null;
        if (attribEl) {
          attribEl.dataset.userToggled = 'true';
        }
      });

      syncCompactAttrib();

      lastThemeLangRef.current = `${snap.isDark}:${snap.lang}`;
      lastAppliedModeRef.current = snap.mode;

      map.on('style.load', () => {
        isStyleReadyRef.current = true;
        setStyleLoading(false);
        syncCompactAttrib();
        syncOverlayLayers(map);
        const currentSnap = stateSnapshotRef.current;
        if (!isValidLatLng(currentSnap.latitude, currentSnap.longitude) && currentSnap.boundaryGeoJson) {
          const fc = parseBoundaryFeatureCollection(currentSnap.boundaryGeoJson);
          const bounds = new maplibregl.LngLatBounds();
          extendCollectionBounds(fc, bounds);
          if (!bounds.isEmpty()) {
            lastFittedBoundaryRef.current = currentSnap.boundaryGeoJson;
            isFlyingRef.current = true;
            map.fitBounds(bounds, { padding: 32, duration: 500, maxZoom: 10 });
          }
        }
      });

      map.on('resize', syncCompactAttrib);

      map.on('moveend', () => {
        isFlyingRef.current = false;
      });

      const stopSpin = () => callbacksRef.current.onStopSpin();
      map.on('mousedown', stopSpin);
      map.on('touchstart', stopSpin);
      map.on('wheel', stopSpin);

      map.on('mouseenter', 'hamoola-overlay-overview-dots', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'hamoola-overlay-overview-dots', () => {
        map.getCanvas().style.cursor = '';
      });

      map.on('click', (evt: MapMouseEvent) => {
        const s = stateSnapshotRef.current;
        if (s.rulerActive) {
          callbacksRef.current.onAddRulerPoint?.([
            Number(evt.lngLat.lng.toFixed(6)),
            Number(evt.lngLat.lat.toFixed(6)),
          ]);
          return;
        }

        if (map.getLayer('hamoola-overlay-overview-dots')) {
          const hits = map.queryRenderedFeatures(evt.point, {
            layers: ['hamoola-overlay-overview-dots'],
          });
          const hitId = hits[0]?.properties?.id;
          if (typeof hitId === 'string' && callbacksRef.current.onSelectOverviewItem) {
            callbacksRef.current.onSelectOverviewItem(hitId);
            return;
          }
        }

        if (!readOnly) {
          callbacksRef.current.onChangeCoords(
            Number(evt.lngLat.lat.toFixed(6)),
            Number(evt.lngLat.lng.toFixed(6)),
          );
        }
      });

      mapRef.current = map;
    };

    void init();

    return () => {
      cancelled = true;
      isStyleReadyRef.current = false;
      markerRef.current?.remove();
      markerRef.current = null;
      radiusHandleRef.current?.remove();
      radiusHandleRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // Intentionally tied strictly to fullscreen mount boundary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFullscreen]);

  // Re-theme or re-localize unified vector style only when Dark/Light or AR/EN actually changes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const nextKey = `${isDark}:${lang}`;
    if (lastThemeLangRef.current === nextKey) return;
    lastThemeLangRef.current = nextKey;

    let cancelled = false;
    void buildUnifiedHamoolaStyle({ lang, isDark, mode }).then((nextStyle) => {
      if (cancelled || !mapRef.current) return;
      isStyleReadyRef.current = false;
      mapRef.current.setStyle(nextStyle, { diff: false });
    });

    return () => {
      cancelled = true;
    };
  }, [isDark, lang, mode]);

  // Switch between Streets / 3D Globe / Satellite instantaneously via layer visibility + projection.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isStyleReadyRef.current) return;
    if (lastAppliedModeRef.current === mode) return;
    lastAppliedModeRef.current = mode;

    applyViewportModeToMap(map, mode, isDark);

    const hasPoint = isValidLatLng(latitude, longitude);

    isFlyingRef.current = true;
    if (mode === 'globe') {
      map.flyTo({
        center: hasPoint ? [longitude!, latitude!] : overviewCenter,
        zoom: isFullscreen ? 2.75 : 1.95,
        pitch: 18,
        duration: 950,
      });
    } else if (hasPoint) {
      const targetZoom =
        radiusKm && radiusKm > 40 ? 8.6 : radiusKm && radiusKm <= 8 ? 11.4 : 9.8;
      map.flyTo({
        center: [longitude!, latitude!],
        zoom: Math.max(map.getZoom(), targetZoom),
        pitch: mode === 'streets' && radiusKm && radiusKm <= 8 ? 28 : 0,
        duration: 700,
      });
    } else {
      map.flyTo({
        center: overviewCenter,
        zoom: 5.5,
        pitch: 0,
        duration: 700,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Orbital Earth rotation animation while in 3D Globe mode with autoSpin enabled.
  useEffect(() => {
    if (mode !== 'globe' || !autoSpin) return undefined;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const map = mapRef.current;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (map && isStyleReadyRef.current && !isFlyingRef.current) {
        const current = map.getCenter();
        const zoomFactor = Math.max(0.25, 4 - map.getZoom() * 0.7);
        const nextLng = ((current.lng + dt * 9 * zoomFactor + 540) % 360) - 180;
        map.jumpTo({ center: [nextLng, current.lat] });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [mode, autoSpin]);

  // Sync pin marker, draggable copper radius handle, overview items, active ring, and ruler.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const hasPoint = isValidLatLng(latitude, longitude);

    if (hasPoint) {
      if (!markerRef.current) {
        const pinEl = document.createElement('div');
        pinEl.className =
          'flex h-8 w-8 cursor-grab items-center justify-center rounded-full border-2 border-on-accent bg-primary text-on-accent shadow-md ring-4 ring-copper-accent/35 active:cursor-grabbing';
        pinEl.innerHTML =
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 21S6 14.9 6 10a6 6 0 1 1 12 0c0 4.9-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>';

        const marker = new maplibregl.Marker({
          element: pinEl,
          draggable: !readOnly,
        })
          .setLngLat([longitude!, latitude!])
          .addTo(map);

        if (!readOnly) {
          marker.on('dragend', () => {
            const pos = marker.getLngLat();
            callbacksRef.current.onChangeCoords(
              Number(pos.lat.toFixed(6)),
              Number(pos.lng.toFixed(6)),
            );
          });
        }
        markerRef.current = marker;
      } else {
        markerRef.current.setLngLat([longitude!, latitude!]);
      }

      // Draggable copper handle on the eastern edge of the geodesic circle
      const showHandle =
        !readOnly &&
        !rulerActive &&
        radiusKm !== null &&
        Number.isFinite(radiusKm) &&
        radiusKm > 0 &&
        Boolean(callbacksRef.current.onChangeRadius);

      if (showHandle) {
        const edgeCoords = computePointAtBearingKm(latitude!, longitude!, 90, radiusKm!);
        if (!radiusHandleRef.current) {
          const handleEl = document.createElement('div');
          handleEl.className =
            'h-4 w-4 cursor-ew-resize rounded-full border-2 border-on-accent bg-copper-accent shadow-md ring-2 ring-primary/40 transition-transform hover:scale-125';

          const handle = new maplibregl.Marker({
            element: handleEl,
            draggable: true,
          })
            .setLngLat(edgeCoords)
            .addTo(map);

          handle.on('drag', () => {
            const s = stateSnapshotRef.current;
            if (s.latitude === null || s.longitude === null) return;
            const pos = handle.getLngLat();
            const km = Math.min(
              100,
              Math.max(0.5, Number(haversineDistanceKm(s.latitude, s.longitude, pos.lat, pos.lng).toFixed(1))),
            );
            const activeSrc = map.getSource('geofence-source') as GeoJSONSource | undefined;
            activeSrc?.setData(createGeodesicCircleGeoJson(s.latitude, s.longitude, km));
          });

          handle.on('dragend', () => {
            const s = stateSnapshotRef.current;
            if (s.latitude === null || s.longitude === null) return;
            const pos = handle.getLngLat();
            const km = Math.min(
              100,
              Math.max(0.5, Number(haversineDistanceKm(s.latitude, s.longitude, pos.lat, pos.lng).toFixed(1))),
            );
            callbacksRef.current.onChangeRadius?.(km);
          });

          radiusHandleRef.current = handle;
        } else {
          radiusHandleRef.current.setLngLat(edgeCoords);
        }
      } else if (radiusHandleRef.current) {
        radiusHandleRef.current.remove();
        radiusHandleRef.current = null;
      }

      if (mode !== 'globe' && isStyleReadyRef.current && !isFlyingRef.current) {
        const targetZoom =
          radiusKm && radiusKm > 40 ? 8.2 : radiusKm && radiusKm <= 8 ? 11.4 : 9.6;
        isFlyingRef.current = true;
        map.easeTo({
          center: [longitude!, latitude!],
          zoom: Math.max(map.getZoom(), targetZoom - 0.8),
          duration: 450,
        });
      }
    } else {
      markerRef.current?.remove();
      markerRef.current = null;
      radiusHandleRef.current?.remove();
      radiusHandleRef.current = null;
    }

    if (isStyleReadyRef.current) {
      syncOverlayLayers(map);

      if (!hasPoint && boundaryGeoJson && boundaryGeoJson !== lastFittedBoundaryRef.current) {
        const fc = parseBoundaryFeatureCollection(boundaryGeoJson);
        const bounds = new maplibregl.LngLatBounds();
        extendCollectionBounds(fc, bounds);
        if (!bounds.isEmpty()) {
          lastFittedBoundaryRef.current = boundaryGeoJson;
          isFlyingRef.current = true;
          map.fitBounds(bounds, { padding: 32, duration: 500, maxZoom: 10 });
        }
      }
    }
  }, [
    latitude,
    longitude,
    radiusKm,
    mode,
    readOnly,
    rulerActive,
    rulerPoints,
    rulerLabelText,
    overviewItems,
    activeItemId,
    showOverview,
    boundaryGeoJson,
    lang,
  ]);

  // Explicit recenter flyTo when user triggers Locate Me, Search candidate, or Reset Map.
  useEffect(() => {
    if (recenterNonce <= 0) return;
    const map = mapRef.current;
    if (!map || !isStyleReadyRef.current) return;

    const hasPoint = isValidLatLng(latitude, longitude);

    isFlyingRef.current = true;
    if (hasPoint) {
      const targetZoom =
        radiusKm && radiusKm > 40 ? 8.6 : radiusKm && radiusKm <= 8 ? 11.4 : 9.8;
      map.flyTo({
        center: [longitude!, latitude!],
        zoom: Math.max(map.getZoom(), targetZoom),
        pitch: mode === 'streets' && radiusKm && radiusKm <= 8 ? 28 : 0,
        duration: 650,
      });
    } else {
      map.flyTo({
        center: overviewCenter,
        zoom: 6.2,
        pitch: 0,
        duration: 650,
      });
    }
    // Intentionally triggers only on explicit recenterNonce changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenterNonce]);

  return (
    <div
      className={`relative h-full w-full ${
        mode === 'globe' ? 'bg-primary-deep' : 'bg-canvas'
      }`}
    >
      <div ref={containerRef} dir="ltr" className="h-full w-full" />
      {styleLoading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-canvas/55 backdrop-blur-xs">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      )}
    </div>
  );
}
