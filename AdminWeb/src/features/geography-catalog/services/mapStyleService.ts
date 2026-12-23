import type {
  ExpressionSpecification,
  LayerSpecification,
  Map as MapLibreMap,
  SkySpecification,
  StyleSpecification,
} from 'maplibre-gl';

export type MapVisualMode = 'globe' | 'streets' | 'satellite';

export interface ThemeMapColors {
  primary: string;
  primaryDeep: string;
  primarySoft: string;
  copper: string;
  copperAccent: string;
  canvas: string;
  surface: string;
  surfaceSubtle: string;
  surfaceMuted: string;
  borderDefault: string;
  borderSubtle: string;
  ink: string;
  inkSecondary: string;
}

const OPENFREEMAP_LIBERTY_URL = 'https://tiles.openfreemap.org/styles/liberty';
const ESRI_IMAGERY_TILES =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const OSM_FALLBACK_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const SATELLITE_LAYER_ID = 'hamoola-esri-satellite';

let cachedRawLibertyStyle: StyleSpecification | null = null;
let libertyInFlight: Promise<StyleSpecification | null> | null = null;

/**
 * Reads semantic CSS design tokens directly from :root so MapLibre vector styles
 * adapt automatically to Hamoola Light Default & Dark Mode with zero hardcoded hexes.
 */
export function readThemeMapColors(): ThemeMapColors {
  const s = getComputedStyle(document.documentElement);
  const val = (name: string) => s.getPropertyValue(name).trim();
  return {
    primary: val('--admin-primary'),
    primaryDeep: val('--admin-primary-deep'),
    primarySoft: val('--admin-primary-soft'),
    copper: val('--admin-copper'),
    copperAccent: val('--admin-copper-accent'),
    canvas: val('--admin-canvas'),
    surface: val('--admin-surface'),
    surfaceSubtle: val('--admin-surface-subtle'),
    surfaceMuted: val('--admin-surface-muted'),
    borderDefault: val('--admin-border-default'),
    borderSubtle: val('--admin-border-subtle'),
    ink: val('--admin-text-primary'),
    inkSecondary: val('--admin-text-secondary'),
  };
}

/**
 * Fetches & caches the OpenFreeMap OpenMapTiles Vector Style once in memory,
 * bounding network wait to 2.5s before falling back gracefully.
 */
export async function preloadLibertyVectorStyle(): Promise<StyleSpecification | null> {
  if (cachedRawLibertyStyle) return cachedRawLibertyStyle;
  if (libertyInFlight) return libertyInFlight;

  libertyInFlight = (async () => {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 2500);
    try {
      const res = await fetch(OPENFREEMAP_LIBERTY_URL, { signal: ctrl.signal });
      if (!res.ok) return null;
      const json = (await res.json()) as StyleSpecification;
      cachedRawLibertyStyle = json;
      return json;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
      libertyInFlight = null;
    }
  })();

  return libertyInFlight;
}

// Kick off prefetch immediately so vector map mounts feel instant.
void preloadLibertyVectorStyle();

function buildLanguageExpression(lang: 'ar' | 'en'): ExpressionSpecification {
  return lang === 'ar'
    ? ['coalesce', ['get', 'name:ar'], ['get', 'name']]
    : ['coalesce', ['get', 'name:en'], ['get', 'name']];
}

export function buildSkySpec(mode: MapVisualMode, isDark: boolean): SkySpecification {
  const c = readThemeMapColors();
  if (mode === 'globe') {
    return {
      'sky-color': c.primaryDeep,
      'horizon-color': c.primary,
      'fog-color': c.primaryDeep,
      'sky-horizon-blend': 0.5,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 0.72, 7, 0],
    };
  }
  return {
    'sky-color': isDark ? c.canvas : c.primarySoft,
    'horizon-color': isDark ? c.surface : c.surface,
    'fog-color': c.canvas,
    'sky-horizon-blend': 0.4,
    'atmosphere-blend': 0,
  };
}

function isBoundaryOrLabelLayer(layer: LayerSpecification): boolean {
  if (layer.type === 'symbol') return true;
  if (layer.id.startsWith('boundary_')) return true;
  return false;
}

function isRoadOverlayLayer(layer: LayerSpecification): boolean {
  return (
    layer.id.startsWith('highway_motorway') ||
    layer.id.startsWith('highway_trunk') ||
    layer.id.startsWith('highway_primary')
  );
}

function buildFallbackRasterStyle(mode: MapVisualMode, isDark: boolean): StyleSpecification {
  return {
    version: 8,
    projection: { type: mode === 'globe' ? 'globe' : 'mercator' },
    sky: buildSkySpec(mode, isDark),
    sources: {
      'hamoola-fallback-osm': {
        type: 'raster',
        tiles: [OSM_FALLBACK_TILES],
        tileSize: 256,
        maxzoom: 19,
        attribution: '© OpenStreetMap',
      },
      'hamoola-esri-satellite-src': {
        type: 'raster',
        tiles: [ESRI_IMAGERY_TILES],
        tileSize: 256,
        maxzoom: 18,
        attribution: 'Imagery © Esri',
      },
    },
    layers: [
      {
        id: 'hamoola-fallback-osm-layer',
        type: 'raster',
        source: 'hamoola-fallback-osm',
        layout: { visibility: mode === 'streets' ? 'visible' : 'none' },
      },
      {
        id: SATELLITE_LAYER_ID,
        type: 'raster',
        source: 'hamoola-esri-satellite-src',
        layout: { visibility: mode === 'streets' ? 'none' : 'visible' },
      },
    ],
  };
}

function themeVectorLayer(
  layer: LayerSpecification,
  lang: 'ar' | 'en',
  isDark: boolean,
  mode: MapVisualMode,
  c: ThemeMapColors,
): LayerSpecification {
  const cloned = structuredClone(layer) as LayerSpecification & {
    layout?: Record<string, unknown>;
    paint?: Record<string, unknown>;
  };

  cloned.layout = { ...(cloned.layout ?? {}) };
  cloned.paint = { ...(cloned.paint ?? {}) };

  const visibleInSatellite = isBoundaryOrLabelLayer(cloned) || isRoadOverlayLayer(cloned);
  if (mode !== 'streets' && !visibleInSatellite) {
    cloned.layout.visibility = 'none';
  } else {
    cloned.layout.visibility = 'visible';
  }

  // Localize all text labels cleanly with fallback (name:ar -> name / name:en -> name)
  // and bind Noto Sans fonts hosted by OpenFreeMap to prevent missing-font 404s.
  if (cloned.type === 'symbol' && cloned.layout['text-field'] !== undefined) {
    cloned.layout['text-field'] = buildLanguageExpression(lang);
    cloned.layout['text-font'] = ['Noto Sans Regular'];
    cloned.paint['text-color'] =
      mode === 'streets' ? c.ink : c.surface;
    cloned.paint['text-halo-color'] =
      mode === 'streets' ? (isDark ? c.canvas : c.surface) : c.primaryDeep;
    cloned.paint['text-halo-width'] = mode === 'streets' ? 1.4 : 1.8;
  }

  if (cloned.type === 'background' && cloned.id === 'background') {
    cloned.paint['background-color'] = isDark ? c.canvas : c.surfaceSubtle;
  } else if (cloned.type === 'fill' && cloned.id === 'water') {
    cloned.paint['fill-color'] = isDark ? c.primaryDeep : c.primarySoft;
  } else if (cloned.type === 'line' && cloned.id.startsWith('waterway')) {
    cloned.paint['line-color'] = isDark ? c.primaryDeep : c.primarySoft;
  } else if (cloned.type === 'fill' && cloned.id === 'building') {
    cloned.paint['fill-color'] = isDark ? c.surface : c.surfaceMuted;
    cloned.paint['fill-outline-color'] = isDark ? c.borderSubtle : c.borderDefault;
  } else if (cloned.type === 'fill-extrusion' && cloned.id === 'building-3d') {
    cloned.paint['fill-extrusion-color'] = c.surfaceMuted;
    cloned.paint['fill-extrusion-opacity'] = 0.72;
  } else if (cloned.type === 'line' && cloned.id.startsWith('boundary_')) {
    cloned.paint['line-color'] =
      mode === 'streets' ? c.primary : c.copperAccent;
    cloned.paint['line-opacity'] = mode === 'streets' ? 0.55 : 0.75;
  } else if (
    cloned.type === 'fill' &&
    isDark &&
    cloned.id.startsWith('land') &&
    !cloned.paint['fill-pattern']
  ) {
    cloned.paint['fill-color'] = c.canvas;
    cloned.paint['fill-opacity'] = 0.65;
  } else if (cloned.type === 'line' && cloned.id.includes('highway')) {
    if (mode !== 'streets') {
      cloned.paint['line-opacity'] = 0.45;
    } else if (isDark) {
      cloned.paint['line-color'] = cloned.id.includes('casing')
        ? c.borderDefault
        : cloned.id.includes('motorway') || cloned.id.includes('trunk')
          ? c.copper
          : c.surfaceMuted;
    }
  }

  return cloned;
}

/**
 * Builds ONE unified MapLibre style containing OpenFreeMap Vector layers (with 3D buildings + Arabic labels)
 * AND the Esri Satellite imagery layer underneath boundaries/labels for instant mode toggling.
 */
export async function buildUnifiedHamoolaStyle(options: {
  lang: 'ar' | 'en';
  isDark: boolean;
  mode: MapVisualMode;
}): Promise<StyleSpecification> {
  const base = await preloadLibertyVectorStyle();
  if (!base) {
    return buildFallbackRasterStyle(options.mode, options.isDark);
  }

  const c = readThemeMapColors();
  const baseLayers = base.layers ?? [];
  const themedLayers: LayerSpecification[] = [];
  let satelliteInserted = false;

  for (const layer of baseLayers) {
    if (!satelliteInserted && isBoundaryOrLabelLayer(layer)) {
      themedLayers.push({
        id: SATELLITE_LAYER_ID,
        type: 'raster',
        source: 'hamoola-esri-satellite-src',
        layout: {
          visibility: options.mode === 'streets' ? 'none' : 'visible',
        },
        paint: {
          'raster-opacity': options.isDark ? 0.88 : 1,
        },
      });
      satelliteInserted = true;
    }
    themedLayers.push(themeVectorLayer(layer, options.lang, options.isDark, options.mode, c));
  }

  if (!satelliteInserted) {
    themedLayers.unshift({
      id: SATELLITE_LAYER_ID,
      type: 'raster',
      source: 'hamoola-esri-satellite-src',
      layout: { visibility: options.mode === 'streets' ? 'none' : 'visible' },
    });
  }

  return {
    ...base,
    projection: { type: options.mode === 'globe' ? 'globe' : 'mercator' },
    sky: buildSkySpec(options.mode, options.isDark),
    sources: {
      ...base.sources,
      'hamoola-esri-satellite-src': {
        type: 'raster',
        tiles: [ESRI_IMAGERY_TILES],
        tileSize: 256,
        maxzoom: 18,
        attribution: 'Imagery © Esri',
      },
    },
    layers: themedLayers,
  };
}

/**
 * Switches between 'streets', 'globe', and 'satellite' instantaneously without calling setStyle().
 */
export function applyViewportModeToMap(
  map: MapLibreMap,
  mode: MapVisualMode,
  isDark: boolean,
): void {
  const style = map.getStyle();
  if (!style?.layers) return;

  for (const layer of style.layers) {
    if (
      layer.id.startsWith('hamoola-overlay-') ||
      layer.id.startsWith('geofence-') ||
      layer.id.startsWith('ruler-') ||
      layer.id.startsWith('assigned-boundary-')
    ) {
      continue;
    }
    if (layer.id === SATELLITE_LAYER_ID) {
      map.setLayoutProperty(layer.id, 'visibility', mode === 'streets' ? 'none' : 'visible');
      continue;
    }
    if (layer.id === 'hamoola-fallback-osm-layer') {
      map.setLayoutProperty(layer.id, 'visibility', mode === 'streets' ? 'visible' : 'none');
      continue;
    }
    const keepInSatellite = isBoundaryOrLabelLayer(layer) || isRoadOverlayLayer(layer);
    const nextVis = mode === 'streets' || keepInSatellite ? 'visible' : 'none';
    map.setLayoutProperty(layer.id, 'visibility', nextVis);
  }

  const c = readThemeMapColors();
  for (const layer of style.layers) {
    const layout = layer.layout as Record<string, unknown> | undefined;
    if (layer.type === 'symbol' && layout?.['text-field'] !== undefined) {
      map.setPaintProperty(layer.id, 'text-color', mode === 'streets' ? c.ink : c.surface);
      map.setPaintProperty(
        layer.id,
        'text-halo-color',
        mode === 'streets' ? (isDark ? c.canvas : c.surface) : c.primaryDeep,
      );
    } else if (layer.type === 'line' && layer.id.startsWith('boundary_')) {
      map.setPaintProperty(layer.id, 'line-color', mode === 'streets' ? c.primary : c.copperAccent);
    }
  }

  map.setProjection({ type: mode === 'globe' ? 'globe' : 'mercator' });
  map.setSky(buildSkySpec(mode, isDark));
}
