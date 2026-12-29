import type { StyleSpecification } from 'maplibre-gl';

const OPENFREEMAP_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
} as const;

const OSM_RASTER_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const styleCache = new Map<'light' | 'dark', StyleSpecification>();

/** Builds a resilient OpenStreetMap raster fallback style when vector tiles are unreachable. */
export function buildOsmFallbackStyle(isDark: boolean): StyleSpecification {
  return {
    version: 8,
    sources: {
      'osm-raster': {
        type: 'raster',
        tiles: [OSM_RASTER_TILES],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [
      {
        id: 'osm-raster-base',
        type: 'raster',
        source: 'osm-raster',
        paint: isDark
          ? {
              'raster-brightness-max': 0.82,
              'raster-saturation': -0.35,
              'raster-contrast': 0.16,
            }
          : { 'raster-saturation': -0.1 },
      },
    ],
  };
}

/**
 * Loads and caches OpenFreeMap vector style with a tight 2.5s timeout,
 * falling back seamlessly to OSM raster tiles if vector style fetch fails.
 */
export async function resolvePartnerMapStyle(
  isDark: boolean,
  signal?: AbortSignal,
): Promise<StyleSpecification> {
  const mode = isDark ? 'dark' : 'light';
  const cached = styleCache.get(mode);
  if (cached) return cached;

  const ctrl = new AbortController();
  const timeout = window.setTimeout(() => ctrl.abort(), 2500);
  const onParentAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    const res = await fetch(OPENFREEMAP_STYLES[mode], { signal: ctrl.signal });
    if (!res.ok) return buildOsmFallbackStyle(isDark);
    const json = (await res.json()) as StyleSpecification;
    styleCache.set(mode, json);
    return json;
  } catch {
    return buildOsmFallbackStyle(isDark);
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', onParentAbort);
  }
}
